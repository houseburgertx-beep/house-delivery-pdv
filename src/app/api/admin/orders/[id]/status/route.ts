import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const statusSchema = z.object({
  status: z.enum([
    "NEW",
    "PREPARING",
    "READY",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELED",
  ]),
  cancelReason: z.string().max(300).optional(),
  note: z.string().max(300).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json();
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Status inválido.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) {
    return NextResponse.json(
      { error: "Pedido não encontrado." },
      { status: 404 }
    );
  }

  if (
    parsed.data.status === "CANCELED" &&
    (!parsed.data.cancelReason || parsed.data.cancelReason.trim().length < 3)
  ) {
    return NextResponse.json(
      { error: "Informe o motivo do cancelamento." },
      { status: 400 }
    );
  }

  const updated = await prisma.order.update({
    where: { id },
    data: {
      status: parsed.data.status,
      cancelReason:
        parsed.data.status === "CANCELED"
          ? parsed.data.cancelReason?.trim()
          : order.cancelReason,
      statusEvents: {
        create: {
          fromStatus: order.status,
          toStatus: parsed.data.status,
          source: "ADMIN",
          note:
            parsed.data.note ||
            (parsed.data.status === "CANCELED"
              ? `Cancelado: ${parsed.data.cancelReason}`
              : ""),
        },
      },
    },
    include: {
      items: true,
      statusEvents: { orderBy: { createdAt: "asc" } },
    },
  });

  return NextResponse.json(updated);
}
