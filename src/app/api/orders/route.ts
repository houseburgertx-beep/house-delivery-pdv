import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { calculateOrderPricing } from "@/lib/pricing";
import { normalizePhone } from "@/lib/format";
import { sendOrderToTakeat } from "@/lib/takeat";

const createOrderSchema = z.object({
  storeSlug: z.string().min(1),
  channel: z.enum(["SITE", "PDV", "WHATSAPP"]).default("SITE"),
  fulfillment: z.enum(["delivery", "pickup"]).default("delivery"),
  customerName: z.string().min(2, "Informe o nome do cliente."),
  customerPhone: z.string().min(8, "Informe um telefone válido."),
  deliveryZoneId: z.string().nullable().optional(),
  customDeliveryFeeCents: z.number().int().min(0).optional(),
  address: z
    .object({
      street: z.string().min(2),
      number: z.string().min(1),
      complement: z.string().optional(),
      neighborhood: z.string().min(1),
      city: z.string().optional(),
      state: z.string().optional(),
      zipCode: z.string().optional(),
      reference: z.string().optional(),
    })
    .nullable()
    .optional(),
  paymentMethodId: z.string().min(1, "Escolha a forma de pagamento."),
  changeForCents: z.number().int().min(0).nullable().optional(),
  couponCode: z.string().nullable().optional(),
  manualDiscountCents: z.number().int().min(0).optional(),
  additionalFeeCents: z.number().int().min(0).optional(),
  notes: z.string().max(500).optional(),
  idempotencyKey: z.string().min(8).optional(),
  sendToTakeat: z.boolean().optional(),
  items: z
    .array(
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
    )
    .min(1, "Adicione ao menos 1 item."),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Verifique os dados do pedido.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const idempotencyKey =
      req.headers.get("Idempotency-Key") ||
      data.idempotencyKey ||
      crypto.randomUUID();

    // Idempotency check: never duplicate an order
    const existingOrder = await prisma.order.findUnique({
      where: { idempotencyKey },
      include: { items: true, statusEvents: true },
    });
    if (existingOrder) {
      return NextResponse.json({
        order: existingOrder,
        idempotentReplay: true,
      });
    }

    const store = await prisma.store.findUnique({
      where: { slug: data.storeSlug },
    });
    if (!store) {
      return NextResponse.json(
        { error: "Loja não encontrada." },
        { status: 404 }
      );
    }

    const isCustomerFacing = data.channel === "SITE";

    if (isCustomerFacing && !store.isOpen) {
      return NextResponse.json(
        { error: "A loja está fechada no momento." },
        { status: 400 }
      );
    }
    if (
      isCustomerFacing &&
      data.fulfillment === "delivery" &&
      !store.deliveryEnabled
    ) {
      return NextResponse.json(
        { error: "Delivery temporariamente pausado." },
        { status: 400 }
      );
    }
    if (
      isCustomerFacing &&
      data.fulfillment === "pickup" &&
      !store.pickupEnabled
    ) {
      return NextResponse.json(
        { error: "Retirada temporariamente pausada." },
        { status: 400 }
      );
    }
    if (data.fulfillment === "delivery" && !data.address?.street) {
      return NextResponse.json(
        { error: "Informe o endereço completo para entrega." },
        { status: 400 }
      );
    }

    const paymentMethod = await prisma.paymentMethod.findFirst({
      where: { id: data.paymentMethodId, storeId: store.id, isActive: true },
    });
    if (!paymentMethod) {
      return NextResponse.json(
        { error: "Forma de pagamento inválida ou inativa." },
        { status: 400 }
      );
    }

    // Server-side price calculation (never trust client totals)
    const pricing = await calculateOrderPricing({
      storeId: store.id,
      fulfillment: data.fulfillment,
      deliveryZoneId: data.deliveryZoneId,
      customDeliveryFeeCents: isCustomerFacing
        ? undefined
        : data.customDeliveryFeeCents,
      couponCode: data.couponCode,
      manualDiscountCents: isCustomerFacing ? 0 : data.manualDiscountCents ?? 0,
      additionalFeeCents: data.additionalFeeCents ?? 0,
      items: data.items.map((i) => ({
        ...i,
        unitPriceOverrideCents: isCustomerFacing
          ? undefined
          : i.unitPriceOverrideCents,
      })),
      enforceStoreRules: isCustomerFacing,
    });

    if (data.couponCode && pricing.couponError) {
      return NextResponse.json({ error: pricing.couponError }, { status: 400 });
    }

    const minOrder =
      data.fulfillment === "delivery"
        ? store.minOrderDelivery
        : store.minOrderPickup;

    if (isCustomerFacing && pricing.subtotalCents < minOrder) {
      return NextResponse.json(
        {
          error: `Pedido mínimo para ${
            data.fulfillment === "delivery" ? "entrega" : "retirada"
          } é R$ ${(minOrder / 100).toFixed(2).replace(".", ",")}.`,
        },
        { status: 400 }
      );
    }

    if (
      paymentMethod.acceptsChange &&
      data.changeForCents &&
      data.changeForCents < pricing.totalCents
    ) {
      return NextResponse.json(
        { error: "O valor de troco deve ser maior ou igual ao total do pedido." },
        { status: 400 }
      );
    }

    // Upsert customer automatically by phone
    const cleanPhone = normalizePhone(data.customerPhone);
    const customer = await prisma.customer.upsert({
      where: { storeId_phone: { storeId: store.id, phone: cleanPhone } },
      create: {
        storeId: store.id,
        name: data.customerName.trim(),
        phone: cleanPhone,
      },
      update: {
        name: data.customerName.trim(),
      },
    });

    // Save address if delivery
    if (data.fulfillment === "delivery" && data.address) {
      const existingAddr = await prisma.customerAddress.findFirst({
        where: {
          customerId: customer.id,
          street: data.address.street,
          number: data.address.number,
        },
      });
      if (!existingAddr) {
        await prisma.customerAddress.create({
          data: {
            customerId: customer.id,
            street: data.address.street,
            number: data.address.number,
            complement: data.address.complement ?? "",
            neighborhood: data.address.neighborhood,
            city: data.address.city ?? store.city,
            state: data.address.state ?? store.state,
            zipCode: data.address.zipCode ?? "",
            reference: data.address.reference ?? "",
          },
        });
      }
    }

    // Generate sequential order code
    const totalOrdersCount = await prisma.order.count({
      where: { storeId: store.id },
    });
    const orderCode = `H190-${1001 + totalOrdersCount}`;

    const channelTag =
      data.channel === "SITE"
        ? store.takeatChannelTag
        : store.takeatPdvChannelTag;

    const order = await prisma.order.create({
      data: {
        code: orderCode,
        storeId: store.id,
        customerId: customer.id,
        channel: data.channel,
        channelTag,
        fulfillment: data.fulfillment,
        status: "NEW",
        customerName: data.customerName.trim(),
        customerPhone: cleanPhone,
        addressJson:
          data.fulfillment === "delivery" && data.address
            ? JSON.stringify({
                ...data.address,
                city: data.address.city || store.city,
                state: data.address.state || store.state,
              })
            : null,
        deliveryZoneId:
          data.fulfillment === "delivery" ? data.deliveryZoneId ?? null : null,
        subtotalCents: pricing.subtotalCents,
        deliveryFeeCents: pricing.deliveryFeeCents,
        additionalFeeCents: pricing.additionalFeeCents,
        discountCents: pricing.discountCents,
        totalCents: pricing.totalCents,
        couponCode: pricing.appliedCouponCode,
        notes: (data.notes ?? "").trim(),
        paymentMethodId: paymentMethod.id,
        paymentMethodName: paymentMethod.name,
        paymentType: paymentMethod.type,
        prepaid: false,
        changeForCents: paymentMethod.acceptsChange
          ? data.changeForCents ?? null
          : null,
        idempotencyKey,
        takeatSyncStatus:
          (data.sendToTakeat ?? store.autoSendToTakeat) ? "PENDING" : "SKIPPED",
        items: {
          create: pricing.items.map((item) => ({
            productId: item.productId,
            name: item.name,
            takeatProductId: item.takeatProductId,
            externalCode: item.externalCode,
            quantity: item.quantity,
            unitPriceCents: item.unitPriceCents,
            totalPriceCents: item.totalPriceCents,
            notes: item.notes,
            complementsJson: JSON.stringify(item.complements),
          })),
        },
        statusEvents: {
          create: {
            toStatus: "NEW",
            source: data.channel,
            note:
              data.channel === "SITE"
                ? "Pedido recebido pelo site próprio"
                : `Pedido lançado via ${data.channel}`,
          },
        },
      },
      include: {
        items: true,
        statusEvents: true,
      },
    });

    // Increment coupon usage
    if (pricing.appliedCouponCode) {
      await prisma.coupon.update({
        where: {
          storeId_code: {
            storeId: store.id,
            code: pricing.appliedCouponCode,
          },
        },
        data: { usedCount: { increment: 1 } },
      });
    }

    // Dispatch to Takeat POST /v1/orders/integration if enabled
    let takeatResult = null;
    if (data.sendToTakeat ?? store.autoSendToTakeat) {
      takeatResult = await sendOrderToTakeat(order.id);
    }

    const freshOrder = await prisma.order.findUnique({
      where: { id: order.id },
      include: { items: true, statusEvents: true },
    });

    return NextResponse.json(
      {
        order: freshOrder,
        takeat: takeatResult,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Erro interno ao criar pedido.",
      },
      { status: 500 }
    );
  }
}
