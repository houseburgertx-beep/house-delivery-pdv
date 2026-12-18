import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug") || "house190hamburgueria";
  const channel = searchParams.get("channel");

  const store = await prisma.store.findUnique({ where: { slug } });
  if (!store) {
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  const orders = await prisma.order.findMany({
    where: {
      storeId: store.id,
      ...(channel && channel !== "ALL" ? { channel } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      items: true,
      statusEvents: { orderBy: { createdAt: "asc" } },
      deliveryZone: true,
    },
  });

  const validOrders = orders.filter((o) => o.status !== "CANCELED");
  const totalSalesCents = validOrders.reduce((s, o) => s + o.totalCents, 0);
  const avgTicketCents =
    validOrders.length > 0 ? Math.round(totalSalesCents / validOrders.length) : 0;

  return NextResponse.json({
    orders,
    summary: {
      totalOrders: orders.length,
      activeOrders: orders.filter(
        (o) => !["DELIVERED", "CANCELED"].includes(o.status)
      ).length,
      totalSalesCents,
      avgTicketCents,
      takeatSyncedCount: orders.filter((o) =>
        ["SYNCED", "MOCK_SYNCED"].includes(o.takeatSyncStatus)
      ).length,
      takeatErrorCount: orders.filter((o) => o.takeatSyncStatus === "ERROR")
        .length,
    },
  });
}
