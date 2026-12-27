// Finds the subject of a picture. Model: U-2-Net small (Apache 2.0), as packaged by rembg, run by ONNX Runtime. Nothing leaves the device.
import * as ort from './ort.wasm.min.mjs';
const N = 320, M = [.485, .456, .406], S = [.229, .224, .225]; let net;
onmessage = async ({ data: d }) => {
  try {
    if (d.start) { ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = d.start.wasm; ort.env.wasm.wasmPaths = { mjs: new URL('./ort-wasm-simd-threaded.mjs', import.meta.url).href }; net = await ort.InferenceSession.create(new Uint8Array(d.start.model), { executionProviders: ['wasm'] }); return postMessage({ up: 1 }); }
    const p = d.px, x = new Float32Array(3 * N * N); let top = 1; for (let i = 0; i < p.length; i++) if (i % 4 < 3 && p[i] > top) top = p[i];
    for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = (p[i * 4 + c] / top - M[c]) / S[c];
    const o = (await net.run({ [net.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) }))[net.outputNames[0]].data, m = new Uint8Array(N * N); let lo = 1, hi = 0; for (let i = 0; i < N * N; i++) { if (o[i] < lo) lo = o[i]; if (o[i] > hi) hi = o[i]; }
    for (let i = 0; i < N * N; i++) { const v = (o[i] - lo) / (hi - lo || 1); m[i] = 255 * Math.min(1, Math.max(0, (v - .08) / .84)); } postMessage({ id: d.id, m }, [m.buffer]);
  } catch (e) { postMessage({ id: d.id, error: String(e?.message || e), down: !!d.start }); }
};
