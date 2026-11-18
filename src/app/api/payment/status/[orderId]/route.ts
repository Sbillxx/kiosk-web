import { NextRequest, NextResponse } from "next/server";
import { paymentStore } from "@/lib/paymentStore";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  const order = paymentStore.get(orderId);
  if (!order) {
    return NextResponse.json({ success: false, error: "Order tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ success: true, order });
}
