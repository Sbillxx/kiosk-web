"use client";

import type { FilterType } from "@/types/kiosk";
import { FILTER_CSS_MAP } from "@/types/kiosk";

interface ResultScreenProps {
  stripUrl: string | null;
  qrUrl: string | null;
  downloadUrl: string | null;
  filter: FilterType;
  title: string;
  dateStr: string;
  updatingFilter: boolean;
  onChangeFilter: (f: FilterType) => void;
  onPrint: () => void;
  onFinish: () => void;
}

const FILTERS: { val: FilterType; label: string }[] = [
  { val: "original", label: "ORIGINAL" },
  { val: "bw", label: "B&W" },
  { val: "vintage", label: "VINTAGE" },
  { val: "cool", label: "COOL" },
];

export default function ResultScreen({
  stripUrl,
  qrUrl,
  downloadUrl,
  filter,
  title,
  dateStr,
  updatingFilter,
  onChangeFilter,
  onPrint,
  onFinish,
}: ResultScreenProps) {
  const cssFilter = FILTER_CSS_MAP[filter];

  return (
    <section className="screen">
      <div className="result-body">
        {/* Strip Final Miring Besar */}
        <div className="result-left">
          <div className="result-strip-wrap">
            <div className="st result-strip-card">
              {stripUrl ? (
                <img
                  src={stripUrl}
                  alt="Hasil Photo Strip"
                  style={{ opacity: updatingFilter ? 0.45 : 1 }}
                />
              ) : (
                <div className="result-strip-mock">
                  <b style={{ height: 132, background: "linear-gradient(135deg,#FF5A36,#F2D544)", filter: cssFilter }} />
                  <b style={{ height: 132, background: "linear-gradient(135deg,#2B3DE0,#9DA8FF)", filter: cssFilter }} />
                  <b style={{ height: 132, background: "linear-gradient(135deg,#16140F,#6B6558)", filter: cssFilter }} />
                  <div className="m strip-foot">
                    <span>{title.trim() || "Photobox Studio"}</span>
                    <span className="g">{dateStr}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Kanan: QR, Filter, Cetak & Selesai */}
        <div className="result-right">
          <div className="m g" style={{ marginBottom: 10 }}>
            Strip kamu sudah jadi
          </div>
          <h1 className="result-h1">
            Scan,<br />
            unduh, <span className="hl">pulang.</span>
          </h1>

          <div className="result-qr-row">
            <div className="result-qr-box">
              {qrUrl ? (
                <img src={qrUrl} alt="QR Code Download" />
              ) : (
                <svg width="175" height="175" viewBox="0 0 21 21" role="img" aria-label="QR contoh">
                  <path
                    fill="#16140F"
                    fillRule="evenodd"
                    d="M0 0h7v7H0zM1 1v5h5V1zM14 0h7v7h-7zM15 1v5h5V1zM0 14h7v7H0zM1 15v5h5v-5zM2 2h3v3H2zM16 2h3v3h-3zM2 16h3v3H2zM9 0h2v2H9zM12 2h2v1h-2zM9 4h1v3H9zM11 5h2v2h-2zM8 8h3v1H8zM12 8h1v3h-1zM9 10h2v2H9zM14 9h3v2h-3zM18 8h3v1h-3zM8 13h2v2H8zM11 13h1v4h-1zM13 12h3v1h-3zM15 14h2v2h-2zM18 13h3v2h-3zM10 18h3v3h-3zM14 18h1v3h-1zM16 17h5v1h-5zM18 19h3v2h-3z"
                  />
                </svg>
              )}
            </div>
            <div className="g result-qr-desc">
              Arahkan kamera HP ke kode untuk mengunduh strip dan foto asli.
              <div className="m result-qr-url">
                {downloadUrl
                  ? downloadUrl.replace(/^https?:\/\//, "")
                  : "…/download/[ID SESI]"}
              </div>
            </div>
          </div>

          <div className="chip-row result-filter-row">
            {FILTERS.map((f) => (
              <button
                key={f.val}
                className={`c ${filter === f.val ? "on" : ""}`}
                type="button"
                onClick={() => onChangeFilter(f.val)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="result-actions">
            <button className="b" type="button" onClick={onPrint}>
              CETAK STRIP
            </button>
            <button className="b o" type="button" onClick={onFinish}>
              SELESAI
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
