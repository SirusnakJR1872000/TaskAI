import { useEffect, useRef } from "react";
import { getHomeBackgroundPosterUrl, getHomeBackgroundVideoUrl } from "../config/homeBackground";

export function HomeBackgroundVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    const play = () => void v.play().catch(() => {});
    play();
    v.addEventListener("canplay", play);
    return () => v.removeEventListener("canplay", play);
  }, []);

  return (
    <div className="app-bg-video-wrap">
      <video
        ref={ref}
        className="app-bg-video"
        src={getHomeBackgroundVideoUrl()}
        poster={getHomeBackgroundPosterUrl()}
        muted
        playsInline
        loop
        preload="auto"
        aria-hidden
      />
    </div>
  );
}
