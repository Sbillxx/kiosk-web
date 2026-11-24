import crypto from "crypto";
import { EventEmitter } from "events";
import QRCode from "qrcode";
import type { PaymentOrder } from "@/types/kiosk";

declare global {
  // Singleton di globalThis agar HMR Next.js dev & API routes berbagi memori yang sama
  // eslint-disable-next-line no-var
  var __paymentStore: Map<string, PaymentOrder> | undefined;
  // eslint-disable-next-line no-var
  var __paymentEvents: EventEmitter | undefined;
}

export const paymentStore: Map<string, PaymentOrder> =
  globalThis.__paymentStore ?? new Map<string, PaymentOrder>();
globalThis.__paymentStore = paymentStore;

export const paymentEvents: EventEmitter =
  globalThis.__paymentEvents ?? new EventEmitter();
paymentEvents.setMaxListeners(100);
globalThis.__paymentEvents = paymentEvents;

export function getMidtransConfig() {
  const serverKey = (process.env.MIDTRANS_SERVER_KEY || "").trim();
  const isProd = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const amount = Number(process.env.SESSION_PRICE || 25000);
  const baseUrl = isProd
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";

  return {
    serverKey,
    isProd,
    amount: Number.isFinite(amount) && amount > 0 ? amount : 25000,
    baseUrl,
    hasMidtrans: serverKey.length > 0,
  };
}

export async function createQrisOrder(customAmount?: number): Promise<PaymentOrder> {
  const cfg = getMidtransConfig();
  const grossAmount = customAmount && customAmount > 0 ? customAmount : cfg.amount;
  const orderId = `PB-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const expiryDate = new Date(Date.now() + 5 * 60 * 1000); // 5 menit

  // 1. Jika MIDTRANS_SERVER_KEY terisi -> Tembak Midtrans Core API QRIS nyata
  if (cfg.hasMidtrans) {
    const authHeader = Buffer.from(`${cfg.serverKey}:`).toString("base64");
    const res = await fetch(`${cfg.baseUrl}/v2/charge`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        payment_type: "qris",
        transaction_details: {
          order_id: orderId,
          gross_amount: grossAmount,
        },
        qris: {
          acquirer: "gopay",
        },
        custom_expiry: {
          expiry_duration: 5,
          unit: "minute",
        },
      }),
    });

    const data = await res.json();
    if (!res.ok || (data.status_code && !String(data.status_code).startsWith("2"))) {
      throw new Error(data.status_message || "Midtrans gagal membuat QRIS");
    }

    const qrAction = Array.isArray(data.actions)
      ? data.actions.find((a: { name?: string }) => a.name === "generate-qr-code")
      : null;

    const qrActionUrl = qrAction?.url || "";
    let qrUrl = qrActionUrl;
    const qrString: string | undefined = data.qr_string;

    // Jika qr_string tersedia, render ke dataURL lokal agar 0ms load di browser kiosk
    if (qrString) {
      qrUrl = await QRCode.toDataURL(qrString, {
        width: 320,
        margin: 1,
        color: { dark: "#16140F", light: "#FFFFFF" },
      });
    }

    const order: PaymentOrder = {
      orderId,
      amount: grossAmount,
      status: "pending",
      qrUrl,
      qrString,
      qrActionUrl,
      expiryTime: data.expiry_time || expiryDate.toISOString(),
      mode: cfg.isProd ? "midtrans_live" : "midtrans_sandbox",
      createdAt: Date.now(),
    };
    paymentStore.set(orderId, order);
    return order;
  }

  // 2. Mode Demo / Simulasi Lokal (jika MIDTRANS_SERVER_KEY belum diisi di .env.local)
  const demoQrPayload = `00020101021226580014ID.CO.PHOTOBOX0115${orderId}5405${grossAmount}5802ID5915PHOTOBOX STUDIO6304DEMO`;
  const qrDataUrl = await QRCode.toDataURL(demoQrPayload, {
    width: 320,
    margin: 1,
    color: { dark: "#16140F", light: "#FFFFFF" },
  });

  const order: PaymentOrder = {
    orderId,
    amount: grossAmount,
    status: "pending",
    qrUrl: qrDataUrl,
    qrString: demoQrPayload,
    expiryTime: expiryDate.toISOString(),
    mode: "demo",
    createdAt: Date.now(),
  };
  paymentStore.set(orderId, order);
  return order;
}

export function verifyMidtransSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  signatureKey: string
): boolean {
  const { serverKey, hasMidtrans } = getMidtransConfig();
  if (!hasMidtrans) return true; // Izinkan simulasi lokal saat mode demo
  const raw = `${orderId}${statusCode}${grossAmount}${serverKey}`;
  const expected = crypto.createHash("sha512").update(raw).digest("hex");
  return expected === signatureKey;
}

export function markOrderStatus(
  orderId: string,
  status: PaymentOrder["status"]
): PaymentOrder | null {
  const order = paymentStore.get(orderId);
  if (!order) return null;

  order.status = status;
  if (status === "settlement") {
    order.paidAt = Date.now();
  }
  paymentStore.set(orderId, order);

  // Dorong notifikasi instan ke seluruh listener SSE
  paymentEvents.emit(`order:${orderId}`, order);
  return order;
}
