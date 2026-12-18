import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const order = await prisma.order.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      store: {
        select: {
          slug: true,
          name: true,
          whatsapp: true,
          primaryColor: true,
          prepTimeMin: true,
          prepTimeMax: true,
        },
      },
      items: true,
      statusEvents: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!order) {
    return NextResponse.json(
      { error: "Pedido não encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json(order);
}
