"use client";

import type { CameraStatus, ScreenName } from "@/types/kiosk";
import { STEP_LABELS } from "@/types/kiosk";

interface TopBarProps {
  screen: ScreenName;
  cameraStatus: CameraStatus;
  secondsLeft: number;
}

function formatTimer(sec: number) {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function TopBar({ screen, cameraStatus, secondsLeft }: TopBarProps) {
  const showTimer = screen !== "welcome" && screen !== "payment";
  const timerState =
    secondsLeft <= 30 && secondsLeft > 0
      ? "danger"
      : secondsLeft <= 60 && secondsLeft > 30
      ? "warning"
      : "";

  return (
    <header className="top-bar">
      <div className="lg">
        <i></i>
        <span>SUMPAH BOOT</span>
      </div>

      {screen !== "welcome" && (
        <div className="m">{STEP_LABELS[screen]}</div>
      )}

      {showTimer ? (
        <div className={`m header-timer ${timerState}`}>
          <span>Sisa waktu</span>
          <span className="timer-val">{formatTimer(secondsLeft)}</span>
        </div>
      ) : (
        <div className="m header-status">
          <div
            className={`cam-indicator-bar ${
              cameraStatus.connected
                ? "ready"
                : cameraStatus.running
                ? "connecting"
                : "offline"
            }`}
            title={
              cameraStatus.connected
                ? `Kamera siap — ${cameraStatus.cameraName}`
                : cameraStatus.running
                ? `${cameraStatus.cameraName} aktif`
                : `Kamera terputus — ${cameraStatus.cameraName}`
            }
            aria-label={
              cameraStatus.connected ? "Kamera terhubung" : "Kamera terputus"
            }
          />
        </div>
      )}
    </header>
  );
}
