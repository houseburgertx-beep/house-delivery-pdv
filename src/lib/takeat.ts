import { prisma } from "./prisma";
import { centsToFloat, normalizePhone } from "./format";
import type { Order, OrderItem, PaymentMethod, Store } from "@prisma/client";

const TAKEAT_BASE_URL =
  process.env.TAKEAT_API_BASE_URL || "https://public-api.takeat.app";

export function isTakeatMockMode(): boolean {
  if (process.env.TAKEAT_MOCK_MODE === "false" && process.env.TAKEAT_API_KEY) {
    return false;
  }
  return !process.env.TAKEAT_API_KEY || process.env.TAKEAT_MOCK_MODE === "true";
}

export async function getTakeatAccessToken(): Promise<string> {
  const apiKey = process.env.TAKEAT_API_KEY;
  if (!apiKey) {
    throw new Error("TAKEAT_API_KEY não configurada no ambiente.");
  }

  const cached = await prisma.takeatTokenCache.findUnique({
    where: { id: "default" },
  });

  // Return cached token if valid for at least 60 more seconds
  if (cached && cached.expiresAt.getTime() > Date.now() + 60_000) {
    return cached.accessToken;
  }

  // Try refresh token first if available
  if (cached?.refreshToken) {
    try {
      const refreshRes = await fetch(`${TAKEAT_BASE_URL}/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grant_type: "refresh_token",
          refresh_token: cached.refreshToken,
        }),
      });
      if (refreshRes.ok) {
        const data = (await refreshRes.json()) as {
          access_token: string;
          refresh_token?: string;
          expires_in?: number;
        };
        const expiresAt = new Date(
          Date.now() + (data.expires_in ?? 900) * 1000
        );
        await prisma.takeatTokenCache.upsert({
          where: { id: "default" },
          create: {
            id: "default",
            accessToken: data.access_token,
            refreshToken: data.refresh_token ?? null,
            expiresAt,
          },
          update: {
            accessToken: data.access_token,
            refreshToken: data.refresh_token ?? null,
            expiresAt,
          },
        });
        return data.access_token;
      }
    } catch {
      // Fall through to fresh API key exchange
    }
  }

  // Exchange API key for access + refresh token
  const res = await fetch(`${TAKEAT_BASE_URL}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "api_key",
      api_key: apiKey,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Falha na autenticação Takeat (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };
  const expiresAt = new Date(Date.now() + (data.expires_in ?? 900) * 1000);

  await prisma.takeatTokenCache.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt,
    },
    update: {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt,
    },
  });

  return data.access_token;
}

export interface TakeatIntegrationPayload {
  order_id: string;
  channel_tag: string;
  fulfillment: "delivery" | "pickup";
  customer: {
    phone: string;
    name: string;
  };
  delivery_address?: {
    street: string;
    number: string;
    complement?: string;
    neighborhood: string;
    city?: string;
    state?: string;
    zip_code?: string;
    reference?: string;
  };
  notes?: string;
  items: Array<{
    product_id?: number;
    external_code?: string;
    quantity: number;
    unit_price: number;
    notes?: string;
  }>;
  totals: {
    delivery_fee?: number;
    additional_fee?: number;
    discounts?: number;
    order_amount: number;
  };
  payments: Array<{
    payment_method_id: number;
    total: number;
    prepaid: boolean;
    change_for?: number;
  }>;
}

type OrderWithRelations = Order & {
  store: Store;
  items: OrderItem[];
  paymentMethod: PaymentMethod | null;
};

/**
 * Builds a cent-exact payload for POST /v1/orders/integration
 * Guarantees: sum(items) + delivery_fee + additional_fee - discounts === order_amount
 * and sum(payments) === order_amount (avoiding 422 totals_mismatch / payments_total_mismatch).
 */
export function buildTakeatIntegrationPayload(
  order: OrderWithRelations
): TakeatIntegrationPayload {
  const itemsPayload = order.items.map((item) => {
    const complements: Array<{ name: string; quantity: number }> = (() => {
      try {
        return JSON.parse(item.complementsJson);
      } catch {
        return [];
      }
    })();

    const compSummary = complements
      .map((c) => (c.quantity > 1 ? `${c.quantity}x ${c.name}` : c.name))
      .join(", ");

    const combinedNotes = [compSummary, item.notes]
      .filter(Boolean)
      .join(" | ")
      .slice(0, 255);

    const base: {
      product_id?: number;
      external_code?: string;
      quantity: number;
      unit_price: number;
      notes?: string;
    } = {
      quantity: item.quantity,
      unit_price: centsToFloat(item.unitPriceCents),
    };

    if (item.takeatProductId) {
      base.product_id = item.takeatProductId;
    } else if (item.externalCode) {
      base.external_code = item.externalCode;
    }

    if (combinedNotes) {
      base.notes = combinedNotes;
    }

    return base;
  });

  // Verify cent-exact math before building
  const itemsSumCents = order.items.reduce(
    (sum, i) => sum + i.unitPriceCents * i.quantity,
    0
  );
  const expectedTotalCents =
    itemsSumCents +
    order.deliveryFeeCents +
    order.additionalFeeCents -
    order.discountCents;

  if (expectedTotalCents !== order.totalCents) {
    throw new Error(
      `Divergência de centavos detectada: esperado ${expectedTotalCents}, registrado ${order.totalCents}.`
    );
  }

  let parsedAddress:
    | {
        street?: string;
        number?: string;
        complement?: string;
        neighborhood?: string;
        city?: string;
        state?: string;
        zipCode?: string;
        reference?: string;
      }
    | undefined;

  if (order.fulfillment === "delivery" && order.addressJson) {
    try {
      parsedAddress = JSON.parse(order.addressJson);
    } catch {
      parsedAddress = undefined;
    }
  }

  const paymentMethodId = order.paymentMethod?.takeatPaymentMethodId ?? 162;

  const paymentEntry: {
    payment_method_id: number;
    total: number;
    prepaid: boolean;
    change_for?: number;
  } = {
    payment_method_id: paymentMethodId,
    total: centsToFloat(order.totalCents),
    prepaid: order.prepaid,
  };

  if (
    order.paymentType === "CASH" &&
    order.changeForCents &&
    order.changeForCents > order.totalCents
  ) {
    paymentEntry.change_for = centsToFloat(order.changeForCents);
  }

  const payload: TakeatIntegrationPayload = {
    order_id: order.code,
    channel_tag: order.channelTag,
    fulfillment: order.fulfillment === "pickup" ? "pickup" : "delivery",
    customer: {
      phone: normalizePhone(order.customerPhone),
      name: order.customerName,
    },
    items: itemsPayload,
    totals: {
      ...(order.deliveryFeeCents > 0
        ? { delivery_fee: centsToFloat(order.deliveryFeeCents) }
        : {}),
      ...(order.additionalFeeCents > 0
        ? { additional_fee: centsToFloat(order.additionalFeeCents) }
        : {}),
      ...(order.discountCents > 0
        ? { discounts: centsToFloat(order.discountCents) }
        : {}),
      order_amount: centsToFloat(order.totalCents),
    },
    payments: [paymentEntry],
  };

  if (order.fulfillment === "delivery" && parsedAddress?.street) {
    payload.delivery_address = {
      street: parsedAddress.street,
      number: parsedAddress.number || "S/N",
      ...(parsedAddress.complement
        ? { complement: parsedAddress.complement }
        : {}),
      neighborhood: parsedAddress.neighborhood || "",
      ...(parsedAddress.city ? { city: parsedAddress.city } : {}),
      ...(parsedAddress.state ? { state: parsedAddress.state } : {}),
      ...(parsedAddress.zipCode ? { zip_code: parsedAddress.zipCode } : {}),
      ...(parsedAddress.reference
        ? { reference: parsedAddress.reference }
        : {}),
    };
  }

  if (order.notes) {
    payload.notes = order.notes;
  }

  return payload;
}

export async function sendOrderToTakeat(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      store: true,
      items: true,
      paymentMethod: true,
    },
  });

  if (!order) {
    throw new Error("Pedido não encontrado.");
  }

  const payload = buildTakeatIntegrationPayload(order);
  const payloadJson = JSON.stringify(payload, null, 2);

  // Check if any item lacks Takeat mapping
  const unmapped = payload.items.filter(
    (i) => !i.product_id && !i.external_code
  );
  if (unmapped.length > 0 && !isTakeatMockMode()) {
    const errorMsg =
      "Existem itens sem product_id ou external_code vinculados à Takeat.";
    await prisma.order.update({
      where: { id: order.id },
      data: {
        takeatSyncStatus: "ERROR",
        takeatPayloadJson: payloadJson,
        takeatError: errorMsg,
      },
    });
    return { ok: false, mock: false, error: errorMsg, payload };
  }

  if (isTakeatMockMode()) {
    const mockResponse = {
      mock: true,
      takeat_order_id: `TK-MOCK-${Date.now().toString().slice(-6)}`,
      status: "received",
      channel_tag: payload.channel_tag,
      order_amount: payload.totals.order_amount,
      message:
        "Modo simulado ativo. Configure TAKEAT_API_KEY e TAKEAT_MOCK_MODE=false no .env para envio real.",
    };

    await prisma.order.update({
      where: { id: order.id },
      data: {
        takeatSyncStatus: "MOCK_SYNCED",
        takeatOrderId: mockResponse.takeat_order_id,
        takeatPayloadJson: payloadJson,
        takeatResponseJson: JSON.stringify(mockResponse, null, 2),
        takeatError: null,
        takeatSyncedAt: new Date(),
      },
    });

    return { ok: true, mock: true, response: mockResponse, payload };
  }

  const restaurantId =
    order.store.takeatRestaurantId || process.env.TAKEAT_RESTAURANT_ID;
  if (!restaurantId) {
    const errorMsg =
      "TAKEAT_RESTAURANT_ID não configurado na loja ou no .env.";
    await prisma.order.update({
      where: { id: order.id },
      data: {
        takeatSyncStatus: "ERROR",
        takeatPayloadJson: payloadJson,
        takeatError: errorMsg,
      },
    });
    return { ok: false, mock: false, error: errorMsg, payload };
  }

  try {
    const token = await getTakeatAccessToken();
    const url = `${TAKEAT_BASE_URL}/v1/orders/integration?restaurant_id=${encodeURIComponent(
      restaurantId
    )}`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Idempotency-Key": order.idempotencyKey,
      },
      body: JSON.stringify(payload),
    });

    const responseText = await res.text();
    let responseJson: Record<string, unknown> = {};
    try {
      responseJson = JSON.parse(responseText);
    } catch {
      responseJson = { raw: responseText };
    }

    if (!res.ok) {
      const errorMsg = `Takeat retornou HTTP ${res.status}: ${responseText}`;
      await prisma.order.update({
        where: { id: order.id },
        data: {
          takeatSyncStatus: "ERROR",
          takeatPayloadJson: payloadJson,
          takeatResponseJson: JSON.stringify(responseJson, null, 2),
          takeatError: errorMsg,
        },
      });
      return { ok: false, mock: false, error: errorMsg, payload, response: responseJson };
    }

    const remoteId =
      String(
        responseJson.id ??
          responseJson.order_id ??
          (responseJson.data as Record<string, unknown> | undefined)?.id ??
          order.code
      );

    await prisma.order.update({
      where: { id: order.id },
      data: {
        takeatSyncStatus: "SYNCED",
        takeatOrderId: remoteId,
        takeatPayloadJson: payloadJson,
        takeatResponseJson: JSON.stringify(responseJson, null, 2),
        takeatError: null,
        takeatSyncedAt: new Date(),
      },
    });

    return { ok: true, mock: false, response: responseJson, payload };
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : "Erro desconhecido ao chamar Takeat.";
    await prisma.order.update({
      where: { id: order.id },
      data: {
        takeatSyncStatus: "ERROR",
        takeatPayloadJson: payloadJson,
        takeatError: errorMsg,
      },
    });
    return { ok: false, mock: false, error: errorMsg, payload };
  }
}

export async function fetchTakeatCatalog(restaurantId: string) {
  const token = await getTakeatAccessToken();
  const [menuRes, deliveryPayRes, pickupPayRes] = await Promise.all([
    fetch(
      `${TAKEAT_BASE_URL}/v1/menu?restaurant_id=${encodeURIComponent(restaurantId)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    ),
    fetch(
      `${TAKEAT_BASE_URL}/v2/payment-methods?restaurant_id=${encodeURIComponent(
        restaurantId
      )}&channel=delivery`,
      { headers: { Authorization: `Bearer ${token}` } }
    ),
    fetch(
      `${TAKEAT_BASE_URL}/v2/payment-methods?restaurant_id=${encodeURIComponent(
        restaurantId
      )}&channel=pickup`,
      { headers: { Authorization: `Bearer ${token}` } }
    ),
  ]);

  if (!menuRes.ok) {
    throw new Error(`Erro ao buscar /v1/menu (${menuRes.status})`);
  }

  return {
    menu: await menuRes.json(),
    deliveryPaymentMethods: deliveryPayRes.ok ? await deliveryPayRes.json() : [],
    pickupPaymentMethods: pickupPayRes.ok ? await pickupPayRes.json() : [],
  };
}
