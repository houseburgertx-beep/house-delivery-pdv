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

  const categories = await prisma.category.findMany({
    where: { storeId: store.id },
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { products: true } },
    },
  });

  return NextResponse.json({ categories });
}

const createCategorySchema = z.object({
  storeSlug: z.string().default("house190hamburgueria"),
  name: z.string().min(2),
  description: z.string().default(""),
  imageUrl: z.string().default(""),
  isActive: z.boolean().default(true),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = createCategorySchema.safeParse(body);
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

  const count = await prisma.category.count({ where: { storeId: store.id } });
  const category = await prisma.category.create({
    data: {
      storeId: store.id,
      name: parsed.data.name.trim(),
      description: parsed.data.description.trim(),
      imageUrl: parsed.data.imageUrl.trim(),
      isActive: parsed.data.isActive,
      sortOrder: count,
    },
  });

  return NextResponse.json(category, { status: 201 });
}

export async function PATCH(req: Request) {
  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
  }

  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...(typeof body.name === "string" ? { name: body.name.trim() } : {}),
      ...(typeof body.description === "string"
        ? { description: body.description.trim() }
        : {}),
      ...(typeof body.imageUrl === "string"
        ? { imageUrl: body.imageUrl.trim() }
        : {}),
      ...(typeof body.isActive === "boolean"
        ? { isActive: body.isActive }
        : {}),
      ...(typeof body.sortOrder === "number"
        ? { sortOrder: body.sortOrder }
        : {}),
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
  await prisma.category.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
