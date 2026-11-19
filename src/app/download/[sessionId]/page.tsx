import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ sessionId: string }>;
  searchParams?: Promise<{ tunnel?: string }>;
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

  let rawPhotos: string[] = [];
  const rawDir = path.join(capturesRoot, "raw", sessionId);
  if (fs.existsSync(rawDir)) {
    rawPhotos = fs
      .readdirSync(rawDir)
      .filter((f) => /\.jpe?g$/i.test(f))
      .map((f) => `/captures/raw/${sessionId}/${f}`);
  }

  // 2. Fallback jika di Vercel (file lokal tidak ada di cloud):
  if (!stripUrl) {
    if (tunnelParam) {
      stripUrl = `${tunnelParam}/captures/strips/${stripFilename}`;
      rawPhotos = [1, 2, 3].map(
        (num) => `${tunnelParam}/captures/raw/${sessionId}/pose_${num}_${sessionId}.jpg`
      );
    } else if (process.env.PUBLIC_TUNNEL_URL) {
      const base = process.env.PUBLIC_TUNNEL_URL.replace(/\/$/, "");
      stripUrl = `${base}/captures/strips/${stripFilename}`;
      rawPhotos = [1, 2, 3].map(
        (num) => `${base}/captures/raw/${sessionId}/pose_${num}_${sessionId}.jpg`
      );
    } else if (process.env.SUPABASE_URL) {
      const bucket = process.env.SUPABASE_BUCKET || "photos";
      const base = process.env.SUPABASE_URL.replace(/\/$/, "");
      stripUrl = `${base}/storage/v1/object/public/${bucket}/${sessionId}/strip_${sessionId}.jpg`;
      rawPhotos = [1, 2, 3].map(
        (num) => `${base}/storage/v1/object/public/${bucket}/${sessionId}/raw/pose_${num}_${sessionId}.jpg`
      );
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        overflowY: "auto",
        background:
          "linear-gradient(#16140F0d 1px,transparent 1px) 0 0/32px 32px,linear-gradient(90deg,#16140F0d 1px,transparent 1px) 0 0/32px 32px,#F1ECE2",
        color: "#16140F",
        padding: "28px 18px 48px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: 24, maxWidth: 440 }}>
        <div
          className="m"
          style={{
            display: "inline-block",
            background: "#F2D544",
            border: "2px solid #16140F",
            padding: "4px 12px",
            marginBottom: 12,
          }}
        >
          SUMPAH BOOT
        </div>
        <h1 style={{ fontSize: 34, lineHeight: 1.05, marginBottom: 8 }}>
          Foto kamu siap!
        </h1>
        <p className="g" style={{ fontSize: 15 }}>
          Tekan tombol di bawah untuk menyimpan Photo Strip &amp; foto asli ke galeri HP.
        </p>
      </div>

      <div
        className="st"
        style={{ width: "100%", maxWidth: 400, marginBottom: 24, gap: 16 }}
      >
        {stripUrl ? (
          <>
            <img
              src={stripUrl}
              alt="Photo Strip HD"
              style={{
                width: "100%",
                maxHeight: "62vh",
                objectFit: "contain",
                border: "2px solid #16140F",
                display: "block",
              }}
            />
            <a
              href={stripUrl}
              download={`photobox_${sessionId}.jpg`}
              className="b full-width"
              style={{ textDecoration: "none", fontSize: 17, minHeight: 54 }}
            >
              📥 UNDUH PHOTO STRIP HD
            </a>
          </>
        ) : (
          <p className="m g" style={{ padding: 24, textAlign: "center" }}>
            Photo strip untuk sesi ini belum tersedia.
          </p>
        )}
      </div>

      {rawPhotos.length > 0 && (
        <div style={{ width: "100%", maxWidth: 400 }}>
          <div className="m g" style={{ marginBottom: 10 }}>
            Foto Individual ({rawPhotos.length})
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 10,
            }}
          >
            {rawPhotos.map((p, idx) => (
              <a
                key={p}
                href={p}
                download={`pose_${idx + 1}_${sessionId}.jpg`}
                style={{
                  display: "block",
                  border: "2px solid #16140F",
                  boxShadow: "4px 4px 0 #16140F",
                  aspectRatio: "1",
                  overflow: "hidden",
                  background: "#fff",
                }}
              >
                <img
                  src={p}
                  alt={`Pose ${idx + 1}`}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
              </a>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
