/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional MP4 (or other supported) URL for the full-app background video. */
  readonly VITE_HOME_BG_VIDEO_URL?: string;
  /** Optional poster image while the video loads. */
  readonly VITE_HOME_BG_POSTER_URL?: string;
  /** @deprecated Use VITE_HOME_BG_VIDEO_URL — still honored as a video URL override. */
  readonly VITE_HOME_BG_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
