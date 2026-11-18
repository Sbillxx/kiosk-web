import { NextRequest, NextResponse } from "next/server";
import {
  markOrderStatus,
  paymentStore,
  verifyMidtransSignature,
} from "@/lib/paymentStore";

export const dynamic = "force-dynamic";

/**
 * Midtrans HTTP Notification Webhook
 * Daftarkan URL publik (via ngrok):
 * https://<domain-ngrok>/api/payment/webhook
 */
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const orderId = String(payload.order_id || "");
    const statusCode = String(payload.status_code || "");
    const grossAmount = String(payload.gross_amount || "");
    const signatureKey = String(payload.signature_key || "");
    const transactionStatus = String(payload.transaction_status || "");

    if (!orderId) {
      return NextResponse.json({ error: "order_id wajib ada" }, { status: 400 });
    }

    const valid = verifyMidtransSignature(orderId, statusCode, grossAmount, signatureKey);
    if (!valid) {
      return NextResponse.json({ error: "Signature Midtrans tidak valid" }, { status: 403 });
    }

    if (!paymentStore.has(orderId)) {
      // Tetap balas 200 agar Midtrans tidak retry berulang untuk order lama
      return NextResponse.json({ ok: true, note: "order not in memory" });
    }

    if (transactionStatus === "settlement" || transactionStatus === "capture") {
      markOrderStatus(orderId, "settlement");
    } else if (transactionStatus === "expire") {
      markOrderStatus(orderId, "expired");
    } else if (transactionStatus === "cancel" || transactionStatus === "deny") {
      markOrderStatus(orderId, "cancel");
    }

    return NextResponse.json({ ok: true, orderId, status: transactionStatus });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
