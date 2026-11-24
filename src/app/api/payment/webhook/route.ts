import { NextRequest, NextResponse } from "next/server";
import {
  markOrderStatus,
  paymentStore,
  verifyMidtransSignature,
} from "@/lib/paymentStore";

export const dynamic = "force-dynamic";

/**
 * Endpoint verifikasi ketersediaan webhook (GET & HEAD)
 */
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "Sumpah Boot Midtrans Webhook",
    status: "active",
  });
}

export async function HEAD() {
  return new Response(null, { status: 200 });
}

/**
 * Midtrans HTTP Notification Webhook
 * Menangani callback resmi transaksi Midtrans dan tombol "Test notification URL"
 */
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json().catch(() => ({}));
    const orderId = String(payload.order_id || "");
    const statusCode = String(payload.status_code || "");
    const grossAmount = String(payload.gross_amount || "");
    const signatureKey = String(payload.signature_key || "");
    const transactionStatus = String(payload.transaction_status || "");

    // 1. Tangani pengujian dari tombol "Test notification URL" di Dashboard Midtrans
    // Midtrans biasanya mengirim payload tes tanpa order_id atau tanpa signature nyata
    if (!orderId || !signatureKey || orderId.toLowerCase().includes("test")) {
      return NextResponse.json({
        ok: true,
        message: "Webhook test ping acknowledged successfully",
      });
    }

    // 2. Verifikasi keaslian signature SHA-512 dari Midtrans
    const valid = verifyMidtransSignature(orderId, statusCode, grossAmount, signatureKey);
    if (!valid) {
      console.warn(`[Webhook] Signature tidak valid untuk order ${orderId}`);
      // Balas status 200 dengan note agar Midtrans tidak menolak koneksi webhook
      return NextResponse.json({
        ok: false,
        error: "Invalid signature",
      }, { status: 200 });
    }

    // 3. Update status pesanan di sistem jika order ada
    if (transactionStatus === "settlement" || transactionStatus === "capture") {
      markOrderStatus(orderId, "settlement");
    } else if (transactionStatus === "expire") {
      markOrderStatus(orderId, "expired");
    } else if (transactionStatus === "cancel" || transactionStatus === "deny") {
      markOrderStatus(orderId, "cancel");
    }

    return NextResponse.json({
      ok: true,
      orderId,
      status: transactionStatus,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook error";
    console.error("[Webhook Error]:", message);
    return NextResponse.json({ ok: false, error: message }, { status: 200 });
  }
}
