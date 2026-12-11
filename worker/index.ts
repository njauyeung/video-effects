// Cloudflare Worker: serves the effects library + editor (static files in ./dist) and a small API
// for saved projects. Clips are only stored here when you choose "Save to cloud".
//
// Storage layout in R2 (bucket bound as MEDIA):
//   projects/<projectId>/project.json        timeline + clip list (customMetadata: name, updatedAt)
//   projects/<projectId>/media/<mediaId>     uploaded clips
//   projects/<projectId>/exports/<filename>  finished videos you chose to keep
//
// Every /api request must come through Cloudflare Access (one-time email code). The Worker checks
// the signed Access token itself, so the API stays locked even if someone finds the workers.dev URL.

import {createRemoteJWKSet, jwtVerify} from 'jose';

export interface Env {
  ASSETS: Fetcher;
  MEDIA: R2Bucket;
  /** e.g. "yourteam.cloudflareaccess.com" (Zero Trust → Settings → Custom pages / team domain). */
  TEAM_DOMAIN: string;
  /** Application Audience (AUD) tag of the Access application. */
  ACCESS_AUD: string;
  /** Comma-separated emails allowed to use the API. */
  ALLOWED_EMAILS: string;
  /** Size of the R2 free tier in bytes, for the usage bar. */
  FREE_TIER_BYTES: string;
  /** Local development only (set in .dev.vars): skip the Access check. */
  DEV_ALLOW_UNAUTHENTICATED?: string;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {status, headers: {'content-type': 'application/json', 'cache-control': 'no-store'}});
const fail = (status: number, error: string) => json({error}, status);

const ID = /^[a-z0-9]{6,40}$/;
const FILE = /^[\p{L}\p{N} ._()-]{1,120}$/u;

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

async function authenticate(req: Request, env: Env): Promise<{email: string} | Response> {
  if (env.DEV_ALLOW_UNAUTHENTICATED === 'true') return {email: 'dev@localhost'};
  if (!env.TEAM_DOMAIN || !env.ACCESS_AUD) {
    return fail(503, 'Login is not set up yet. Add the Cloudflare Access team domain and AUD tag to wrangler.jsonc.');
  }
  const token = req.headers.get('cf-access-jwt-assertion');
  if (!token) return fail(401, 'Not signed in. Open the app through its Cloudflare Access address.');
  try {
    const issuer = `https://${env.TEAM_DOMAIN.replace(/^https?:\/\//, '').replace(/\/$/, '')}`;
    jwks ??= createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    const {payload} = await jwtVerify(token, jwks, {issuer, audience: env.ACCESS_AUD});
    const email = String(payload.email ?? '').toLowerCase();
    const allowed = env.ALLOWED_EMAILS.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    if (allowed.length && !allowed.includes(email)) return fail(403, `${email || 'This account'} is not allowed.`);
    return {email};
  } catch {
    return fail(401, 'Your sign-in is invalid or expired. Reload the page to sign in again.');
  }
}

async function listAll(bucket: R2Bucket, prefix: string) {
  const out: R2Object[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({prefix, cursor, limit: 1000, include: ['customMetadata']});
    out.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return out;
}

async function usage(env: Env) {
  const objects = await listAll(env.MEDIA, 'projects/');
  const projects = new Map<string, {id: string; name: string; bytes: number; updatedAt: string | null; exports: number}>();
  let usedBytes = 0;
  for (const o of objects) {
    usedBytes += o.size;
    const [, id, kind] = o.key.split('/');
    const p = projects.get(id) ?? {id, name: 'Untitled (timeline not saved)', bytes: 0, updatedAt: null, exports: 0};
    p.bytes += o.size;
    if (kind === 'project.json') {
      p.name = o.customMetadata?.name || 'Untitled project';
      p.updatedAt = o.customMetadata?.updatedAt || o.uploaded.toISOString();
    }
    if (kind === 'exports') p.exports++;
    projects.set(id, p);
  }
  return {
    usedBytes,
    freeTierBytes: Number(env.FREE_TIER_BYTES || 10 * 1024 ** 3),
    projects: [...projects.values()].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')),
  };
}

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  const auth = await authenticate(req, env);
  if (auth instanceof Response) return auth;

  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const method = req.method;

  if (parts[0] === 'me') return json({email: auth.email});
  if (parts[0] === 'usage' && method === 'GET') return json(await usage(env));
  if (parts[0] !== 'projects' || !parts[1] || !ID.test(parts[1])) return fail(404, 'Not found');

  const id = parts[1];
  const base = `projects/${id}/`;

  // /api/projects/:id
  if (parts.length === 2) {
    if (method === 'GET') {
      const obj = await env.MEDIA.get(`${base}project.json`);
      return obj ? new Response(obj.body, {headers: {'content-type': 'application/json', 'cache-control': 'no-store'}}) : fail(404, 'Project not found');
    }
    if (method === 'PUT') {
      const text = await req.text();
      if (text.length > 2_000_000) return fail(413, 'Project file too large');
      let p: {id?: string; name?: string; updatedAt?: string; media?: {id: string}[]};
      try {
        p = JSON.parse(text);
      } catch {
        return fail(400, 'Invalid project JSON');
      }
      if (p.id !== id) return fail(400, 'Project id mismatch');
      await env.MEDIA.put(`${base}project.json`, text, {
        httpMetadata: {contentType: 'application/json'},
        customMetadata: {name: String(p.name ?? 'Untitled project').slice(0, 200), updatedAt: String(p.updatedAt ?? new Date().toISOString())},
      });
      // Free space: delete uploaded clips the saved timeline no longer uses.
      const keep = new Set((p.media ?? []).map((m) => `${base}media/${m.id}`));
      const stale = (await listAll(env.MEDIA, `${base}media/`)).filter((o) => !keep.has(o.key)).map((o) => o.key);
      if (stale.length) await env.MEDIA.delete(stale);
      return json({ok: true, removedClips: stale.length});
    }
    if (method === 'DELETE') {
      const keys = (await listAll(env.MEDIA, base)).map((o) => o.key);
      for (let i = 0; i < keys.length; i += 1000) await env.MEDIA.delete(keys.slice(i, i + 1000));
      return json({ok: true, deleted: keys.length});
    }
    return fail(405, 'Method not allowed');
  }

  // /api/projects/:id/(media|exports)/:name
  const kind = parts[2];
  const name = parts[3];
  if ((kind !== 'media' && kind !== 'exports') || !name || parts.length !== 4) return fail(404, 'Not found');
  if (kind === 'media' ? !ID.test(name) : !FILE.test(name)) return fail(400, 'Invalid file name');
  const key = `${base}${kind}/${name}`;
  const action = url.searchParams.get('action');

  if (method === 'GET' && !action) {
    const obj = await env.MEDIA.get(key, {range: req.headers});
    if (!obj) return fail(404, 'File not found');
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    headers.set('etag', obj.httpEtag);
    headers.set('accept-ranges', 'bytes');
    headers.set('cache-control', 'private, max-age=3600');
    if (kind === 'exports') headers.set('content-disposition', `attachment; filename="${name.replace(/"/g, '')}"`);
    const range = (obj as R2ObjectBody).range as {offset?: number; length?: number} | undefined;
    if (range && req.headers.has('range')) {
      const start = range.offset ?? 0;
      const end = start + (range.length ?? obj.size - start) - 1;
      headers.set('content-range', `bytes ${start}-${end}/${obj.size}`);
      headers.set('content-length', String(end - start + 1));
      return new Response((obj as R2ObjectBody).body, {status: 206, headers});
    }
    headers.set('content-length', String(obj.size));
    return new Response((obj as R2ObjectBody).body, {headers});
  }

  // Multipart upload, so clips of any size go through in 50 MB parts.
  if (action === 'mpu-create' && method === 'POST') {
    const contentType = req.headers.get('x-content-type') || 'application/octet-stream';
    const mpu = await env.MEDIA.createMultipartUpload(key, {httpMetadata: {contentType}});
    return json({uploadId: mpu.uploadId});
  }
  const uploadId = url.searchParams.get('uploadId');
  if (!uploadId) return fail(400, 'Missing uploadId');
  const mpu = env.MEDIA.resumeMultipartUpload(key, uploadId);

  if (action === 'mpu-part' && method === 'PUT') {
    const n = Number(url.searchParams.get('partNumber'));
    if (!Number.isInteger(n) || n < 1 || n > 10000 || !req.body) return fail(400, 'Invalid part');
    const part = await mpu.uploadPart(n, req.body);
    return json(part);
  }
  if (action === 'mpu-complete' && method === 'POST') {
    const {parts: done} = (await req.json()) as {parts: R2UploadedPart[]};
    const obj = await mpu.complete(done);
    return json({ok: true, size: obj.size});
  }
  if (action === 'mpu-abort' && method === 'DELETE') {
    await mpu.abort();
    return json({ok: true});
  }
  return fail(405, 'Method not allowed');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(req, env, url);
      } catch (e) {
        return fail(500, (e as Error).message || 'Server error');
      }
    }
    if (url.pathname === '/editor') return Response.redirect(`${url.origin}/editor/`, 301);
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
