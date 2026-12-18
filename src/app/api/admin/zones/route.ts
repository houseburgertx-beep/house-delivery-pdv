import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug") || "house190hamburgueria";
  const store = await prisma.store.findUnique({ where: { slug } });
  if (!store) {
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  const zones = await prisma.deliveryZone.findMany({
    where: { storeId: store.id },
    orderBy: { neighborhood: "asc" },
  });

  return NextResponse.json({ zones });
}

const createZoneSchema = z.object({
  storeSlug: z.string().default("house190hamburgueria"),
  neighborhood: z.string().min(2),
  feeCents: z.number().int().min(0),
  etaMin: z.number().int().min(5).default(30),
  etaMax: z.number().int().min(5).default(50),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = createZoneSchema.safeParse(body);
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
    return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
  }

  const neighborhood = parsed.data.neighborhood.trim();
  const existing = await prisma.deliveryZone.findUnique({
    where: { storeId_neighborhood: { storeId: store.id, neighborhood } },
  });
  if (existing) {
    return NextResponse.json(
      { error: `O bairro "${neighborhood}" já está cadastrado (duplicidade bloqueada).` },
      { status: 409 }
    );
  }

  const zone = await prisma.deliveryZone.create({
    data: {
      storeId: store.id,
      neighborhood,
      city: store.city,
      state: store.state,
      feeCents: parsed.data.feeCents,
      etaMin: parsed.data.etaMin,
      etaMax: parsed.data.etaMax,
    },
  });

  return NextResponse.json(zone, { status: 201 });
}

export async function PATCH(req: Request) {
  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
  }

  const updated = await prisma.deliveryZone.update({
    where: { id },
    data: {
      ...(typeof body.feeCents === "number" ? { feeCents: body.feeCents } : {}),
      ...(typeof body.etaMin === "number" ? { etaMin: body.etaMin } : {}),
      ...(typeof body.etaMax === "number" ? { etaMax: body.etaMax } : {}),
      ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
  }
  await prisma.deliveryZone.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
