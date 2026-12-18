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

  const groups = await prisma.complementGroup.findMany({
    where: { storeId: store.id },
    orderBy: { sortOrder: "asc" },
    include: {
      options: { orderBy: { sortOrder: "asc" } },
      _count: { select: { products: true } },
    },
  });

  return NextResponse.json({ groups });
}

const createGroupSchema = z.object({
  storeSlug: z.string().default("house190hamburgueria"),
  name: z.string().min(2),
  description: z.string().default(""),
  minSelect: z.number().int().min(0).default(0),
  maxSelect: z.number().int().min(1).default(1),
  options: z
    .array(
      z.object({
        name: z.string().min(1),
        priceCents: z.number().int().min(0).default(0),
        maxQuantity: z.number().int().min(1).default(1),
        imageUrl: z.string().default(""),
      })
    )
    .default([]),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = createGroupSchema.safeParse(body);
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

  const group = await prisma.complementGroup.create({
    data: {
      storeId: store.id,
      name: parsed.data.name.trim(),
      description: parsed.data.description.trim(),
      minSelect: parsed.data.minSelect,
      maxSelect: parsed.data.maxSelect,
      options: {
        create: parsed.data.options.map((opt, idx) => ({
          name: opt.name.trim(),
          priceCents: opt.priceCents,
          maxQuantity: opt.maxQuantity,
          imageUrl: opt.imageUrl.trim(),
          sortOrder: idx,
        })),
      },
    },
    include: { options: true },
  });

  return NextResponse.json(group, { status: 201 });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
  }
  await prisma.complementGroup.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
