import { NextRequest, NextResponse } from "next/server";
import { markOrderStatus, paymentStore } from "@/lib/paymentStore";

export const dynamic = "force-dynamic";

/**
 * Endpoint simulasi pembayaran sukses.
 * Mendukung sinkronisasi background ke simulator resmi Midtrans Sandbox
 * agar status transaksi di dashboard Midtrans ikut berubah jadi Settlement.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderId = String(body?.orderId || "");
    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "orderId wajib diisi" },
        { status: 400 }
      );
    }

    const order = paymentStore.get(orderId);

    // Jika transaksi dibuat via Midtrans Sandbox dan punya qrActionUrl,
    // picu simulator Midtrans di background agar tercatat di dashboard Midtrans
    if (order?.qrActionUrl) {
      const qrUrl = order.qrActionUrl;
      fetch("https://simulator.sandbox.midtrans.com/qris/payment", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ qrCodeUrl: qrUrl }),
      })
        .then((r) => r.text())
        .then((simPage) => {
          const ref = simPage.match(/name="referenceId"[^>]*value="([^"]+)"/)?.[1];
          const qrs = simPage.match(/name="qrString"[^>]*value="([^"]+)"/)?.[1];
          if (ref && qrs) {
            return fetch("https://simulator.sandbox.midtrans.com/qris/payment/gopay", {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: new URLSearchParams({ referenceId: ref, qrString: qrs, issuer: "gopay" }),
            });
          }
        })
        .catch((e) => console.warn("[Midtrans Simulator Trigger Error]:", e));
    }

    // Update status lokal & dorong notifikasi real-time SSE ke layar Kiosk
    const updated = paymentStore.has(orderId)
      ? markOrderStatus(orderId, "settlement")
      : { orderId, status: "settlement", mode: "demo" };

    return NextResponse.json({ success: true, order: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Simulasi gagal";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
