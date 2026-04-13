import { Outlet } from "react-router-dom";
import { HomeBackgroundVideo } from "./HomeBackgroundVideo";
import { Sidebar } from "./Sidebar";
import { RightPanel } from "./RightPanel";

export function AppLayout() {
  return (
    <div className="app-shell app-shell--video-bg">
      <div className="app-bg" aria-hidden>
        <HomeBackgroundVideo />
        <div className="app-bg-tint" />
      </div>
      <div className="app-layout">
        <Sidebar />
        <div className="main-col">
          <Outlet />
        </div>
        <RightPanel />
      </div>
    </div>
  );
}
