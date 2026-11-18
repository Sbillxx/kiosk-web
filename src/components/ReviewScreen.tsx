"use client";

import { SAMPLE_GRADIENTS } from "@/types/kiosk";

interface ReviewScreenProps {
  slots: (string | null)[];
  totalSlots: number;
  isSessionExpired: boolean;
  onRetakeSlot: (idx: number) => void;
  onProceedStrip: () => void;
}

function pad2(n: number) {
  return String(n + 1).padStart(2, "0");
}

export default function ReviewScreen({
  slots,
  totalSlots,
  isSessionExpired,
  onRetakeSlot,
  onProceedStrip,
}: ReviewScreenProps) {
  const filledCount = slots.filter((s) => s !== null).length;

  return (
    <section className="screen">
      <div className="review-body">
        <div className="review-top">
          <h1 className="review-h1">
            Cek dulu, <span className="hl">oke?</span>
          </h1>
          <div className="m g review-hint">
            Tidak suka satu pose? Ulangi hanya foto itu.
          </div>
        </div>

        <div className="review-cards-grid">
          {Array.from({ length: totalSlots }).map((_, idx) => {
            const photoUrl = slots[idx];
            const numStr = pad2(idx);
            return (
              <div className="review-slot-card" key={idx}>
                <div
                  className="review-photo-frame"
                  style={
                    !photoUrl
                      ? { background: SAMPLE_GRADIENTS[idx % SAMPLE_GRADIENTS.length] }
                      : undefined
                  }
                >
                  <div className="m review-slot-tag">Foto {numStr}</div>
                  {photoUrl && <img src={photoUrl} alt={`Foto ${numStr}`} />}
                </div>
                <button
                  className="c full-width"
                  type="button"
                  disabled={isSessionExpired}
                  onClick={() => onRetakeSlot(idx)}
                >
                  {isSessionExpired ? "🔒 WAKTU HABIS" : `ULANGI FOTO ${numStr}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="review-bottom-bar">
        <span className="m g">
          {filledCount} dari {totalSlots} slot terisi
        </span>
        <button className="b" type="button" onClick={onProceedStrip}>
          <span>BUAT STRIP</span>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M4 12h16m-6-6 6 6-6 6" />
          </svg>
        </button>
      </div>
    </section>
  );
}
