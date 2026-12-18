import { prisma } from "./prisma";

export interface SelectedComplementInput {
  optionId: string;
  quantity: number;
}

export interface OrderItemInput {
  productId: string;
  quantity: number;
  notes?: string;
  complements?: SelectedComplementInput[];
  // Optional price override used only by PDV operators when allowed
  unitPriceOverrideCents?: number;
}

export interface PricedComplement {
  optionId: string;
  groupId: string;
  groupName: string;
  name: string;
  quantity: number;
  priceCents: number;
  takeatOptionId: number | null;
  externalCode: string | null;
}

export interface PricedOrderItem {
  productId: string;
  name: string;
  takeatProductId: number | null;
  externalCode: string | null;
  quantity: number;
  basePriceCents: number;
  complementsUnitCents: number;
  unitPriceCents: number;
  totalPriceCents: number;
  notes: string;
  complements: PricedComplement[];
}

export interface PriceCalculationResult {
  items: PricedOrderItem[];
  subtotalCents: number;
  deliveryFeeCents: number;
  additionalFeeCents: number;
  discountCents: number;
  totalCents: number;
  appliedCouponCode: string | null;
  couponError?: string;
}

export async function calculateOrderPricing(params: {
  storeId: string;
  fulfillment: "delivery" | "pickup";
  deliveryZoneId?: string | null;
  customDeliveryFeeCents?: number;
  couponCode?: string | null;
  manualDiscountCents?: number;
  additionalFeeCents?: number;
  customerPhone?: string;
  items: OrderItemInput[];
  enforceStoreRules?: boolean;
}): Promise<PriceCalculationResult> {
  const {
    storeId,
    fulfillment,
    deliveryZoneId,
    customDeliveryFeeCents,
    couponCode,
    manualDiscountCents = 0,
    additionalFeeCents = 0,
    items,
    enforceStoreRules = true,
  } = params;

  if (!items.length) {
    throw new Error("Adicione pelo menos um item ao pedido.");
  }

  const productIds = Array.from(new Set(items.map((i) => i.productId)));
  const dbProducts = await prisma.product.findMany({
    where: { id: { in: productIds }, storeId },
    include: {
      complementLinks: {
        include: {
          group: {
            include: {
              options: true,
            },
          },
        },
      },
    },
  });

  const productMap = new Map(dbProducts.map((p) => [p.id, p]));
  const pricedItems: PricedOrderItem[] = [];

  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new Error(`Produto não encontrado (${item.productId}).`);
    }
    if (enforceStoreRules && !product.isAvailable) {
      throw new Error(`O produto "${product.name}" está indisponível no momento.`);
    }

    const quantity = Math.max(1, Math.floor(item.quantity));
    const basePriceCents =
      item.unitPriceOverrideCents !== undefined
        ? Math.max(0, Math.round(item.unitPriceOverrideCents))
        : product.promoPriceCents ?? product.priceCents;

    // Build lookup of allowed options for this product
    const optionMap = new Map<
      string,
      {
        option: (typeof product.complementLinks)[number]["group"]["options"][number];
        group: (typeof product.complementLinks)[number]["group"];
      }
    >();

    for (const link of product.complementLinks) {
      for (const opt of link.group.options) {
        optionMap.set(opt.id, { option: opt, group: link.group });
      }
    }

    const groupCounts = new Map<string, number>();
    const pricedComplements: PricedComplement[] = [];
    let complementsUnitCents = 0;

    for (const sel of item.complements ?? []) {
      if (sel.quantity <= 0) continue;
      const entry = optionMap.get(sel.optionId);
      if (!entry) {
        throw new Error(`Complemento inválido para "${product.name}".`);
      }
      if (enforceStoreRules && !entry.option.isAvailable) {
        throw new Error(`Complemento "${entry.option.name}" está indisponível.`);
      }
      const optQty = Math.min(sel.quantity, entry.option.maxQuantity);
      complementsUnitCents += entry.option.priceCents * optQty;
      groupCounts.set(
        entry.group.id,
        (groupCounts.get(entry.group.id) ?? 0) + optQty
      );
      pricedComplements.push({
        optionId: entry.option.id,
        groupId: entry.group.id,
        groupName: entry.group.name,
        name: entry.option.name,
        quantity: optQty,
        priceCents: entry.option.priceCents,
        takeatOptionId: entry.option.takeatOptionId,
        externalCode: entry.option.externalCode,
      });
    }

    if (enforceStoreRules) {
      for (const link of product.complementLinks) {
        const g = link.group;
        if (!g.isActive) continue;
        const selectedCount = groupCounts.get(g.id) ?? 0;
        if (selectedCount < g.minSelect) {
          throw new Error(
            `Selecione pelo menos ${g.minSelect} opção(ões) em "${g.name}" no item "${product.name}".`
          );
        }
        if (g.maxSelect > 0 && selectedCount > g.maxSelect) {
          throw new Error(
            `Selecione no máximo ${g.maxSelect} opção(ões) em "${g.name}" no item "${product.name}".`
          );
        }
      }
    }

    const unitPriceCents = basePriceCents + complementsUnitCents;
    const totalPriceCents = unitPriceCents * quantity;

    pricedItems.push({
      productId: product.id,
      name: product.name,
      takeatProductId: product.takeatProductId,
      externalCode: product.externalCode,
      quantity,
      basePriceCents,
      complementsUnitCents,
      unitPriceCents,
      totalPriceCents,
      notes: (item.notes ?? "").trim().slice(0, 255),
      complements: pricedComplements,
    });
  }

  const subtotalCents = pricedItems.reduce((acc, i) => acc + i.totalPriceCents, 0);

  let deliveryFeeCents = 0;
  if (fulfillment === "delivery") {
    if (customDeliveryFeeCents !== undefined) {
      deliveryFeeCents = Math.max(0, Math.round(customDeliveryFeeCents));
    } else if (deliveryZoneId) {
      const zone = await prisma.deliveryZone.findFirst({
        where: { id: deliveryZoneId, storeId, isActive: true },
      });
      if (!zone) {
        throw new Error("Bairro/zona de entrega não encontrado ou inativo.");
      }
      deliveryFeeCents = zone.feeCents;
    }
  }

  let discountCents = Math.max(0, Math.round(manualDiscountCents));
  let appliedCouponCode: string | null = null;
  let couponError: string | undefined;

  if (couponCode && couponCode.trim()) {
    const cleanCode = couponCode.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({
      where: { storeId_code: { storeId, code: cleanCode } },
    });

    const now = new Date();
    if (!coupon || !coupon.isActive) {
      couponError = "Cupom inválido ou inativo.";
    } else if (coupon.startsAt && coupon.startsAt > now) {
      couponError = "Este cupom ainda não está vigente.";
    } else if (coupon.expiresAt && coupon.expiresAt < now) {
      couponError = "Este cupom expirou.";
    } else if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
      couponError = "Limite de usos deste cupom atingido.";
    } else if (subtotalCents < coupon.minOrderCents) {
      couponError = `Pedido mínimo de R$ ${(coupon.minOrderCents / 100)
        .toFixed(2)
        .replace(".", ",")} para este cupom.`;
    } else {
      appliedCouponCode = coupon.code;
      if (coupon.type === "PERCENT") {
        discountCents += Math.round((subtotalCents * coupon.value) / 100);
      } else if (coupon.type === "FIXED") {
        discountCents += coupon.value;
      } else if (coupon.type === "FREE_DELIVERY") {
        discountCents += deliveryFeeCents;
      }
    }
  }

  // Never let discount exceed subtotal + delivery + additional
  const grossCents = subtotalCents + deliveryFeeCents + additionalFeeCents;
  discountCents = Math.min(discountCents, grossCents);
  const totalCents = grossCents - discountCents;

  return {
    items: pricedItems,
    subtotalCents,
    deliveryFeeCents,
    additionalFeeCents,
    discountCents,
    totalCents,
    appliedCouponCode,
    couponError,
  };
}
