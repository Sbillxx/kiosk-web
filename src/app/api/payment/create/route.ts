import { NextRequest, NextResponse } from "next/server";
import { createQrisOrder } from "@/lib/paymentStore";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const amount = body?.amount ? Number(body.amount) : undefined;
    const order = await createQrisOrder(amount);

    return NextResponse.json({
      success: true,
      order,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal membuat transaksi QRIS";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
