import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/format";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug") || "house190hamburgueria";
  const phone = normalizePhone(searchParams.get("phone") || "");

  if (phone.length < 8) {
    return NextResponse.json(
      { error: "Informe um telefone válido com DDD." },
      { status: 400 }
    );
  }

  const store = await prisma.store.findUnique({ where: { slug } });
  if (!store) {
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  const orders = await prisma.order.findMany({
    where: { storeId: store.id, customerPhone: phone },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { items: true },
  });

  const customer = await prisma.customer.findUnique({
    where: { storeId_phone: { storeId: store.id, phone } },
    include: { addresses: true },
  });

  return NextResponse.json({ customer, orders });
}
