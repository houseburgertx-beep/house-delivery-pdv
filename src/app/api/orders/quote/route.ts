import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calculateOrderPricing } from "@/lib/pricing";

const quoteSchema = z.object({
  storeSlug: z.string().min(1),
  fulfillment: z.enum(["delivery", "pickup"]).default("delivery"),
  deliveryZoneId: z.string().nullable().optional(),
  customDeliveryFeeCents: z.number().int().min(0).optional(),
  couponCode: z.string().nullable().optional(),
  manualDiscountCents: z.number().int().min(0).optional(),
  additionalFeeCents: z.number().int().min(0).optional(),
  enforceStoreRules: z.boolean().optional(),
  items: z.array(
    z.object({
      productId: z.string().min(1),
      quantity: z.number().int().min(1),
      notes: z.string().max(255).optional(),
      unitPriceOverrideCents: z.number().int().min(0).optional(),
      complements: z
        .array(
          z.object({
            optionId: z.string().min(1),
            quantity: z.number().int().min(1),
          })
        )
        .optional(),
    })
  ),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const store = await prisma.store.findUnique({
      where: { slug: parsed.data.storeSlug },
    });
    if (!store) {
      return NextResponse.json(
        { error: "Loja não encontrada." },
        { status: 404 }
      );
    }

    const result = await calculateOrderPricing({
      storeId: store.id,
      fulfillment: parsed.data.fulfillment,
      deliveryZoneId: parsed.data.deliveryZoneId,
      customDeliveryFeeCents: parsed.data.customDeliveryFeeCents,
      couponCode: parsed.data.couponCode,
      manualDiscountCents: parsed.data.manualDiscountCents,
      additionalFeeCents: parsed.data.additionalFeeCents,
      items: parsed.data.items,
      enforceStoreRules: parsed.data.enforceStoreRules ?? true,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao calcular pedido." },
      { status: 400 }
    );
  }
}
