import type {EffectParams} from '../../effects/index';

export type MediaItem = {
  id: string;
  name: string;
  size: number; // bytes
  mime: string;
  durationInFrames: number;
  width: number;
  height: number;
};

export type ClipItem = {
  id: string;
  mediaId: string;
  /** Frames skipped at the start of the source (in-point). */
  trimStart: number;
  /** Frames used from the source. */
  duration: number;
  effect: {slug: string; params: EffectParams} | null;
  /** Flash into the next clip. Length is the full flash length in frames. */
  flashOut: {lengthFrames: number} | null;
};

export type Project = {
  id: string;
  name: string;
  fps: number;
  width: number;
  height: number;
  media: MediaItem[];
  clips: ClipItem[];
  createdAt: string;
  updatedAt: string;
  /** Set when the project was last saved to the cloud. */
  savedAt: string | null;
  /** Media ids already uploaded to the cloud copy of this project. */
  uploadedMedia: string[];
};

export type CompositionProps = {
  project: Project;
  urls: Record<string, string>;
};

export const ASPECTS = {
  '16:9': {width: 1920, height: 1080},
  '9:16': {width: 1080, height: 1920},
  '1:1': {width: 1080, height: 1080},
  '4:5': {width: 1080, height: 1350},
} as const;
export type Aspect = keyof typeof ASPECTS;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const newProject = (): Project => {
  const now = new Date().toISOString();
  return {
    id: uid(),
    name: 'Untitled project',
    fps: 30,
    ...ASPECTS['16:9'],
    media: [],
    clips: [],
    createdAt: now,
    updatedAt: now,
    savedAt: null,
    uploadedMedia: [],
  };
};

export const totalFrames = (p: Project) => p.clips.reduce((s, c) => s + c.duration, 0);

/** Start frame of every clip on the single main track. */
export const clipStarts = (p: Project) => {
  let t = 0;
  return p.clips.map((c) => {
    const s = t;
    t += c.duration;
    return s;
  });
};

export const formatBytes = (b: number) => {
  if (b < 1024) return `${b} B`;
  const u = ['KB', 'MB', 'GB', 'TB'];
  let i = -1;
  do {
    b /= 1024;
    i++;
  } while (b >= 1024 && i < u.length - 1);
  return `${b.toFixed(b < 10 ? 2 : 1)} ${u[i]}`;
};

export const formatTime = (frames: number, fps: number) => {
  const s = frames / fps;
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(2).padStart(5, '0')}`;
};
