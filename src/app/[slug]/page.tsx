import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StorefrontClient } from "@/components/StorefrontClient";

export const dynamic = "force-dynamic";

export default async function StorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const store = await prisma.store.findUnique({
    where: { slug },
    include: {
      categories: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: {
          products: {
            where: { isAvailable: true },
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
    notFound();
  }

  const openingHours = (() => {
    try {
      return JSON.parse(store.openingHoursJson);
    } catch {
      return [];
    }
  })();

  return (
    <StorefrontClient
      store={{
        ...store,
        openingHours,
      }}
    />
  );
}
