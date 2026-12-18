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

  const [categories, products] = await Promise.all([
    prisma.category.findMany({
      where: { storeId: store.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.product.findMany({
      where: { storeId: store.id },
      orderBy: [{ categoryId: "asc" }, { sortOrder: "asc" }],
      include: { category: { select: { name: true } } },
    }),
  ]);

  return NextResponse.json({ categories, products });
}

const createProductSchema = z.object({
  storeSlug: z.string().default("house190hamburgueria"),
  categoryId: z.string().min(1),
  name: z.string().min(2),
  description: z.string().default(""),
  imageUrl: z.string().default(""),
  priceCents: z.number().int().min(0),
  promoPriceCents: z.number().int().min(0).nullable().optional(),
  takeatProductId: z.number().int().positive().nullable().optional(),
  externalCode: z.string().nullable().optional(),
  isAvailable: z.boolean().default(true),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = createProductSchema.safeParse(body);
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

  const product = await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: parsed.data.categoryId,
      name: parsed.data.name,
      description: parsed.data.description,
      imageUrl: parsed.data.imageUrl,
      priceCents: parsed.data.priceCents,
      promoPriceCents: parsed.data.promoPriceCents ?? null,
      takeatProductId: parsed.data.takeatProductId ?? null,
      externalCode: parsed.data.externalCode || null,
      isAvailable: parsed.data.isAvailable,
    },
  });

  return NextResponse.json(product, { status: 201 });
}

const patchProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).optional(),
  priceCents: z.number().int().min(0).optional(),
  promoPriceCents: z.number().int().min(0).nullable().optional(),
  isAvailable: z.boolean().optional(),
  takeatProductId: z.number().int().positive().nullable().optional(),
  externalCode: z.string().nullable().optional(),
});

export async function PATCH(req: Request) {
  const body = await req.json();
  const parsed = patchProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id, ...data } = parsed.data;
  const updated = await prisma.product.update({
    where: { id },
    data,
  });

  return NextResponse.json(updated);
}
