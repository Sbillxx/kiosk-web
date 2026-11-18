"use client";

import type { RefObject } from "react";

interface ShootScreenProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  usbLiveviewSrc: string | null;
  useUsbMode: boolean;
  mirrored: boolean;
  slots: (string | null)[];
  totalSlots: number;
  activeSlotIndex: number;
  isRetakeMode: boolean;
  isCapturing: boolean;
  isSessionExpired: boolean;
  countdown: number | null;
  shotPreview: { url: string; slotNum: string } | null;
  onToggleMirror: () => void;
  onTriggerCapture: () => void;
  onSelectSlotRetake: (idx: number) => void;
  onInlineSecondaryAction: () => void;
}

function pad2(n: number) {
  return String(n + 1).padStart(2, "0");
}

export default function ShootScreen({
  videoRef,
  usbLiveviewSrc,
  useUsbMode,
  mirrored,
  slots,
  totalSlots,
  activeSlotIndex,
  isRetakeMode,
  isCapturing,
  isSessionExpired,
  countdown,
  shotPreview,
  onToggleMirror,
  onTriggerCapture,
  onSelectSlotRetake,
  onInlineSecondaryAction,
}: ShootScreenProps) {
  const filledCount = slots.filter((s) => s !== null).length;

  let secondaryLabel = `ULANGI SLOT ${pad2(activeSlotIndex)}`;
  let secondaryDisabled = true;

  if (filledCount === totalSlots && !isRetakeMode) {
    secondaryLabel = "KE CEK FOTO ➔";
    secondaryDisabled = false;
  } else if (filledCount > 0) {
    let lastFilled = 0;
    for (let i = totalSlots - 1; i >= 0; i--) {
      if (slots[i]) {
        lastFilled = i;
        break;
      }
    }
    secondaryLabel = `ULANGI SLOT ${pad2(lastFilled)}`;
    secondaryDisabled = isSessionExpired || isCapturing;
  }

  return (
    <section className="screen">
      <div className="shoot-body">
        {/* Kanvas Live View Besar untuk Layar Touchscreen */}
        <div className={`liveview-wrapper h ${mirrored ? "mirrored" : ""}`}>
          {!useUsbMode ? (
            <video ref={videoRef} autoPlay playsInline muted />
          ) : (
            usbLiveviewSrc && (
              <img
                src={usbLiveviewSrc}
                alt="USB Live View"
                className="liveview-usb-img"
              />
            )
          )}

          <div className="shoot-guide" />

          <div className="m live-badge">
            {isRetakeMode ? `● Live view · Ulangi ${pad2(activeSlotIndex)}` : "● Live view"}
          </div>

          {isRetakeMode && (
            <div className="m retake-banner">
              🔄 ULANGI FOTO {pad2(activeSlotIndex)}
            </div>
          )}

          <button
            className="m mirror-toggle-btn"
            type="button"
            onClick={onToggleMirror}
          >
            🔄 {mirrored ? "Mode Cermin" : "Flip Normal"}
          </button>

          <div className="m cam-spec-badge">
            ISO 400 · f/2.8 · 1/125 · SPASI UNTUK JEPRET
          </div>

          {/* Kotak Countdown Kuning Neo-Brutalist */}
          {countdown !== null && (
            <div className="countdown-overlay">
              <div className="countdown-box">
                <span>{countdown}</span>
              </div>
            </div>
          )}

          {/* Instant Preview Foto Setelah Jepret */}
          {shotPreview && (
            <div className="shot-preview-overlay">
              <div className="shot-preview-card">
                <div className="tape tape-shot" />
                <img src={shotPreview.url} alt={`Foto ${shotPreview.slotNum}`} />
                <div className="m shot-preview-badge">
                  ✓ FOTO {shotPreview.slotNum} TERSIMPAN
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Ramping Kanan */}
        <aside className="shoot-sidebar">
          <div className="m g">
            Slot foto · {filledCount} dari {totalSlots} terisi
          </div>

          <div className="slots-stack">
            {Array.from({ length: totalSlots }).map((_, i) => {
              const photoUrl = slots[i];
              const isActive = i === activeSlotIndex;
              const isFilled = Boolean(photoUrl);
              const statusText =
                isActive && isRetakeMode
                  ? "Mengulang…"
                  : isActive
                  ? "Berikutnya"
                  : isFilled
                  ? "Tersimpan"
                  : "Kosong";

              return (
                <div
                  key={i}
                  className={`slot-row-card ${
                    isActive ? "active" : isFilled ? "filled" : ""
                  }`}
                  onClick={() => {
                    if (!isCapturing && !isSessionExpired && isFilled) {
                      onSelectSlotRetake(i);
                    }
                  }}
                >
                  <div className="slot-row-thumb">
                    {photoUrl && <img src={photoUrl} alt={`Foto ${pad2(i)}`} />}
                  </div>
                  <div className="slot-row-meta">
                    <div className="m slot-num">Foto {pad2(i)}</div>
                    <div className="slot-status">{statusText}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="shoot-actions">
            <button
              className="b b-orange-black full-width"
              type="button"
              disabled={isCapturing || countdown !== null}
              onClick={onTriggerCapture}
            >
              {isRetakeMode ? `JEPRET ULANG ${pad2(activeSlotIndex)}` : "JEPRET"}
            </button>
            <button
              className="b o full-width"
              type="button"
              disabled={secondaryDisabled}
              onClick={onInlineSecondaryAction}
            >
              {secondaryLabel}
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
