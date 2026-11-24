import Link from "next/link";

export default function NotFound() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        background: "var(--bg, #F1ECE2)",
        color: "var(--ink, #16140F)",
        fontFamily: "var(--font-sans, sans-serif)",
        textAlign: "center",
        padding: 24,
      }}
    >
      <h2 style={{ fontSize: 32, fontWeight: 700, marginBottom: 12 }}>
        404 — Halaman Tidak Ditemukan
      </h2>
      <p style={{ fontSize: 18, color: "var(--muted, #5A5548)", marginBottom: 24 }}>
        Halaman atau sesi photobox yang Anda tuju tidak tersedia.
      </p>
      <Link
        href="/"
        style={{
          display: "inline-block",
          padding: "14px 28px",
          background: "var(--ink, #16140F)",
          color: "var(--bg, #F1ECE2)",
          fontWeight: 700,
          textDecoration: "none",
          boxShadow: "6px 6px 0 var(--orange, #FF5A36)",
        }}
      >
        KEMBALI KE KIOSK
      </Link>
    </div>
  );
}
