"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ChefHat,
  PackageCheck,
  Bike,
  XCircle,
  MessageCircle,
  RefreshCw,
  Send,
} from "lucide-react";
import {
  formatBRL,
  ORDER_STATUS_LABELS,
  TAKEAT_SYNC_LABELS,
} from "@/lib/format";

interface OrderDetail {
  id: string;
  code: string;
  status: string;
  fulfillment: string;
  customerName: string;
  customerPhone: string;
  addressJson: string | null;
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  totalCents: number;
  couponCode: string | null;
  notes: string;
  paymentMethodName: string;
  changeForCents: number | null;
  takeatSyncStatus: string;
  takeatOrderId: string | null;
  createdAt: string;
  store: {
    slug: string;
    name: string;
    whatsapp: string;
    primaryColor: string;
    prepTimeMin: number;
    prepTimeMax: number;
  };
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    unitPriceCents: number;
    totalPriceCents: number;
    notes: string;
    complementsJson: string;
  }>;
  statusEvents: Array<{
    id: string;
    toStatus: string;
    source: string;
    note: string;
    createdAt: string;
  }>;
}

const STEPS = [
  { key: "NEW", label: "Pedido recebido", icon: Clock },
  { key: "PREPARING", label: "Em preparo", icon: ChefHat },
  { key: "READY", label: "Pronto", icon: PackageCheck },
  { key: "OUT_FOR_DELIVERY", label: "Saiu para entrega", icon: Bike },
  { key: "DELIVERED", label: "Entregue", icon: CheckCircle2 },
];

export default function OrderTrackingPage() {
  const params = useParams<{ code: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadOrder() {
    try {
      const res = await fetch(`/api/orders/${params.code}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Pedido não encontrado.");
        setLoading(false);
        return;
      }
      const data = await res.json();
      setOrder(data);
      setError("");
    } catch {
      setError("Erro ao carregar pedido.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrder();
    const timer = setInterval(loadOrder, 8000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.code]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-600">
          <RefreshCw className="w-5 h-5 animate-spin text-red-600" />
          <span>Carregando pedido...</span>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <XCircle className="w-12 h-12 text-red-500 mb-3" />
        <h1 className="text-xl font-bold text-slate-900">
          {error || "Pedido não encontrado"}
        </h1>
        <Link
          href="/house190hamburgueria"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao cardápio
        </Link>
      </div>
    );
  }

  const currentStepIndex = STEPS.findIndex((s) => s.key === order.status);
  const address = order.addressJson
    ? (() => {
        try {
          return JSON.parse(order.addressJson);
        } catch {
          return null;
        }
      })()
    : null;

  const whatsappText = encodeURIComponent(
    `Olá! Gostaria de falar sobre meu pedido ${order.code} (${order.customerName}).`
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link
            href={`/${order.store.slug}`}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar à loja
          </Link>
          <span className="font-bold text-slate-900">{order.store.name}</span>
          <button
            onClick={loadOrder}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-5">
        {/* Status Banner */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pedido {order.code}
              </p>
              <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
                {ORDER_STATUS_LABELS[order.status] || order.status}
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Previsão: {order.store.prepTimeMin}–{order.store.prepTimeMax} min
                {" · "}
                {order.fulfillment === "delivery" ? "Entrega" : "Retirada"}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-700">
                <Send className="w-3.5 h-3.5" />
                Takeat: {TAKEAT_SYNC_LABELS[order.takeatSyncStatus] || order.takeatSyncStatus}
              </span>
              {order.takeatOrderId && (
                <span className="text-[11px] text-slate-400">
                  Ref. Takeat: {order.takeatOrderId}
                </span>
              )}
            </div>
          </div>

          {order.status === "CANCELED" ? (
            <div className="mt-5 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 flex items-center gap-2">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>Este pedido foi cancelado.</span>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-5 gap-2">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                const active = idx <= currentStepIndex;
                return (
                  <div key={step.key} className="flex flex-col items-center text-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition ${
                        active
                          ? "bg-red-600 border-red-600 text-white"
                          : "bg-slate-50 border-slate-200 text-slate-400"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span
                      className={`mt-2 text-[11px] leading-tight font-medium ${
                        active ? "text-slate-900" : "text-slate-400"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Items */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="font-bold text-slate-900 mb-4">Itens do pedido</h2>
          <div className="divide-y divide-slate-100">
            {order.items.map((item) => {
              const comps: Array<{ name: string; quantity: number }> = (() => {
                try {
                  return JSON.parse(item.complementsJson);
                } catch {
                  return [];
                }
              })();
              return (
                <div key={item.id} className="py-3 flex justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {item.quantity}x {item.name}
                    </p>
                    {comps.length > 0 && (
                      <p className="text-xs text-slate-500 mt-0.5">
                        {comps
                          .map((c) =>
                            c.quantity > 1 ? `${c.quantity}x ${c.name}` : c.name
                          )
                          .join(" · ")}
                      </p>
                    )}
                    {item.notes && (
                      <p className="text-xs text-amber-700 mt-0.5">
                        Obs: {item.notes}
                      </p>
                    )}
                  </div>
                  <span className="font-semibold text-slate-900 whitespace-nowrap">
                    {formatBRL(item.totalPriceCents)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatBRL(order.subtotalCents)}</span>
            </div>
            {order.deliveryFeeCents > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Taxa de entrega</span>
                <span>{formatBRL(order.deliveryFeeCents)}</span>
              </div>
            )}
            {order.discountCents > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Desconto {order.couponCode ? `(${order.couponCode})` : ""}</span>
                <span>- {formatBRL(order.discountCents)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2">
              <span>Total</span>
              <span>{formatBRL(order.totalCents)}</span>
            </div>
          </div>
        </section>

        {/* Delivery & Payment */}
        <section className="grid sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              {order.fulfillment === "delivery" ? "Endereço de entrega" : "Retirada na loja"}
            </h3>
            {address ? (
              <p className="text-sm text-slate-700">
                {address.street}, {address.number}
                {address.complement ? ` — ${address.complement}` : ""}
                <br />
                {address.neighborhood}
                {address.city ? ` · ${address.city}/${address.state}` : ""}
                {address.reference ? (
                  <>
                    <br />
                    <span className="text-slate-500">Ref: {address.reference}</span>
                  </>
                ) : null}
              </p>
            ) : (
              <p className="text-sm text-slate-700">
                Retirada no balcão — {order.store.name}
              </p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Pagamento na entrega
            </h3>
            <p className="text-sm font-semibold text-slate-900">
              {order.paymentMethodName}
            </p>
            {order.changeForCents ? (
              <p className="text-xs text-slate-600 mt-1">
                Troco para {formatBRL(order.changeForCents)} (levar{" "}
                {formatBRL(order.changeForCents - order.totalCents)})
              </p>
            ) : null}
            {order.notes && (
              <p className="text-xs text-slate-500 mt-2">Obs: {order.notes}</p>
            )}
          </div>
        </section>

        {order.store.whatsapp && (
          <a
            href={`https://wa.me/${order.store.whatsapp}?text=${whatsappText}`}
            target="_blank"
            rel="noreferrer"
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white hover:bg-emerald-700 shadow-sm"
          >
            <MessageCircle className="w-5 h-5" />
            Falar com a loja no WhatsApp
          </a>
        )}
      </main>
    </div>
  );
}
