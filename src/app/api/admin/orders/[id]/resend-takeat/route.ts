import { NextResponse } from "next/server";
import { sendOrderToTakeat } from "@/lib/takeat";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const result = await sendOrderToTakeat(id);
    return NextResponse.json(result, { status: result.ok ? 200 : 422 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao reenviar para Takeat." },
      { status: 500 }
    );
  }
}
