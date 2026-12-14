export const FUR_FACE_COLOR = '#0b0c0e';

export const furFaceColor = (bodyColor: string) => {
  if(['#000','#000000','black'].includes(bodyColor.toLowerCase()))return '#ffffff';
  const hex=bodyColor.replace('#','');
  if(hex.length===6){const channels=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);if(channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722<0.18)return '#ffffff';}
  return FUR_FACE_COLOR;
};

export interface FurOptions {
  /** Model units, clamped to 0.025–0.18. */
  length: number;
  /** Relative density, clamped to 0.4–1.5. */
  density: number;
  /** Strand curl, clamped to 0–1.5. */
  curl: number;
}
export const DEFAULT_FUR: Readonly<FurOptions> = { length: 0.115, density: 1, curl: 0.65 };
export function resolveFur(options?: Partial<FurOptions>): FurOptions {
  const bounded = (value: number | undefined, fallback: number, min: number, max: number) =>
    Number.isFinite(value) ? Math.max(min, Math.min(max, value!)) : fallback;
  return {
    length: bounded(options?.length, DEFAULT_FUR.length, 0.025, 0.18),
    density: bounded(options?.density, DEFAULT_FUR.density, 0.4, 1.5),
    curl: bounded(options?.curl, DEFAULT_FUR.curl, 0, 1.5),
  };
}
