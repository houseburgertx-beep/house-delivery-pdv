"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  LayoutGrid,
  ShoppingCart,
  UtensilsCrossed,
  Tag,
  MapPin,
  Settings,
  ExternalLink,
  RefreshCw,
  Send,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  Code2,
  X,
  Plus,
  Trash2,
} from "lucide-react";
import {
  formatBRL,
  formatPhone,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  TAKEAT_SYNC_LABELS,
} from "@/lib/format";
import { PdvPanel } from "./PdvPanel";

type TabKey = "kanban" | "pdv" | "menu" | "coupons" | "zones" | "settings";

interface AdminOrder {
  id: string;
  code: string;
  channel: string;
  channelTag: string;
  fulfillment: string;
  status: string;
  cancelReason: string | null;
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
  takeatPayloadJson: string | null;
  takeatResponseJson: string | null;
  takeatError: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    unitPriceCents: number;
    totalPriceCents: number;
    notes: string;
    complementsJson: string;
  }>;
}

interface AdminProduct {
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

interface AdminCoupon {
  id: string;
  code: string;
  type: string;
  value: number;
  minOrderCents: number;
  usedCount: number;
  maxUses: number | null;
  isActive: boolean;
}

interface AdminZone {
  id: string;
  neighborhood: string;
  feeCents: number;
  etaMin: number;
  etaMax: number;
  isActive: boolean;
}

interface AdminStore {
  id: string;
  slug: string;
  name: string;
  isOpen: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  minOrderDelivery: number;
  minOrderPickup: number;
  takeatRestaurantId: string | null;
  takeatChannelTag: string;
  takeatPdvChannelTag: string;
  autoSendToTakeat: boolean;
  paymentMethods: Array<{
    id: string;
    name: string;
    type: string;
    acceptsChange: boolean;
    takeatPaymentMethodId: number | null;
  }>;
}

const NEXT_STATUS: Record<string, { next: string; label: string }> = {
  NEW: { next: "PREPARING", label: "Aceitar e Preparar" },
  PREPARING: { next: "READY", label: "Marcar Pronto" },
  READY: { next: "OUT_FOR_DELIVERY", label: "Despachar" },
  OUT_FOR_DELIVERY: { next: "DELIVERED", label: "Confirmar Entrega" },
};

export function AdminDashboard({ slug }: { slug: string }) {
  const [activeTab, setActiveTab] = useState<TabKey>("kanban");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    activeOrders: 0,
    totalSalesCents: 0,
    avgTicketCents: 0,
    takeatSyncedCount: 0,
    takeatErrorCount: 0,
  });
  const [store, setStore] = useState<AdminStore | null>(null);
  const [takeatEnv, setTakeatEnv] = useState({
    mockMode: true,
    hasApiKey: false,
    baseUrl: "https://public-api.takeat.app",
    hasWebhookSecret: false,
  });
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [zones, setZones] = useState<AdminZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspectOrder, setInspectOrder] = useState<AdminOrder | null>(null);
  const [toast, setToast] = useState("");

  // New coupon form
  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponType, setNewCouponType] = useState("PERCENT");
  const [newCouponValue, setNewCouponValue] = useState("10");
  const [newCouponMin, setNewCouponMin] = useState("30");

  // New zone form
  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneFee, setNewZoneFee] = useState("8");

  // Settings form
  const [restaurantIdInput, setRestaurantIdInput] = useState("");
  const [channelTagInput, setChannelTagInput] = useState("site-proprio");
  const [pdvTagInput, setPdvTagInput] = useState("pdv-proprio");
  const [syncMessage, setSyncMessage] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  async function loadAll() {
    try {
      const [ordersRes, storeRes, productsRes, couponsRes, zonesRes] =
        await Promise.all([
          fetch(
            `/api/admin/orders?slug=${slug}&channel=${channelFilter}`,
            { cache: "no-store" }
          ),
          fetch(`/api/admin/store?slug=${slug}`, { cache: "no-store" }),
          fetch(`/api/admin/products?slug=${slug}`, { cache: "no-store" }),
          fetch(`/api/admin/coupons?slug=${slug}`, { cache: "no-store" }),
          fetch(`/api/admin/zones?slug=${slug}`, { cache: "no-store" }),
        ]);

      if (ordersRes.ok) {
        const d = await ordersRes.json();
        setOrders(d.orders || []);
        setSummary(d.summary);
      }
      if (storeRes.ok) {
        const d = await storeRes.json();
        setStore(d.store);
        setTakeatEnv(d.takeatEnv);
        setRestaurantIdInput(d.store.takeatRestaurantId || "");
        setChannelTagInput(d.store.takeatChannelTag || "site-proprio");
        setPdvTagInput(d.store.takeatPdvChannelTag || "pdv-proprio");
      }
      if (productsRes.ok) {
        const d = await productsRes.json();
        setProducts(d.products || []);
      }
      if (couponsRes.ok) {
        const d = await couponsRes.json();
        setCoupons(d.coupons || []);
      }
      if (zonesRes.ok) {
        const d = await zonesRes.json();
        setZones(d.zones || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 10000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, channelFilter]);

  async function toggleStoreOpen() {
    if (!store) return;
    const res = await fetch("/api/admin/store", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, isOpen: !store.isOpen }),
    });
    if (res.ok) {
      const d = await res.json();
      setStore({ ...store, ...d.store });
      showToast(d.store.isOpen ? "Loja ABERTA!" : "Loja FECHADA.");
    }
  }

  async function advanceOrder(order: AdminOrder) {
    const step = NEXT_STATUS[order.status];
    if (!step) return;
    const res = await fetch(`/api/admin/orders/${order.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: step.next }),
    });
    if (res.ok) {
      showToast(`Pedido ${order.code} → ${ORDER_STATUS_LABELS[step.next]}`);
      loadAll();
    }
  }

  async function cancelOrder(order: AdminOrder) {
    const reason = window.prompt(
      `Motivo do cancelamento do pedido ${order.code}:`
    );
    if (!reason || reason.trim().length < 3) return;
    const res = await fetch(`/api/admin/orders/${order.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELED", cancelReason: reason.trim() }),
    });
    if (res.ok) {
      showToast(`Pedido ${order.code} cancelado.`);
      loadAll();
    }
  }

  async function resendToTakeat(order: AdminOrder) {
    const res = await fetch(`/api/admin/orders/${order.id}/resend-takeat`, {
      method: "POST",
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      showToast(
        data.mock
          ? `Pedido ${order.code} simulado com sucesso para Takeat!`
          : `Pedido ${order.code} enviado à Takeat!`
      );
    } else {
      showToast(data.error || "Falha ao enviar para Takeat.");
    }
    loadAll();
  }

  async function updateProductField(
    id: string,
    patch: Record<string, unknown>
  ) {
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      showToast("Produto atualizado.");
      loadAll();
    }
  }

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    const numericVal = Math.round(
      newCouponType === "PERCENT"
        ? Number(newCouponValue)
        : Number(newCouponValue.replace(",", ".")) * 100
    );
    const minCents = Math.round(
      Number(newCouponMin.replace(",", ".")) * 100
    );
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeSlug: slug,
        code: newCouponCode,
        type: newCouponType,
        value: newCouponType === "FREE_DELIVERY" ? 0 : numericVal,
        minOrderCents: minCents,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Erro ao criar cupom.");
      return;
    }
    setNewCouponCode("");
    showToast(`Cupom ${data.code} criado!`);
    loadAll();
  }

  async function createZone(e: React.FormEvent) {
    e.preventDefault();
    const feeCents = Math.round(Number(newZoneFee.replace(",", ".")) * 100);
    const res = await fetch("/api/admin/zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeSlug: slug,
        neighborhood: newZoneName,
        feeCents,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Erro ao cadastrar bairro.");
      return;
    }
    setNewZoneName("");
    showToast(`Bairro ${data.neighborhood} adicionado!`);
    loadAll();
  }

  async function saveTakeatSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/store", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        takeatRestaurantId: restaurantIdInput.trim() || null,
        takeatChannelTag: channelTagInput.trim() || "site-proprio",
        takeatPdvChannelTag: pdvTagInput.trim() || "pdv-proprio",
        autoSendToTakeat: store?.autoSendToTakeat ?? true,
      }),
    });
    if (res.ok) {
      showToast("Configurações da Takeat salvas!");
      loadAll();
    }
  }

  async function testTakeatCatalogSync() {
    setSyncMessage("Testando conexão com a Takeat...");
    const res = await fetch("/api/takeat/sync-catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
    });
    const data = await res.json();
    setSyncMessage(
      data.message ||
        data.error ||
        `Catálogo sincronizado com sucesso!`
    );
  }

  const kanbanColumns = [
    { key: "NEW", title: "Novos", accent: "border-t-red-500" },
    { key: "PREPARING", title: "Em preparo", accent: "border-t-amber-500" },
    { key: "READY", title: "Prontos", accent: "border-t-teal-500" },
    {
      key: "OUT_FOR_DELIVERY",
      title: "Saiu p/ entrega",
      accent: "border-t-blue-500",
    },
  ];

  const navItems: Array<{ key: TabKey; label: string; icon: React.ElementType }> = [
    { key: "kanban", label: "Pedidos (Kanban)", icon: LayoutGrid },
    { key: "pdv", label: "PDV Rápido", icon: ShoppingCart },
    { key: "menu", label: "Cardápio & Takeat", icon: UtensilsCrossed },
    { key: "coupons", label: "Cupons", icon: Tag },
    { key: "zones", label: "Entrega & Taxas", icon: MapPin },
    { key: "settings", label: "Integração Takeat", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Topbar */}
      <header className="bg-slate-900 text-white sticky top-0 z-30 border-b border-slate-800">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center font-black text-sm">
              H
            </div>
            <div>
              <p className="font-extrabold text-sm leading-tight">
                {store?.name || "House Delivery & PDV"}
              </p>
              <p className="text-[11px] text-slate-400">
                Painel Operacional · Integrado via POST /v1/orders/integration
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Takeat Connection Pill */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
                takeatEnv.mockMode
                  ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              {takeatEnv.mockMode ? "Takeat: Modo Simulado" : "Takeat: Ao Vivo"}
            </span>

            {/* Open/Close Toggle */}
            {store && (
              <button
                onClick={toggleStoreOpen}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  store.isOpen
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "bg-red-600 hover:bg-red-700 text-white"
                }`}
              >
                {store.isOpen ? "Loja ABERTA" : "Loja FECHADA"}
              </button>
            )}

            <button
              onClick={loadAll}
              className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Atualizar
            </button>

            <Link
              href={`/${slug}`}
              target="_blank"
              className="rounded-xl bg-white text-slate-900 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
            >
              Ver Site Próprio
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Navigation Strip */}
        <div className="bg-slate-800/80 border-t border-slate-800">
          <div className="max-w-[1600px] mx-auto px-4 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`flex items-center gap-2 px-4 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition ${
                    active
                      ? "border-teal-400 text-white bg-slate-800"
                      : "border-transparent text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl text-xs font-bold border border-slate-700">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-[1600px] w-full mx-auto p-4 sm:p-5 flex-1 space-y-5">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Pedidos Ativos
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {summary.activeOrders}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Vendas (total)
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">
              {formatBRL(summary.totalSalesCents)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Ticket Médio
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {formatBRL(summary.avgTicketCents)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Sincronizados Takeat
            </p>
            <p className="text-2xl font-extrabold text-teal-700 mt-1">
              {summary.takeatSyncedCount}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-bold uppercase text-slate-400">
              Erros Takeat
            </p>
            <p
              className={`text-2xl font-extrabold mt-1 ${
                summary.takeatErrorCount > 0 ? "text-red-600" : "text-slate-400"
              }`}
            >
              {summary.takeatErrorCount}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
            Carregando painel...
          </div>
        ) : (
          <>
            {/* TAB 1: KANBAN */}
            {activeTab === "kanban" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {["ALL", "SITE", "PDV", "WHATSAPP"].map((ch) => (
                      <button
                        key={ch}
                        onClick={() => setChannelFilter(ch)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                          channelFilter === ch
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {ch === "ALL" ? "Todos os canais" : ch}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setActiveTab("pdv")}
                    className="rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Novo Pedido no PDV
                  </button>
                </div>

                <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
                  {kanbanColumns.map((col) => {
                    const colOrders = orders.filter((o) => o.status === col.key);
                    return (
                      <div
                        key={col.key}
                        className={`bg-slate-200/60 rounded-2xl border border-slate-200 border-t-4 ${col.accent} p-3 space-y-3 min-h-[340px]`}
                      >
                        <div className="flex items-center justify-between px-1">
                          <h3 className="font-extrabold text-sm text-slate-800">
                            {col.title}
                          </h3>
                          <span className="text-xs font-bold bg-white px-2 py-0.5 rounded-full text-slate-600 border border-slate-200">
                            {colOrders.length}
                          </span>
                        </div>

                        {colOrders.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-8">
                            Nenhum pedido aqui.
                          </p>
                        ) : (
                          colOrders.map((order) => (
                            <div
                              key={order.id}
                              className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-extrabold text-sm text-slate-900">
                                      {order.code}
                                    </span>
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                      {order.channel}
                                    </span>
                                  </div>
                                  <p className="text-xs font-semibold text-slate-700 mt-0.5">
                                    {order.customerName}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    {formatPhone(order.customerPhone)} ·{" "}
                                    {order.fulfillment === "delivery"
                                      ? "Entrega"
                                      : "Retirada"}
                                  </p>
                                </div>
                                <span className="font-extrabold text-sm text-slate-900">
                                  {formatBRL(order.totalCents)}
                                </span>
                              </div>

                              {/* Items preview */}
                              <div className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2 space-y-0.5">
                                {order.items.map((item) => (
                                  <p key={item.id} className="truncate">
                                    <strong>{item.quantity}x</strong> {item.name}
                                  </p>
                                ))}
                              </div>

                              {/* Payment & Takeat Sync */}
                              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                                <span className="text-slate-500">
                                  {order.paymentMethodName}
                                  {order.changeForCents
                                    ? ` (troco p/ ${formatBRL(order.changeForCents)})`
                                    : ""}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full ${
                                    order.takeatSyncStatus === "ERROR"
                                      ? "bg-red-100 text-red-700"
                                      : "bg-teal-50 text-teal-700"
                                  }`}
                                >
                                  {order.takeatSyncStatus === "ERROR" ? (
                                    <AlertTriangle className="w-3 h-3" />
                                  ) : (
                                    <CheckCircle2 className="w-3 h-3" />
                                  )}
                                  {TAKEAT_SYNC_LABELS[order.takeatSyncStatus] ||
                                    order.takeatSyncStatus}
                                </span>
                              </div>

                              {/* Actions */}
                              <div className="flex items-center gap-1.5 pt-1">
                                {NEXT_STATUS[order.status] && (
                                  <button
                                    onClick={() => advanceOrder(order)}
                                    className="flex-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white py-2 px-2.5 text-xs font-bold inline-flex items-center justify-center gap-1"
                                  >
                                    {NEXT_STATUS[order.status].label}
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  onClick={() => setInspectOrder(order)}
                                  title="Ver JSON Takeat / Detalhes"
                                  className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                                >
                                  <Code2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => resendToTakeat(order)}
                                  title="Enviar / Reenviar para Takeat"
                                  className="p-2 rounded-lg border border-teal-200 text-teal-700 hover:bg-teal-50"
                                >
                                  <Send className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => cancelOrder(order)}
                                  title="Cancelar pedido"
                                  className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Delivered / Canceled History */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <h3 className="font-bold text-sm text-slate-900 mb-3">
                    Finalizados e Cancelados
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 uppercase">
                        <tr>
                          <th className="p-2.5">Código</th>
                          <th className="p-2.5">Cliente</th>
                          <th className="p-2.5">Canal</th>
                          <th className="p-2.5">Status</th>
                          <th className="p-2.5">Takeat</th>
                          <th className="p-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {orders
                          .filter((o) =>
                            ["DELIVERED", "CANCELED"].includes(o.status)
                          )
                          .map((o) => (
                            <tr key={o.id}>
                              <td className="p-2.5 font-bold">{o.code}</td>
                              <td className="p-2.5">{o.customerName}</td>
                              <td className="p-2.5">{o.channel}</td>
                              <td className="p-2.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full font-bold border ${
                                    ORDER_STATUS_COLORS[o.status] || ""
                                  }`}
                                >
                                  {ORDER_STATUS_LABELS[o.status] || o.status}
                                </span>
                              </td>
                              <td className="p-2.5">
                                {TAKEAT_SYNC_LABELS[o.takeatSyncStatus]}
                              </td>
                              <td className="p-2.5 text-right font-bold">
                                {formatBRL(o.totalCents)}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PDV RÁPIDO */}
            {activeTab === "pdv" && store && (
              <PdvPanel
                slug={slug}
                products={products}
                zones={zones.filter((z) => z.isActive)}
                paymentMethods={store.paymentMethods}
                onOrderCreated={loadAll}
              />
            )}

            {/* TAB 3: CARDÁPIO & VÍNCULO TAKEAT */}
            {activeTab === "menu" && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div>
                  <h2 className="font-extrabold text-slate-900">
                    Cardápio próprio & Vínculo com a Takeat
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cada produto enviado para{" "}
                    <code className="bg-slate-100 px-1 rounded">
                      POST /v1/orders/integration
                    </code>{" "}
                    precisa apontar para o <strong>product_id</strong> ou{" "}
                    <strong>external_code</strong> (Código PDV) da Takeat. Os
                    preços abaixo são os do seu site/PDV próprio.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-500 uppercase">
                      <tr>
                        <th className="p-3">Produto</th>
                        <th className="p-3">Categoria</th>
                        <th className="p-3">Preço Base</th>
                        <th className="p-3">Promoção</th>
                        <th className="p-3">Takeat Product ID</th>
                        <th className="p-3">Código PDV</th>
                        <th className="p-3 text-center">Ativo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="p-3 font-bold text-slate-900">
                            {p.name}
                          </td>
                          <td className="p-3 text-slate-500">
                            {p.category.name}
                          </td>
                          <td className="p-3 font-semibold">
                            {formatBRL(p.priceCents)}
                          </td>
                          <td className="p-3 text-red-600 font-semibold">
                            {p.promoPriceCents
                              ? formatBRL(p.promoPriceCents)
                              : "—"}
                          </td>
                          <td className="p-3">
                            <input
                              type="number"
                              defaultValue={p.takeatProductId ?? ""}
                              onBlur={(e) =>
                                updateProductField(p.id, {
                                  takeatProductId: e.target.value
                                    ? Number(e.target.value)
                                    : null,
                                })
                              }
                              className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono"
                            />
                          </td>
                          <td className="p-3">
                            <input
                              type="text"
                              defaultValue={p.externalCode ?? ""}
                              onBlur={(e) =>
                                updateProductField(p.id, {
                                  externalCode: e.target.value.trim() || null,
                                })
                              }
                              className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono"
                            />
                          </td>
                          <td className="p-3 text-center">
                            <button
                              onClick={() =>
                                updateProductField(p.id, {
                                  isAvailable: !p.isAvailable,
                                })
                              }
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                p.isAvailable
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {p.isAvailable ? "Ativo" : "Pausado"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: CUPONS */}
            {activeTab === "coupons" && (
              <div className="grid lg:grid-cols-12 gap-5 items-start">
                <form
                  onSubmit={createCoupon}
                  className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                >
                  <h2 className="font-extrabold text-slate-900">Novo cupom</h2>
                  <input
                    required
                    type="text"
                    value={newCouponCode}
                    onChange={(e) =>
                      setNewCouponCode(e.target.value.toUpperCase())
                    }
                    placeholder="Código (ex: SEXTOU15)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase"
                  />
                  <select
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="PERCENT">Desconto %</option>
                    <option value="FIXED">Valor fixo (R$)</option>
                    <option value="FREE_DELIVERY">Frete grátis</option>
                  </select>
                  {newCouponType !== "FREE_DELIVERY" && (
                    <input
                      required
                      type="text"
                      value={newCouponValue}
                      onChange={(e) => setNewCouponValue(e.target.value)}
                      placeholder={
                        newCouponType === "PERCENT"
                          ? "Percentual (ex: 10)"
                          : "Valor em R$ (ex: 8,00)"
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  )}
                  <input
                    type="text"
                    value={newCouponMin}
                    onChange={(e) => setNewCouponMin(e.target.value)}
                    placeholder="Pedido mínimo em R$ (ex: 30)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white hover:bg-teal-700"
                  >
                    Criar cupom
                  </button>
                </form>

                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5">
                  <h2 className="font-extrabold text-slate-900 mb-3">
                    Cupons cadastrados
                  </h2>
                  <div className="divide-y divide-slate-100">
                    {coupons.map((c) => (
                      <div
                        key={c.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div>
                          <span className="font-mono font-bold text-sm text-slate-900">
                            {c.code}
                          </span>
                          <p className="text-xs text-slate-500">
                            {c.type === "PERCENT"
                              ? `${c.value}% OFF`
                              : c.type === "FIXED"
                              ? `${formatBRL(c.value)} OFF`
                              : "Frete Grátis"}{" "}
                            · Mínimo {formatBRL(c.minOrderCents)} · Usos:{" "}
                            {c.usedCount}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={async () => {
                              await fetch("/api/admin/coupons", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  id: c.id,
                                  isActive: !c.isActive,
                                }),
                              });
                              loadAll();
                            }}
                            className={`px-3 py-1 rounded-full text-xs font-bold ${
                              c.isActive
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {c.isActive ? "Ativo" : "Pausado"}
                          </button>
                          <button
                            onClick={async () => {
                              await fetch(`/api/admin/coupons?id=${c.id}`, {
                                method: "DELETE",
                              });
                              loadAll();
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: ZONAS DE ENTREGA */}
            {activeTab === "zones" && (
              <div className="grid lg:grid-cols-12 gap-5 items-start">
                <form
                  onSubmit={createZone}
                  className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                >
                  <h2 className="font-extrabold text-slate-900">
                    Adicionar bairro
                  </h2>
                  <input
                    required
                    type="text"
                    value={newZoneName}
                    onChange={(e) => setNewZoneName(e.target.value)}
                    placeholder="Nome do bairro"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    type="text"
                    value={newZoneFee}
                    onChange={(e) => setNewZoneFee(e.target.value)}
                    placeholder="Taxa em R$ (ex: 8,00)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white hover:bg-teal-700"
                  >
                    Salvar bairro
                  </button>
                </form>

                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5">
                  <h2 className="font-extrabold text-slate-900 mb-3">
                    Bairros atendidos (sem duplicidade)
                  </h2>
                  <div className="divide-y divide-slate-100">
                    {zones.map((z) => (
                      <div
                        key={z.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-sm text-slate-900">
                            {z.neighborhood}
                          </p>
                          <p className="text-xs text-slate-500">
                            Taxa: <strong>{formatBRL(z.feeCents)}</strong> ·{" "}
                            {z.etaMin}–{z.etaMax} min
                          </p>
                        </div>
                        <button
                          onClick={async () => {
                            await fetch("/api/admin/zones", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                id: z.id,
                                isActive: !z.isActive,
                              }),
                            });
                            loadAll();
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-bold ${
                            z.isActive
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {z.isActive ? "Ativo" : "Inativo"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: INTEGRAÇÃO TAKEAT */}
            {activeTab === "settings" && store && (
              <div className="grid lg:grid-cols-12 gap-5 items-start">
                <form
                  onSubmit={saveTakeatSettings}
                  className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
                >
                  <div>
                    <h2 className="font-extrabold text-slate-900">
                      Integração Takeat (`POST /v1/orders/integration`)
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Gere a API Key no portal AI Builders com os escopos{" "}
                      <code>orders:integration:create</code>,{" "}
                      <code>menu:read</code>, <code>payment-methods:read</code>{" "}
                      e <code>orders:read</code> e coloque em{" "}
                      <code>TAKEAT_API_KEY</code> no <code>.env</code>.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <span className="text-slate-400 font-bold uppercase text-[10px]">
                        Status da API Key
                      </span>
                      <p className="font-bold text-slate-900 mt-1">
                        {takeatEnv.hasApiKey
                          ? "Configurada (mascarada)"
                          : "Não configurada (modo simulado)"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <span className="text-slate-400 font-bold uppercase text-[10px]">
                        Endpoint Base
                      </span>
                      <p className="font-mono font-bold text-slate-900 mt-1 truncate">
                        {takeatEnv.baseUrl}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Takeat Restaurant ID
                      </label>
                      <input
                        type="text"
                        value={restaurantIdInput}
                        onChange={(e) => setRestaurantIdInput(e.target.value)}
                        placeholder="Ex: 12345"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">
                          channel_tag (Site Próprio)
                        </label>
                        <input
                          type="text"
                          value={channelTagInput}
                          onChange={(e) => setChannelTagInput(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">
                          channel_tag (PDV / WhatsApp)
                        </label>
                        <input
                          type="text"
                          value={pdvTagInput}
                          onChange={(e) => setPdvTagInput(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                      <input
                        type="checkbox"
                        checked={store.autoSendToTakeat}
                        onChange={(e) =>
                          setStore({
                            ...store,
                            autoSendToTakeat: e.target.checked,
                          })
                        }
                        className="accent-teal-600"
                      />
                      Enviar pedidos automaticamente para a Takeat ao confirmar
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700"
                    >
                      Salvar configurações
                    </button>
                    <button
                      type="button"
                      onClick={testTakeatCatalogSync}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Testar sincronização de catálogo
                    </button>
                  </div>

                  {syncMessage && (
                    <p className="text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-xl p-3">
                      {syncMessage}
                    </p>
                  )}
                </form>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-extrabold text-slate-900">
                    Webhook de retorno (Takeat → Seu Site)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Cadastre esta URL HTTPS no portal da Takeat para receber{" "}
                    <code>order.status.changed</code> e atualizar o status na
                    página do cliente automaticamente:
                  </p>
                  <code className="block rounded-xl bg-slate-900 text-teal-300 p-3 text-xs break-all">
                    https://SEU-DOMINIO.com/api/takeat/webhook
                  </code>
                  <p className="text-xs text-slate-500">
                    Defina <code>TAKEAT_WEBHOOK_SECRET</code> no{" "}
                    <code>.env</code> para validar a assinatura HMAC-SHA256.
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Inspect Takeat Payload Modal */}
      {inspectOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl max-h-[88vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-extrabold text-slate-900">
                  Payload Takeat · {inspectOrder.code}
                </h2>
                <p className="text-xs text-slate-500">
                  POST /v1/orders/integration · Status:{" "}
                  {inspectOrder.takeatSyncStatus}
                </p>
              </div>
              <button
                onClick={() => setInspectOrder(null)}
                className="p-1.5 rounded-full hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {inspectOrder.takeatError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-red-700 font-semibold">
                  {inspectOrder.takeatError}
                </div>
              )}
              <div>
                <p className="font-bold text-slate-700 mb-1">
                  JSON enviado para Takeat:
                </p>
                <pre className="rounded-xl bg-slate-900 text-slate-100 p-3.5 overflow-x-auto text-[11px]">
                  {inspectOrder.takeatPayloadJson ||
                    "Clique no botão de avião (Reenviar para Takeat) para gerar o payload."}
                </pre>
              </div>
              {inspectOrder.takeatResponseJson && (
                <div>
                  <p className="font-bold text-slate-700 mb-1">
                    Resposta da Takeat:
                  </p>
                  <pre className="rounded-xl bg-slate-900 text-teal-300 p-3.5 overflow-x-auto text-[11px]">
                    {inspectOrder.takeatResponseJson}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
