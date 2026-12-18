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

  const coupons = await prisma.coupon.findMany({
    where: { storeId: store.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ coupons });
}

const createCouponSchema = z.object({
  storeSlug: z.string().default("house190hamburgueria"),
  code: z.string().min(2).max(32),
  type: z.enum(["PERCENT", "FIXED", "FREE_DELIVERY"]),
  value: z.number().int().min(0),
  minOrderCents: z.number().int().min(0).default(0),
  maxUses: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = createCouponSchema.safeParse(body);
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

  const cleanCode = parsed.data.code.trim().toUpperCase();
  const existing = await prisma.coupon.findUnique({
    where: { storeId_code: { storeId: store.id, code: cleanCode } },
  });
  if (existing) {
    return NextResponse.json(
      { error: "Já existe um cupom com este código." },
      { status: 409 }
    );
  }

  const coupon = await prisma.coupon.create({
    data: {
      storeId: store.id,
      code: cleanCode,
      type: parsed.data.type,
      value: parsed.data.value,
      minOrderCents: parsed.data.minOrderCents,
      maxUses: parsed.data.maxUses ?? null,
      isActive: parsed.data.isActive,
    },
  });

  return NextResponse.json(coupon, { status: 201 });
}

export async function PATCH(req: Request) {
  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
  }

  const updated = await prisma.coupon.update({
    where: { id },
    data: {
      ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      ...(typeof body.value === "number" ? { value: body.value } : {}),
      ...(typeof body.minOrderCents === "number"
        ? { minOrderCents: body.minOrderCents }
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
  await prisma.coupon.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
