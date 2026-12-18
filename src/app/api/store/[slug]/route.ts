import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  const store = await prisma.store.findUnique({
    where: { slug },
    include: {
      categories: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: {
          products: {
            orderBy: { sortOrder: "asc" },
            include: {
              complementLinks: {
                orderBy: { sortOrder: "asc" },
                include: {
                  group: {
                    include: {
                      options: {
                        where: { isAvailable: true },
                        orderBy: { sortOrder: "asc" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      deliveryZones: {
        where: { isActive: true },
        orderBy: { neighborhood: "asc" },
      },
      paymentMethods: {
        where: { isActive: true },
      },
      coupons: {
        where: { isActive: true },
        select: {
          id: true,
          code: true,
          type: true,
          value: true,
          minOrderCents: true,
        },
      },
    },
  });

  if (!store) {
    return NextResponse.json(
      { error: "Loja não encontrada." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ...store,
    openingHours: (() => {
      try {
        return JSON.parse(store.openingHoursJson);
      } catch {
        return [];
      }
    })(),
  });
}
