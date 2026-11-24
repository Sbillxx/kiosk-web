"use client";

import type { PaymentOrder } from "@/types/kiosk";

interface PaymentScreenProps {
  order: PaymentOrder | null;
  loading: boolean;
  error: string | null;
  sseConnected: boolean;
  onRetry: () => void;
  onCancel: () => void;
  onSimulatePaid: () => void;
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function PaymentScreen({
  order,
  loading,
  error,
  sseConnected,
  onRetry,
  onCancel,
  onSimulatePaid,
}: PaymentScreenProps) {
  const isPaid = order?.status === "settlement";
  const allowDemoBtn =
    process.env.NEXT_PUBLIC_ENABLE_DEMO_PAY !== "false" || order?.mode === "demo";

  return (
    <section className="screen">
      <div className="payment-body">
        <div className="payment-left">
          <div className="m g" style={{ marginBottom: 14 }}>
            Midtrans QRIS · Verifikasi otomatis
          </div>
          <h1 className="payment-h1">
            Scan QRIS,<br />
            langsung <span className="hl">foto.</span>
          </h1>
          <p className="g" style={{ fontSize: 22, lineHeight: 1.45 }}>
            Buka GoPay, OVO, Dana, ShopeePay, atau m-Banking lalu scan kode QR di samping.
          </p>

          <div className="payment-price-box">
            <span className="m">TOTAL BAYAR</span>
            <span className="payment-price-amount">
              {formatRupiah(order?.amount ?? 25000)}
            </span>
          </div>

          <div>
            <div className={`m payment-sse-pill ${isPaid ? "paid" : ""}`}>
              <span className="sse-dot" />
              <span>
                {loading
                  ? "Membuat QRIS dinamis…"
                  : error
                  ? `Error: ${error}`
                  : isPaid
                  ? "PEMBAYARAN LUNAS! MEMULAI SESI…"
                  : sseConnected
                  ? "Menunggu pembayaran (Real-time SSE aktif)"
                  : "Menghubungkan status real-time…"}
              </span>
            </div>
          </div>

          <div className="payment-actions">
            {allowDemoBtn && order && !isPaid && (
              <button className="b b-blue" type="button" onClick={onSimulatePaid}>
                <span>SIMULASI BAYAR LUNAS ⚡</span>
              </button>
            )}
            {error && (
              <button className="b" type="button" onClick={onRetry}>
                COBA LAGI
              </button>
            )}
            <button className="b o" type="button" onClick={onCancel}>
              ← BATAL
            </button>
          </div>
        </div>

        <div className="payment-right">
          <div className="qris-card">
            <div className="qris-header">
              <strong style={{ fontSize: 26, letterSpacing: "0.06em" }}>QRIS</strong>
              <span className="m qris-mode-badge">
                {order?.mode === "midtrans_live"
                  ? "LIVE"
                  : order?.mode === "midtrans_sandbox"
                  ? "SANDBOX"
                  : "DEMO MODE"}
              </span>
            </div>

            <div className="qris-img-box">
              {loading ? (
                <span className="m g">Generating…</span>
              ) : order?.qrUrl ? (
                <img src={order.qrUrl} alt="Kode QRIS Pembayaran" />
              ) : (
                <span className="m g">QR tidak tersedia</span>
              )}
            </div>

            <div className="m g" style={{ fontSize: 13, textAlign: "center", fontWeight: 700 }}>
              {order ? `ORDER: ${order.orderId}` : "Menunggu order…"}
            </div>

            {order?.qrActionUrl && order.mode === "midtrans_sandbox" && !isPaid && (
              <div style={{ marginTop: 12, width: "100%" }}>
                <button
                  type="button"
                  onClick={() => {
                    if (order?.qrActionUrl) {
                      navigator.clipboard.writeText(order.qrActionUrl);
                      alert(
                        "URL QRIS Midtrans berhasil disalin!\n\nBuka tab simulator Midtrans, lalu paste (Ctrl+V) ke kolom 'QR Code Image Url' dan klik 'Scan QR'."
                      );
                    }
                  }}
                  className="b"
                  style={{
                    fontSize: 13,
                    padding: "12px 14px",
                    background: "#F2D544",
                    color: "var(--ink)",
                    cursor: "pointer",
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    fontWeight: 700,
                    boxShadow: "4px 4px 0 var(--ink)",
                    border: "2px solid var(--ink)",
                  }}
                >
                  <span>📋</span>
                  <span>Salin URL Simulator Midtrans</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
