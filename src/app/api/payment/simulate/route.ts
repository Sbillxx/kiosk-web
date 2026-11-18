import { NextRequest, NextResponse } from "next/server";
import { markOrderStatus, paymentStore } from "@/lib/paymentStore";

export const dynamic = "force-dynamic";

/**
 * Endpoint simulasi pembayaran sukses (untuk testing alur QRIS -> SSE -> Sesi
 * sebelum memasukkan Midtrans Server Key produksi).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderId = String(body?.orderId || "");
    if (!orderId || !paymentStore.has(orderId)) {
      return NextResponse.json(
        { success: false, error: "Order tidak ditemukan" },
        { status: 404 }
      );
    }

    const updated = markOrderStatus(orderId, "settlement");
    return NextResponse.json({ success: true, order: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Simulasi gagal";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
