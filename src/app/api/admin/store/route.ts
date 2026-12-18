import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isTakeatMockMode } from "@/lib/takeat";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug") || "house190hamburgueria";
  const store = await prisma.store.findUnique({
    where: { slug },
    include: {
      paymentMethods: true,
    },
  });
  if (!store) {
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  return NextResponse.json({
    store,
    takeatEnv: {
      mockMode: isTakeatMockMode(),
      hasApiKey: Boolean(process.env.TAKEAT_API_KEY),
      baseUrl: process.env.TAKEAT_API_BASE_URL || "https://public-api.takeat.app",
      hasWebhookSecret: Boolean(process.env.TAKEAT_WEBHOOK_SECRET),
    },
  });
}

const updateStoreSchema = z.object({
  slug: z.string().default("house190hamburgueria"),
  isOpen: z.boolean().optional(),
  deliveryEnabled: z.boolean().optional(),
  pickupEnabled: z.boolean().optional(),
  minOrderDelivery: z.number().int().min(0).optional(),
  minOrderPickup: z.number().int().min(0).optional(),
  prepTimeMin: z.number().int().min(5).optional(),
  prepTimeMax: z.number().int().min(5).optional(),
  whatsapp: z.string().optional(),
  takeatRestaurantId: z.string().nullable().optional(),
  takeatChannelTag: z.string().min(1).max(40).optional(),
  takeatPdvChannelTag: z.string().min(1).max(40).optional(),
  autoSendToTakeat: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const body = await req.json();
  const parsed = updateStoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { slug, ...updates } = parsed.data;
  const store = await prisma.store.update({
    where: { slug },
    data: updates,
  });

  return NextResponse.json({ store });
}
