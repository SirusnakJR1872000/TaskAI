/**
 * Pin (video): https://in.pinterest.com/pin/671599363233981226
 * Pin page URLs are HTML — use direct CDN assets or env overrides.
 */
export const DEFAULT_HOME_BG_VIDEO =
  "https://v1.pinimg.com/videos/mc/720p/83/e6/f4/83e6f4689c1025201ce25e0a3225f72e.mp4";

export const DEFAULT_HOME_BG_POSTER =
  "https://i.pinimg.com/videos/thumbnails/originals/83/e6/f4/83e6f4689c1025201ce25e0a3225f72e.0000000.jpg";

export function getHomeBackgroundVideoUrl(): string {
  const explicit = import.meta.env.VITE_HOME_BG_VIDEO_URL?.trim();
  if (explicit) return explicit;
  const legacy = import.meta.env.VITE_HOME_BG_URL?.trim();
  if (legacy) return legacy;
  return DEFAULT_HOME_BG_VIDEO;
}

export function getHomeBackgroundPosterUrl(): string | undefined {
  const p = import.meta.env.VITE_HOME_BG_POSTER_URL?.trim();
  if (p) return p;
  return DEFAULT_HOME_BG_POSTER;
}
