import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchTakeatCatalog, isTakeatMockMode } from "@/lib/takeat";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const slug = String(body.slug || "house190hamburgueria");

    const store = await prisma.store.findUnique({ where: { slug } });
    if (!store) {
      return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    }

    if (isTakeatMockMode()) {
      return NextResponse.json({
        ok: true,
        mock: true,
        message:
          "Modo simulado ativo. Configure TAKEAT_API_KEY e TAKEAT_RESTAURANT_ID no .env (com TAKEAT_MOCK_MODE=false) para importar o cardápio e formas de pagamento reais da Takeat.",
      });
    }

    const restaurantId =
      store.takeatRestaurantId || process.env.TAKEAT_RESTAURANT_ID;
    if (!restaurantId) {
      return NextResponse.json(
        { error: "Informe o Restaurant ID da Takeat nas configurações da loja." },
        { status: 400 }
      );
    }

    const data = await fetchTakeatCatalog(restaurantId);
    return NextResponse.json({
      ok: true,
      mock: false,
      summary: {
        deliveryPaymentMethodsCount: Array.isArray(data.deliveryPaymentMethods)
          ? data.deliveryPaymentMethods.length
          : 0,
        pickupPaymentMethodsCount: Array.isArray(data.pickupPaymentMethods)
          ? data.pickupPaymentMethods.length
          : 0,
      },
      data,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao sincronizar catálogo da Takeat.",
      },
      { status: 500 }
    );
  }
}
