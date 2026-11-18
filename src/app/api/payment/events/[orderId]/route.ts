import { NextRequest } from "next/server";
import { paymentEvents, paymentStore } from "@/lib/paymentStore";
import type { PaymentOrder } from "@/types/kiosk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Server-Sent Events (SSE) Real-Time Push untuk Status Pembayaran QRIS.
 * Begitu Midtrans mengirim webhook ke /api/payment/webhook, endpoint ini langsung
 * mendorong event "paid" ke layar Kiosk dalam < 50 ms tanpa polling!
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      };

      // Kirim status awal saat koneksi terbuka
      const current = paymentStore.get(orderId);
      if (current) {
        send("status", current);
        if (current.status === "settlement") {
          send("paid", current);
          controller.close();
          return;
        }
      } else {
        send("error", { message: "Order tidak ditemukan" });
      }

      const listener = (updatedOrder: PaymentOrder) => {
        send("status", updatedOrder);
        if (updatedOrder.status === "settlement") {
          send("paid", updatedOrder);
          cleanup();
          try {
            controller.close();
          } catch {}
        } else if (updatedOrder.status === "expired" || updatedOrder.status === "cancel") {
          send("expired", updatedOrder);
          cleanup();
          try {
            controller.close();
          } catch {}
        }
      };

      // Keepalive heartbeat tiap 15 detik agar ngrok/browser tidak memutus stream
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          cleanup();
        }
      }, 15000);

      const cleanup = () => {
        clearInterval(heartbeat);
        paymentEvents.off(`order:${orderId}`, listener);
      };

      paymentEvents.on(`order:${orderId}`, listener);

      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
