"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Send,
  CheckCircle2,
  Bike,
  Package,
  ShoppingCart,
} from "lucide-react";
import { formatBRL } from "@/lib/format";

interface PdvProduct {
  id: string;
  categoryId: string;
  name: string;
  priceCents: number;
  promoPriceCents: number | null;
  isAvailable: boolean;
  takeatProductId: number | null;
  externalCode: string | null;
  category: { name: string };
}

interface PdvZone {
  id: string;
  neighborhood: string;
  feeCents: number;
}

interface PdvPaymentMethod {
  id: string;
  name: string;
  type: string;
  acceptsChange: boolean;
}

interface PdvTicketItem {
  product: PdvProduct;
  quantity: number;
  notes: string;
}

export function PdvPanel({
  slug,
  products,
  zones,
  paymentMethods,
  onOrderCreated,
}: {
  slug: string;
  products: PdvProduct[];
  zones: PdvZone[];
  paymentMethods: PdvPaymentMethod[];
  onOrderCreated: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [ticket, setTicket] = useState<PdvTicketItem[]>([]);
  const [channel, setChannel] = useState<"PDV" | "WHATSAPP">("PDV");
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("delivery");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? "");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState(
    paymentMethods[0]?.id ?? ""
  );
  const [changeFor, setChangeFor] = useState("");
  const [manualDiscount, setManualDiscount] = useState("");
  const [notes, setNotes] = useState("");
  const [sendToTakeat, setSendToTakeat] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const categories = useMemo(() => {
    const names = Array.from(new Set(products.map((p) => p.category.name)));
    return ["ALL", ...names];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== "ALL" && p.category.name !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.externalCode || "").toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedCategory]);

  function addProduct(product: PdvProduct) {
    setTicket((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1, notes: "" }];
    });
  }

  function updateQty(productId: string, delta: number) {
    setTicket((prev) =>
      prev
        .map((i) =>
          i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  }

  const subtotalCents = useMemo(
    () =>
      ticket.reduce(
        (sum, i) =>
          sum + (i.product.promoPriceCents ?? i.product.priceCents) * i.quantity,
        0
      ),
    [ticket]
  );

  const selectedZone = zones.find((z) => z.id === zoneId) ?? null;
  const deliveryFeeCents =
    fulfillment === "delivery" ? selectedZone?.feeCents ?? 0 : 0;
  const discountCents = manualDiscount.trim()
    ? Math.max(0, Math.round(parseFloat(manualDiscount.replace(",", ".")) * 100) || 0)
    : 0;
  const totalCents = Math.max(
    0,
    subtotalCents + deliveryFeeCents - discountCents
  );

  const selectedPayment = paymentMethods.find((p) => p.id === paymentMethodId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (ticket.length === 0) {
      setFeedback({ type: "err", text: "Adicione pelo menos 1 produto." });
      return;
    }
    if (!customerName.trim() || customerPhone.replace(/\D/g, "").length < 8) {
      setFeedback({ type: "err", text: "Informe nome e telefone do cliente." });
      return;
    }
    if (fulfillment === "delivery" && (!street.trim() || !number.trim())) {
      setFeedback({ type: "err", text: "Informe rua e número para entrega." });
      return;
    }

    const changeForCents =
      selectedPayment?.acceptsChange && changeFor.trim()
        ? Math.round(parseFloat(changeFor.replace(",", ".")) * 100)
        : null;

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          storeSlug: slug,
          channel,
          fulfillment,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          deliveryZoneId: fulfillment === "delivery" ? zoneId : null,
          address:
            fulfillment === "delivery"
              ? {
                  street: street.trim(),
                  number: number.trim(),
                  neighborhood: selectedZone?.neighborhood || "Centro",
                }
              : null,
          paymentMethodId,
          changeForCents:
            changeForCents && !Number.isNaN(changeForCents)
              ? changeForCents
              : null,
          manualDiscountCents: discountCents,
          notes: notes.trim(),
          sendToTakeat,
          items: ticket.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
            notes: i.notes,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Erro ao lançar pedido.",
        });
        setSubmitting(false);
        return;
      }

      setTicket([]);
      setCustomerName("");
      setCustomerPhone("");
      setStreet("");
      setNumber("");
      setManualDiscount("");
      setChangeFor("");
      setNotes("");
      setFeedback({
        type: "ok",
        text: `Pedido ${data.order.code} lançado! Status Takeat: ${data.order.takeatSyncStatus}`,
      });
      onOrderCreated();
    } catch {
      setFeedback({ type: "err", text: "Falha de rede ao lançar pedido." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-12 gap-5 items-start">
      {/* Left: Fast Catalog Grid */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome ou código PDV..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm focus:bg-white focus:outline-none focus:border-teal-600"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border ${
                  selectedCategory === cat
                    ? "bg-teal-600 text-white border-teal-600"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {cat === "ALL" ? "Todos" : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[65vh] overflow-y-auto pr-1">
          {filteredProducts.map((p) => {
            const effectivePrice = p.promoPriceCents ?? p.priceCents;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => addProduct(p)}
                className="text-left p-3 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 transition flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono text-slate-400">
                      {p.externalCode || `TK#${p.takeatProductId ?? "—"}`}
                    </span>
                    {!p.isAvailable && (
                      <span className="text-[10px] font-bold text-red-600 bg-red-50 px-1.5 rounded">
                        Pausado
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-sm text-slate-900 mt-0.5 line-clamp-2">
                    {p.name}
                  </p>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-sm text-teal-700">
                    {formatBRL(effectivePrice)}
                  </span>
                  <span className="w-6 h-6 rounded-lg bg-teal-600 text-white flex items-center justify-center">
                    <Plus className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: PDV Ticket & Dispatch */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-teal-600" />
            <h2 className="font-extrabold text-slate-900">Novo pedido PDV</h2>
          </div>
          {ticket.length > 0 && (
            <button
              type="button"
              onClick={() => setTicket([])}
              className="text-xs text-slate-400 hover:text-red-600 inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 ${
              feedback.type === "ok"
                ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
                : "bg-red-50 border border-red-200 text-red-700"
            }`}
          >
            {feedback.type === "ok" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Channel + Fulfillment */}
        <div className="grid grid-cols-2 gap-2">
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setChannel("PDV")}
              className={`py-1.5 rounded-lg text-xs font-bold ${
                channel === "PDV"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500"
              }`}
            >
              PDV
            </button>
            <button
              type="button"
              onClick={() => setChannel("WHATSAPP")}
              className={`py-1.5 rounded-lg text-xs font-bold ${
                channel === "WHATSAPP"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500"
              }`}
            >
              WhatsApp
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setFulfillment("delivery")}
              className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                fulfillment === "delivery"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500"
              }`}
            >
              <Bike className="w-3.5 h-3.5" />
              Entrega
            </button>
            <button
              type="button"
              onClick={() => setFulfillment("pickup")}
              className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                fulfillment === "pickup"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500"
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              Retirada
            </button>
          </div>
        </div>

        {/* Ticket Items */}
        <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl px-3">
          {ticket.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">
              Clique nos produtos à esquerda para adicionar ao pedido.
            </p>
          ) : (
            ticket.map((item) => {
              const unit = item.product.promoPriceCents ?? item.product.priceCents;
              return (
                <div
                  key={item.product.id}
                  className="py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {item.product.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatBRL(unit * item.quantity)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, -1)}
                      className="w-6 h-6 rounded border border-slate-200 flex items-center justify-center hover:bg-slate-100"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-bold w-5 text-center">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, 1)}
                      className="w-6 h-6 rounded border border-slate-200 flex items-center justify-center hover:bg-slate-100"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Customer & Address */}
        <div className="grid grid-cols-2 gap-2">
          <input
            required
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Nome do cliente"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-teal-600"
          />
          <input
            required
            type="tel"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="WhatsApp com DDD"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-teal-600"
          />
        </div>

        {fulfillment === "delivery" && (
          <div className="space-y-2">
            <select
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:outline-none focus:border-teal-600"
            >
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.neighborhood} ({formatBRL(z.feeCents)})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Rua / Av."
                className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-teal-600"
              />
              <input
                required
                type="text"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                placeholder="Nº"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>
        )}

        {/* Payment & Discount */}
        <div className="grid grid-cols-2 gap-2">
          <select
            value={paymentMethodId}
            onChange={(e) => setPaymentMethodId(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:outline-none focus:border-teal-600"
          >
            {paymentMethods.map((pm) => (
              <option key={pm.id} value={pm.id}>
                {pm.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={manualDiscount}
            onChange={(e) => setManualDiscount(e.target.value)}
            placeholder="Desconto R$ (opcional)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-teal-600"
          />
        </div>

        {selectedPayment?.acceptsChange && (
          <input
            type="text"
            value={changeFor}
            onChange={(e) => setChangeFor(e.target.value)}
            placeholder="Troco para R$ (ex: 100,00)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-teal-600"
          />
        )}

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Observações do pedido..."
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-teal-600"
        />

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={sendToTakeat}
            onChange={(e) => setSendToTakeat(e.target.checked)}
            className="rounded accent-teal-600"
          />
          Enviar automaticamente para a Takeat (`POST /v1/orders/integration`)
        </label>

        {/* Totals */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatBRL(subtotalCents)}</span>
          </div>
          {deliveryFeeCents > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Entrega</span>
              <span>{formatBRL(deliveryFeeCents)}</span>
            </div>
          )}
          {discountCents > 0 && (
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>Desconto</span>
              <span>- {formatBRL(discountCents)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1 border-t border-slate-200">
            <span>Total</span>
            <span>{formatBRL(totalCents)}</span>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || ticket.length === 0}
          className="w-full rounded-xl bg-teal-600 py-3 text-sm font-bold text-white hover:bg-teal-700 disabled:bg-slate-300 flex items-center justify-center gap-2 transition"
        >
          <Send className="w-4 h-4" />
          {submitting
            ? "Lançando..."
            : `Lançar Pedido · ${formatBRL(totalCents)}`}
        </button>
      </form>
    </div>
  );
}
