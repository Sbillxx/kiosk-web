import { NextRequest, NextResponse } from "next/server";
import { markOrderStatus, paymentStore } from "@/lib/paymentStore";

export const dynamic = "force-dynamic";

/**
 * Otomatis mensimulasikan pembayaran lunas ke Midtrans Sandbox v2 QRIS.
 * Ini memastikan transaksi di Dashboard Midtrans resmi berubah jadi SETTLEMENT (Lunas).
 */
async function triggerMidtransV2Simulation(qrActionUrl: string) {
  try {
    // 1. Ambil journeyId dari halaman simulator v2
    const simPage = await fetch("https://simulator.sandbox.midtrans.com/v2/qris/index").then((r) =>
      r.text()
    );
    const journeyMatch = simPage.match(/journeyId=([^"&]+)/);
    if (!journeyMatch) return;
    const journeyId = journeyMatch[1];

    // 2. Scan QR di simulator
    const scanPage = await fetch(
      `https://simulator.sandbox.midtrans.com/v2/qris/payment?journeyId=${journeyId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ qrCodeUrl: qrActionUrl }),
      }
    ).then((r) => r.text());

    const refMatch = scanPage.match(/name="referenceId"[^>]*value="([^"]+)"/);
    const expMatch = scanPage.match(/name="exploreData"[^>]*value="([^"]+)"/);
    if (!refMatch || !expMatch) return;

    const exploreData = expMatch[1].replace(/&quot;/g, '"');

    // 3. Eksekusi bayar ke simulator v2 Midtrans
    await fetch(
      `https://simulator.sandbox.midtrans.com/v2/qris/payment/gopay?journeyId=${journeyId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          journeyId,
          referenceId: refMatch[1],
          exploreData,
          issuer: "gopay",
        }),
      }
    );
    console.log("[Midtrans Sandbox] Sukses mensimulasikan lunas via v2 simulator!");
  } catch (err) {
    console.warn("[Midtrans Sandbox] Error saat simulasi v2:", err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderId = String(body?.orderId || "");
    if (!orderId) {
      return NextResponse.json({ success: false, error: "orderId wajib diisi" }, { status: 400 });
    }

    const order = paymentStore.get(orderId);

    // Jika ini order Midtrans Sandbox, jalankan trigger v2 ke Midtrans di background
    if (order?.qrActionUrl) {
      triggerMidtransV2Simulation(order.qrActionUrl);
    }

    // Update status lokal & dorong notifikasi real-time SSE ke Kiosk UI
    const updated = paymentStore.has(orderId)
      ? markOrderStatus(orderId, "settlement")
      : { orderId, status: "settlement", mode: "demo" };

    return NextResponse.json({ success: true, order: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Simulasi gagal";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
