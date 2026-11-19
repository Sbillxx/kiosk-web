import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ sessionId: string }>;
  searchParams?: Promise<{ tunnel?: string }>;
}

interface RawPhotoItem {
  name: string;
  previewUrl: string;
  downloadUrl: string;
}

export default async function DownloadSessionPage({
  params,
  searchParams,
}: PageProps) {
  const { sessionId } = await params;
  const sp = searchParams ? await searchParams : {};
  const tunnelParam = sp.tunnel?.replace(/\/$/, "");

  // 1. Baca folder captures/ dari proyek sibling canon7d-detected (jika satu PC / VPS)
  const capturesRoot = path.resolve(process.cwd(), "..", "canon7d-detected", "captures");
  const stripFilename = `strip_${sessionId}.jpg`;
  const stripExists = fs.existsSync(path.join(capturesRoot, "strips", stripFilename));
  let stripUrl = stripExists ? `/captures/strips/${stripFilename}` : null;
  let stripDownloadUrl = stripUrl;

  let rawPhotoItems: RawPhotoItem[] = [];
  const rawDir = path.join(capturesRoot, "raw", sessionId);
  if (fs.existsSync(rawDir)) {
    const rawFiles = fs
      .readdirSync(rawDir)
      .filter((f) => /\.jpe?g$/i.test(f));
    rawPhotoItems = rawFiles.map((f, idx) => ({
      name: `Pose ${idx + 1}`,
      previewUrl: `/captures/raw/${sessionId}/${f}`,
      downloadUrl: `/captures/raw/${sessionId}/${f}`,
    }));
  }

  // 2. Cek Google Apps Script Web App (Google Drive Cloud Storage)
  let gdrivePending = false;
  const gdriveScriptUrl =
    process.env.GDRIVE_SCRIPT_URL ||
    process.env.NEXT_PUBLIC_GDRIVE_SCRIPT_URL ||
    "https://script.google.com/macros/s/AKfycbxonisKAGWggAWFNKo2oEm0-EFTM81TxAsFRZowANSwpI3AbYvS5kvB6XPZt8LVokkg/exec";

  if (!stripUrl && gdriveScriptUrl) {
    try {
      const res = await fetch(
        `${gdriveScriptUrl}?action=get_session&session_id=${encodeURIComponent(sessionId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          stripUrl = data.strip_url || data.strip_download_url;
          stripDownloadUrl = data.strip_download_url || stripUrl;
          if (Array.isArray(data.raw_photos)) {
            rawPhotoItems = data.raw_photos.map(
              (p: { name?: string; direct_url?: string; download_url?: string }, idx: number) => ({
                name: p.name || `Pose ${idx + 1}`,
                previewUrl: p.direct_url || p.download_url || "",
                downloadUrl: p.download_url || p.direct_url || "",
              })
            );
          }
        } else if (data.pending) {
          gdrivePending = true;
        }
      }
    } catch (e) {
      console.error("[DownloadPage] Error fetching Google Drive session:", e);
    }
  }

  // 3. Fallback jika di Vercel (file lokal tidak ada di cloud):
  if (!stripUrl) {
    if (tunnelParam) {
      stripUrl = `${tunnelParam}/captures/strips/${stripFilename}`;
      stripDownloadUrl = stripUrl;
      rawPhotoItems = [1, 2, 3].map((num) => ({
        name: `Pose ${num}`,
        previewUrl: `${tunnelParam}/captures/raw/${sessionId}/pose_${num}_${sessionId}.jpg`,
        downloadUrl: `${tunnelParam}/captures/raw/${sessionId}/pose_${num}_${sessionId}.jpg`,
      }));
    } else if (process.env.PUBLIC_TUNNEL_URL) {
      const base = process.env.PUBLIC_TUNNEL_URL.replace(/\/$/, "");
      stripUrl = `${base}/captures/strips/${stripFilename}`;
      stripDownloadUrl = stripUrl;
      rawPhotoItems = [1, 2, 3].map((num) => ({
        name: `Pose ${num}`,
        previewUrl: `${base}/captures/raw/${sessionId}/pose_${num}_${sessionId}.jpg`,
        downloadUrl: `${base}/captures/raw/${sessionId}/pose_${num}_${sessionId}.jpg`,
      }));
    } else if (process.env.SUPABASE_URL) {
      const bucket = process.env.SUPABASE_BUCKET || "photos";
      const base = process.env.SUPABASE_URL.replace(/\/$/, "");
      stripUrl = `${base}/storage/v1/object/public/${bucket}/${sessionId}/strip_${sessionId}.jpg`;
      stripDownloadUrl = stripUrl;
      rawPhotoItems = [1, 2, 3].map((num) => ({
        name: `Pose ${num}`,
        previewUrl: `${base}/storage/v1/object/public/${bucket}/${sessionId}/raw/pose_${num}_${sessionId}.jpg`,
        downloadUrl: `${base}/storage/v1/object/public/${bucket}/${sessionId}/raw/pose_${num}_${sessionId}.jpg`,
      }));
    }
  }

  return (
    <>
      {/* Reset overflow body khusus di halaman unduh agar scrolling mobile sangat lancar & tidak macet */}
      <style>{`
        html, body {
          overflow-y: auto !important;
          overflow-x: hidden !important;
          height: auto !important;
          min-height: 100vh !important;
          background-color: #F1ECE2 !important;
          background-image: 
            linear-gradient(rgba(22, 20, 15, 0.05) 1px, transparent 1px),
            linear-gradient(90deg, rgba(22, 20, 15, 0.05) 1px, transparent 1px) !important;
          background-size: 28px 28px !important;
          -webkit-overflow-scrolling: touch !important;
        }

        .dl-wrap {
          width: 100%;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 24px 16px 64px;
          box-sizing: border-box;
          color: #16140F;
        }

        .dl-card {
          width: 100%;
          max-width: 420px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
        }

        .dl-strip-frame {
          width: 100%;
          max-width: 320px;
          background: #FFFFFF;
          border: 3px solid #16140F;
          box-shadow: 8px 8px 0 #16140F;
          padding: 8px;
          display: flex;
          flex-direction: column;
          align-items: center;
          box-sizing: border-box;
          transition: transform 0.15s ease;
        }

        .dl-strip-img {
          width: 100%;
          height: auto;
          display: block;
          max-height: 68vh;
          object-fit: contain;
        }

        .dl-btn-primary {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          width: 100%;
          background: #FF5C35;
          color: #FFFFFF;
          border: 3px solid #16140F;
          box-shadow: 5px 5px 0 #16140F;
          padding: 15px 18px;
          font-family: inherit;
          font-size: 15px;
          font-weight: 800;
          letter-spacing: 0.03em;
          text-transform: uppercase;
          text-decoration: none;
          cursor: pointer;
          box-sizing: border-box;
          transition: all 0.12s ease;
        }

        .dl-btn-primary:hover {
          background: #EE4E27;
          box-shadow: 6px 6px 0 #16140F;
        }

        .dl-btn-primary:active {
          transform: translate(2px, 2px);
          box-shadow: 3px 3px 0 #16140F;
        }

        .dl-btn-secondary {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          background: #FFFFFF;
          color: #16140F;
          border: 2px solid #16140F;
          box-shadow: 4px 4px 0 #16140F;
          padding: 12px 16px;
          font-family: inherit;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
          cursor: pointer;
          box-sizing: border-box;
          transition: all 0.12s ease;
        }

        .dl-btn-secondary:hover {
          background: #FFFDEB;
        }

        .dl-btn-secondary:active {
          transform: translate(2px, 2px);
          box-shadow: 2px 2px 0 #16140F;
        }

        .dl-hint-box {
          background: #FFFEEA;
          border: 2px dashed #16140F;
          padding: 10px 14px;
          font-size: 12px;
          line-height: 1.5;
          color: #4B463B;
          width: 100%;
          box-sizing: border-box;
          border-radius: 2px;
        }

        .dl-raw-section {
          width: 100%;
          margin-top: 8px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .dl-raw-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          width: 100%;
        }

        .dl-raw-item {
          display: flex;
          flex-direction: column;
          background: #FFFFFF;
          border: 2px solid #16140F;
          box-shadow: 4px 4px 0 #16140F;
          overflow: hidden;
          text-decoration: none;
          color: #16140F;
          transition: transform 0.12s ease;
        }

        .dl-raw-item:hover {
          transform: translateY(-2px);
        }

        .dl-raw-thumb {
          width: 100%;
          aspect-ratio: 1 / 1;
          object-fit: cover;
          display: block;
          background: #E8E2D5;
        }

        .dl-raw-btn {
          background: #F2D544;
          border-top: 2px solid #16140F;
          padding: 6px 2px;
          font-size: 11px;
          font-weight: 800;
          text-align: center;
          text-transform: uppercase;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 3px;
        }

        .dl-loading-card {
          width: 100%;
          max-width: 360px;
          background: #FFFFFF;
          border: 3px solid #16140F;
          box-shadow: 8px 8px 0 #16140F;
          padding: 36px 20px;
          text-align: center;
          box-sizing: border-box;
        }

        .dl-pulse-dot {
          display: inline-block;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #FF5C35;
          border: 2px solid #16140F;
          animation: pulseAnim 1.2s infinite ease-in-out;
        }

        @keyframes pulseAnim {
          0%, 100% { transform: scale(0.85); opacity: 0.6; }
          50% { transform: scale(1.3); opacity: 1; }
        }
      `}</style>

      <main className="dl-wrap">
        <div className="dl-card">
          {/* Header */}
          <div style={{ textAlign: "center", width: "100%" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "#F2D544",
                border: "2px solid #16140F",
                boxShadow: "3px 3px 0 #16140F",
                padding: "4px 12px",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: "0.06em",
                marginBottom: 10,
              }}
            >
              <span>SUMPAH BOOT</span>
              <span>•</span>
              <span style={{ fontFamily: "monospace" }}>SESI #{sessionId}</span>
            </div>

            <h1
              style={{
                fontSize: "clamp(24px, 5.5vw, 32px)",
                fontWeight: 800,
                lineHeight: 1.1,
                margin: "4px 0 6px",
              }}
            >
              Foto Kamu Sudah Siap!
            </h1>
            <p
              style={{
                fontSize: "clamp(13px, 3.2vw, 14px)",
                color: "#6B6557",
                margin: 0,
                lineHeight: 1.4,
              }}
            >
              Simpan Photo Strip HD dan foto mentah asli ke galeri HP.
            </p>
          </div>

          {/* Photo Strip Area */}
          {stripUrl ? (
            <>
              <div className="dl-strip-frame">
                <img
                  src={stripUrl}
                  alt={`Photo Strip Sesi ${sessionId}`}
                  className="dl-strip-img"
                />
              </div>

              {/* Action Buttons */}
              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10 }}>
                <a
                  href={stripDownloadUrl || stripUrl}
                  download={`sumpahboot_strip_${sessionId}.jpg`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dl-btn-primary"
                >
                  <span style={{ fontSize: 18 }}>📥</span>
                  <span>Unduh Photo Strip HD</span>
                </a>

                <div className="dl-hint-box">
                  <strong>💡 Tips Galeri HP:</strong> Kamu juga bisa <strong>tekan &amp; tahan gambar di atas</strong> selama 1 detik, lalu pilih <em>&quot;Simpan Gambar&quot;</em> / <em>&quot;Save to Photos&quot;</em>.
                </div>
              </div>

              {/* Raw Photos Area */}
              {rawPhotoItems.length > 0 && (
                <div className="dl-raw-section">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderBottom: "2px solid #16140F",
                      paddingBottom: 6,
                    }}
                  >
                    <span style={{ fontWeight: 800, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      📸 Foto Mentah / Pose ({rawPhotoItems.length})
                    </span>
                    <span style={{ fontSize: 11, color: "#6B6557" }}>
                      Resolusi Penuh
                    </span>
                  </div>

                  <div className="dl-raw-grid">
                    {rawPhotoItems.map((item, idx) => (
                      <a
                        key={idx}
                        href={item.downloadUrl}
                        download={`sumpahboot_${sessionId}_pose_${idx + 1}.jpg`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dl-raw-item"
                        title={`Unduh ${item.name}`}
                      >
                        <img
                          src={item.previewUrl}
                          alt={item.name}
                          className="dl-raw-thumb"
                          loading="lazy"
                        />
                        <div className="dl-raw-btn">
                          <span>⬇️</span>
                          <span>Pose {idx + 1}</span>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Pending / Not Ready State */
            <div className="dl-loading-card">
              <div style={{ marginBottom: 16 }}>
                <span className="dl-pulse-dot" />
              </div>
              <h2
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  margin: "0 0 8px",
                  lineHeight: 1.2,
                }}
              >
                {gdrivePending
                  ? "Menyiapkan Foto dari Studio..."
                  : "Foto Sesi Sedang Diproses..."}
              </h2>
              <p
                style={{
                  fontSize: 13,
                  color: "#6B6557",
                  lineHeight: 1.5,
                  margin: "0 0 16px",
                }}
              >
                {gdrivePending
                  ? "Kamera sedang mengunggah Photo Strip ke cloud. Halaman ini akan memuat otomatis dalam sekejap."
                  : "Mohon tunggu sebentar, hasil jepretan kamu sedang dirangkai ke dalam frame."}
              </p>

              <button
                type="button"
                onClick={undefined}
                className="dl-btn-secondary"
                id="btn-manual-reload"
              >
                🔄 Refresh Halaman
              </button>

              <script
                dangerouslySetInnerHTML={{
                  __html: `
                    var btn = document.getElementById('btn-manual-reload');
                    if (btn) {
                      btn.onclick = function() { window.location.reload(); };
                    }
                    setTimeout(function() {
                      window.location.reload();
                    }, 3500);
                  `,
                }}
              />
            </div>
          )}

          {/* Footer Branding */}
          <div
            style={{
              textAlign: "center",
              marginTop: 18,
              paddingTop: 16,
              borderTop: "1px dashed rgba(22, 20, 15, 0.25)",
              width: "100%",
            }}
          >
            <p
              style={{
                fontFamily: "monospace",
                fontSize: 11,
                color: "#8C8575",
                margin: 0,
                letterSpacing: "0.04em",
              }}
            >
              SUMPAH BOOT STUDIO • TOUCHSCREEN PHOTOBOX
            </p>
          </div>
        </div>
      </main>
    </>
  );
}
