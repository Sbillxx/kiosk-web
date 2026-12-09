"use client";

import type {
  FilterType,
  FrameColor,
  LayoutType,
  VideoDeviceOption,
} from "@/types/kiosk";
import {
  FILTER_CSS_MAP,
  FRAME_STYLE_MAP,
  SAMPLE_GRADIENTS,
} from "@/types/kiosk";

interface SetupScreenProps {
  layout: LayoutType;
  frameColor: FrameColor;
  filter: FilterType;
  title: string;
  dateStr: string;
  videoSource: string;
  videoDevices: VideoDeviceOption[];
  qrMode: "auto" | "tunnel" | "lan" | "custom";
  customQrUrl: string;
  onChangeLayout: (val: LayoutType) => void;
  onChangeColor: (val: FrameColor) => void;
  onChangeFilter: (val: FilterType) => void;
  onChangeTitle: (val: string) => void;
  onChangeVideoSource: (val: string) => void;
  onChangeQrMode: (val: "auto" | "tunnel" | "lan" | "custom") => void;
  onChangeCustomQrUrl: (val: string) => void;
  onCancel: () => void;
  onProceedCamera: () => void;
}

const FRAME_COLORS: FrameColor[] = ["archive", "newspaper", "white", "black", "pink", "beige", "sage"];
const FILTERS: { val: FilterType; label: string }[] = [
  { val: "original", label: "ORIGINAL" },
  { val: "bw", label: "B&W" },
  { val: "vintage", label: "VINTAGE" },
  { val: "cool", label: "COOL" },
];

export default function SetupScreen({
  layout,
  frameColor,
  filter,
  title,
  dateStr,
  videoSource,
  videoDevices,
  qrMode,
  customQrUrl,
  onChangeLayout,
  onChangeColor,
  onChangeFilter,
  onChangeTitle,
  onChangeVideoSource,
  onChangeQrMode,
  onChangeCustomQrUrl,
  onCancel,
  onProceedCamera,
}: SetupScreenProps) {
  const theme = FRAME_STYLE_MAP[frameColor];
  const cssFilter = FILTER_CSS_MAP[filter];
  const count = layout.includes("4") ? 4 : 3;
  const isGrid = layout === "grid_4";

  return (
    <section className="screen">
      <div className="setup-body">
        <div className="setup-left">
          {/* A — Layout */}
          <div>
            <div className="m g setup-label">A — Layout</div>
            <div className="layout-cards">
              <button
                className={`layout-card ${layout === "strip_3" ? "active" : ""}`}
                type="button"
                onClick={() => onChangeLayout("strip_3")}
              >
                <span className="wire-strip3"><i /><i /><i /></span>
                <span>STRIP 3</span>
              </button>
              <button
                className={`layout-card ${layout === "strip_4" ? "active" : ""}`}
                type="button"
                onClick={() => onChangeLayout("strip_4")}
              >
                <span className="wire-strip4"><i /><i /><i /><i /></span>
                <span>STRIP 4</span>
              </button>
              <button
                className={`layout-card ${layout === "grid_4" ? "active" : ""}`}
                type="button"
                onClick={() => onChangeLayout("grid_4")}
              >
                <span className="wire-grid4"><i /><i /><i /><i /></span>
                <span>GRID 4</span>
              </button>
            </div>
          </div>

          {/* B — Warna Bingkai */}
          <div>
            <div className="m g setup-label">B — Warna bingkai</div>
            <div className="swatch-row">
              {FRAME_COLORS.map((c) => (
                <div className="swatch-item" key={c}>
                  <button
                    className={`color-swatch ${frameColor === c ? "active" : ""}`}
                    aria-label={FRAME_STYLE_MAP[c].label}
                    style={{
                      background:
                        c === "newspaper"
                          ? "linear-gradient(135deg,#EAE3D2 0%,#CFC6B2 50%,#B8AE99 100%)"
                          : FRAME_STYLE_MAP[c].bg,
                      position: "relative",
                      border: c === "archive" ? "2.5px solid #EDE5D8" : undefined,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    type="button"
                    onClick={() => onChangeColor(c)}
                  >
                    {c === "archive" && (
                      <span style={{ color: "#EDE5D8", fontSize: 20, lineHeight: 1 }}>★</span>
                    )}
                    {c === "newspaper" && (
                      <span style={{ color: "#16140F", fontSize: 18, lineHeight: 1 }}>🗞️</span>
                    )}
                  </button>
                  <span
                    className="m g swatch-name"
                    style={
                      c === "archive" || c === "newspaper"
                        ? { color: "#FF5A36", fontWeight: 700 }
                        : undefined
                    }
                  >
                    {FRAME_STYLE_MAP[c].label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* C — Filter */}
          <div>
            <div className="m g setup-label">C — Filter</div>
            <div className="chip-row">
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
          </div>

          {/* D — Judul di Strip + E — Live View Source */}
          <div className="setup-bottom-row">
            <div className="setup-title-col">
              <div className="m g setup-label-tight">D — Judul di strip</div>
              <input
                type="text"
                className="strip-title-input"
                value={title}
                maxLength={24}
                onChange={(e) => onChangeTitle(e.target.value)}
                aria-label="Judul di strip"
              />
            </div>

            <div className="setup-source-col">
              <div className="m g setup-label-tight">E — Live View</div>
              <select
                className="brutal-select"
                value={videoSource}
                onChange={(e) => onChangeVideoSource(e.target.value)}
              >
                {videoDevices.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* F — Target URL QR Download */}
          <div style={{ marginTop: 14 }}>
            <div className="m g setup-label-tight">F — Target QR Code Download</div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <select
                className="brutal-select"
                style={{ flex: 1, minWidth: 200 }}
                value={qrMode}
                onChange={(e) => onChangeQrMode(e.target.value as any)}
              >
                <option value="auto">🌐 Otomatis (Sesuai Domain Kiosk)</option>
                <option value="tunnel">🔗 Tunnel Publik / ngrok</option>
                <option value="lan">📶 Wi-Fi Booth (LAN IP Lokal)</option>
                <option value="custom">✏️ Custom Domain / URL...</option>
              </select>
              {(qrMode === "tunnel" || qrMode === "custom") && (
                <input
                  type="text"
                  className="strip-title-input"
                  style={{ flex: 1.5, minWidth: 220 }}
                  placeholder={qrMode === "tunnel" ? "https://...ngrok-free.dev" : "https://domainkamu.com"}
                  value={customQrUrl}
                  onChange={(e) => onChangeCustomQrUrl(e.target.value)}
                />
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Gelap Pratinjau */}
        <aside className="setup-right">
          <div className="setup-right-head">
            <div className="m" style={{ color: "#F2D544" }}>Pratinjau</div>
            <button className="m btn-link-back" type="button" onClick={onCancel}>
              ← Batal
            </button>
          </div>

          {frameColor === "newspaper" ? (
            <div
              className="st setup-preview-strip"
              style={{
                background: "#EAE3D2",
                padding: 0,
                overflow: "hidden",
                position: "relative",
                border: "2.5px solid #16140F",
                boxShadow: "10px 10px 0 #FF5A36",
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "362 / 1024",
                  background: "linear-gradient(135deg,#FF5A36,#F2D544,#2B3DE0)",
                  filter: cssFilter,
                }}
              >
                <img
                  src="/frames/custom_newspaper.png"
                  alt="Preview Template Koran PNG"
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "fill",
                    display: "block",
                    filter: "none",
                  }}
                />
              </div>
            </div>
          ) : (
            <div
              className="st setup-preview-strip"
              style={{
                background: theme.bg,
                color: theme.text,
                border: frameColor === "archive" ? "2.5px solid #EDE5D8" : undefined,
                boxShadow: frameColor === "archive" ? "10px 10px 0 #BC3E3F" : undefined,
                position: "relative",
              }}
            >
              {frameColor === "archive" && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, padding: "0 2px" }}>
                  <span style={{ fontSize: 9, fontFamily: "var(--font-mono)", fontWeight: 700, color: "#EDE5D8" }}>
                    CODE: 012345
                  </span>
                  <span style={{ fontSize: 10, letterSpacing: -1, color: "#EDE5D8" }}>
                    ||| | |||| | ||
                  </span>
                </div>
              )}

              <div className={`preview-slots-box ${isGrid ? "is-grid" : ""}`}>
                {Array.from({ length: count }).map((_, i) => (
                  <b
                    key={i}
                    style={{
                      height: isGrid ? 84 : count === 4 ? 74 : 102,
                      background: SAMPLE_GRADIENTS[i % SAMPLE_GRADIENTS.length],
                      filter: cssFilter,
                      border: frameColor === "archive" ? "1.5px solid #333" : undefined,
                    }}
                  />
                ))}
              </div>

              {frameColor === "archive" ? (
                <div style={{ marginTop: 8, textAlign: "left", lineHeight: 1.1 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "#BC3E3F", letterSpacing: "0.08em" }}>
                    ARCHIVE
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#EDE5D8", letterSpacing: "0.08em", marginLeft: 6 }}>
                    MEMORY
                  </div>
                </div>
              ) : (
                <div className="m strip-foot">
                  <span>{title.trim() || "SUMPAH BOOT"}</span>
                  <span className="g">{dateStr}</span>
                </div>
              )}
            </div>
          )}

          <button
            className="b b-orange-yellow full-width"
            type="button"
            onClick={onProceedCamera}
          >
            <span>KE KAMERA</span>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M4 12h16m-6-6 6 6-6 6" />
            </svg>
          </button>
        </aside>
      </div>
    </section>
  );
}
