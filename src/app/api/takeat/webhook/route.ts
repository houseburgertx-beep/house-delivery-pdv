import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

const TAKEAT_STATUS_MAP: Record<string, string> = {
  pending: "NEW",
  new: "NEW",
  accepted: "PREPARING",
  confirmed: "PREPARING",
  preparing: "PREPARING",
  in_preparation: "PREPARING",
  ready: "READY",
  ready_for_pickup: "READY",
  dispatched: "OUT_FOR_DELIVERY",
  out_for_delivery: "OUT_FOR_DELIVERY",
  delivering: "OUT_FOR_DELIVERY",
  delivered: "DELIVERED",
  completed: "DELIVERED",
  finished: "DELIVERED",
  canceled: "CANCELED",
  cancelled: "CANCELED",
  rejected: "CANCELED",
};

export async function POST(req: Request) {
  const rawBody = await req.text();
  const secret = process.env.TAKEAT_WEBHOOK_SECRET;

  // Verify HMAC-SHA256 signature if configured
  if (secret) {
    const signature =
      req.headers.get("x-takeat-signature") ||
      req.headers.get("x-webhook-signature") ||
      "";
    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");

    const cleanSig = signature.replace(/^sha256=/, "");
    if (!cleanSig || cleanSig !== expected) {
      return NextResponse.json(
        { error: "Assinatura de webhook inválida." },
        { status: 401 }
      );
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const eventType = String(payload.event || payload.type || "");
  const data = (payload.data as Record<string, unknown> | undefined) ?? payload;

  const externalOrderId = String(
    data.order_id ?? data.external_order_id ?? ""
  ).trim();
  const takeatOrderId = String(data.id ?? data.takeat_order_id ?? "").trim();
  const remoteStatus = String(data.status ?? data.new_status ?? "")
    .toLowerCase()
    .trim();

  if (!externalOrderId && !takeatOrderId) {
    return NextResponse.json({ received: true, ignored: "no_order_id" });
  }

  const order = await prisma.order.findFirst({
    where: {
      OR: [
        ...(externalOrderId ? [{ code: externalOrderId }] : []),
        ...(takeatOrderId ? [{ takeatOrderId }] : []),
      ],
    },
  });

  if (!order) {
    return NextResponse.json({ received: true, ignored: "order_not_found" });
  }

  const mappedStatus = TAKEAT_STATUS_MAP[remoteStatus];
  if (!mappedStatus || mappedStatus === order.status) {
    return NextResponse.json({
      received: true,
      eventType,
      orderCode: order.code,
      statusUnchanged: true,
    });
  }

  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: mappedStatus,
      statusEvents: {
        create: {
          fromStatus: order.status,
          toStatus: mappedStatus,
          source: "TAKEAT_WEBHOOK",
          note: `Atualizado via webhook Takeat (${remoteStatus})`,
        },
      },
    },
  });

  return NextResponse.json({
    received: true,
    orderCode: order.code,
    newStatus: mappedStatus,
  });
}
