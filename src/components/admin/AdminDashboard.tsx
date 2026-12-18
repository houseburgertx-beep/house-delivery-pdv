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
  Link2,
  Wifi,
  Copy,
} from "lucide-react";
import {
  formatBRL,
  formatPhone,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  TAKEAT_SYNC_LABELS,
} from "@/lib/format";
import { PdvPanel } from "./PdvPanel";
import { MenuManager } from "./MenuManager";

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
  NEW: { next: "PREPARING", label: "Aceitar pedido" },
  PREPARING: { next: "READY", label: "Marcar pronto" },
  READY: { next: "OUT_FOR_DELIVERY", label: "Despachar entrega" },
  OUT_FOR_DELIVERY: { next: "DELIVERED", label: "Confirmar entrega" },
};

export function AdminDashboard({
  slug,
  initialTab,
}: {
  slug: string;
  initialTab?: TabKey;
}) {
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab || "kanban");
  const [kanbanSubView, setKanbanSubView] = useState<
    "active" | "out" | "delivered" | "canceled"
  >("active");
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
  const [showLinksModal, setShowLinksModal] = useState(false);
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
          fetch(`/api/admin/orders?slug=${slug}&channel=${channelFilter}`, {
            cache: "no-store",
          }),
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
      showToast(d.store.isOpen ? "Delivery ABERTO!" : "Delivery FECHADO.");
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
          ? `Pedido ${order.code} simulado para Takeat!`
          : `Pedido ${order.code} enviado à Takeat!`
      );
    } else {
      showToast(data.error || "Falha ao enviar para Takeat.");
    }
    loadAll();
  }

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    const numericVal = Math.round(
      newCouponType === "PERCENT"
        ? Number(newCouponValue)
        : Number(newCouponValue.replace(",", ".")) * 100
    );
    const minCents = Math.round(Number(newCouponMin.replace(",", ".")) * 100);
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
    setSyncMessage(data.message || data.error || "Catálogo sincronizado!");
  }

  // Exact Takeat 3-column Kanban colors: Novos (Red #E81416), Em andamento (Yellow/Orange #ff7d24), Prontos (Teal #2ec9b7)
  const kanbanColumns = [
    {
      key: "NEW",
      title: "Novos",
      headerBg: "bg-[#E81416] text-white",
      badgeBg: "bg-white/20 text-white",
    },
    {
      key: "PREPARING",
      title: "Em andamento",
      headerBg: "bg-[#f59e0b] text-white",
      badgeBg: "bg-white/20 text-white",
    },
    {
      key: "READY",
      title: "Prontos",
      headerBg: "bg-[#2ec9b7] text-white",
      badgeBg: "bg-white/20 text-white",
    },
  ];

  const navGroups = [
    {
      title: "Delivery",
      items: [
        { key: "kanban" as TabKey, label: "Pedidos", icon: LayoutGrid },
        { key: "coupons" as TabKey, label: "Cupons", icon: Tag },
        { key: "zones" as TabKey, label: "Endereços / Taxas", icon: MapPin },
      ],
    },
    {
      title: "Operação",
      items: [
        { key: "pdv" as TabKey, label: "PDV / Lançar Pedido", icon: ShoppingCart },
      ],
    },
    {
      title: "Cadastros",
      items: [
        { key: "menu" as TabKey, label: "Cardápio", icon: UtensilsCrossed },
        { key: "settings" as TabKey, label: "Integração Takeat", icon: Settings },
      ],
    },
  ];

  const storePublicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/${slug}`
      : `/${slug}`;

  return (
    <div className="min-h-screen bg-[#f6f6f6] flex">
      {/* Takeat-style Left Sidebar */}
      <aside className="hidden md:flex w-[240px] bg-white border-r border-[#ededed] flex-col shrink-0 sticky top-0 h-screen">
        <div className="h-[64px] px-4 border-b border-[#ededed] flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#E81416] text-white font-bold text-sm flex items-center justify-center">
            H
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm text-[#222222] truncate">
              {store?.name || "House 190"}
            </p>
            <p className="text-[11px] text-[#7a7a7a]">Delivery & PDV</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#7a7a7a] mb-1.5">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => setActiveTab(item.key)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                        active
                          ? "bg-red-50 text-[#E81416]"
                          : "text-[#545454] hover:bg-[#f6f6f6] hover:text-[#222222]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[#ededed] text-[11px] text-[#7a7a7a] space-y-1">
          <p className="font-semibold text-[#545454]">
            ID Takeat: {store?.takeatRestaurantId || "—"}
          </p>
          <p>Canal próprio · v1.0</p>
        </div>
      </aside>

      {/* Right Column: Topbar + Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Takeat-style White Operational Topbar */}
        <header className="h-auto min-h-[64px] bg-white border-b border-[#ededed] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <h1 className="font-bold text-[15px] text-[#222222]">
              {activeTab === "kanban"
                ? "Pedidos Delivery"
                : activeTab === "pdv"
                ? "PDV — Lançar Pedido"
                : activeTab === "menu"
                ? "Cardápio"
                : activeTab === "coupons"
                ? "Cupons"
                : activeTab === "zones"
                ? "Endereços e Taxas"
                : "Integração Takeat"}
            </h1>

            {/* Delivery ON/OFF Status Pill */}
            {store && (
              <button
                onClick={toggleStoreOpen}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white transition ${
                  store.isOpen
                    ? "bg-[#27a84c] hover:bg-[#167532]"
                    : "bg-[#E81416] hover:bg-[#c8131b]"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-white" />
                Delivery {store.isOpen ? "ON" : "OFF"}
              </button>
            )}

            {/* Takeat Connection Pill */}
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
                takeatEnv.mockMode
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : "bg-teal-50 text-teal-700 border-teal-200"
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              {takeatEnv.mockMode ? "Takeat: Simulado" : "Takeat: Conectado"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowLinksModal(true)}
              className="rounded-lg border border-[#ededed] bg-white hover:bg-[#f6f6f6] px-3 py-1.5 text-xs font-semibold text-[#222222] inline-flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5 text-[#E81416]" />
              Links
            </button>

            <button
              onClick={loadAll}
              className="rounded-lg border border-[#ededed] bg-white hover:bg-[#f6f6f6] px-3 py-1.5 text-xs font-semibold text-[#222222] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Atualizar
            </button>

            <Link
              href={`/${slug}`}
              target="_blank"
              className="rounded-lg bg-[#2ec9b7] hover:bg-teal-600 text-white px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              Abrir Vitrine
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        {/* Mobile Tab Strip */}
        <div className="md:hidden bg-white border-b border-[#ededed] px-3 py-2 flex gap-1.5 overflow-x-auto no-scrollbar">
          {navGroups.flatMap((g) => g.items).map((item) => (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeTab === item.key
                  ? "bg-[#E81416] text-white"
                  : "bg-[#f6f6f6] text-[#545454]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#222222] text-white px-4 py-3 rounded-xl shadow-xl text-xs font-semibold">
            {toast}
          </div>
        )}

        {/* Main Workspace */}
        <main className="p-4 sm:p-5 space-y-4 flex-1">
          {loading ? (
            <div className="bg-white rounded-xl border border-[#ededed] p-12 text-center text-sm text-[#7a7a7a]">
              Carregando painel...
            </div>
          ) : (
            <>
              {/* TAB: KANBAN (/delivery/orders) */}
              {activeTab === "kanban" && (
                <div className="space-y-4">
                  {/* Top Bar: Sub-tabs + Channel Filter + Novo Pedido */}
                  <div className="bg-white rounded-xl border border-[#ededed] p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          ["active", "Em aberto (Kanban)"],
                          ["out", "Saiu p/ entrega"],
                          ["delivered", "Entregues"],
                          ["canceled", "Cancelados"],
                        ] as const
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          onClick={() => setKanbanSubView(k)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                            kanbanSubView === k
                              ? "bg-[#222222] text-white"
                              : "bg-[#f6f6f6] text-[#545454] hover:text-[#222222]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={channelFilter}
                        onChange={(e) => setChannelFilter(e.target.value)}
                        className="rounded-lg border border-[#ededed] bg-[#f6f6f6] px-3 py-1.5 text-xs font-semibold text-[#222222]"
                      >
                        <option value="ALL">Todos os canais</option>
                        <option value="SITE">Site Próprio</option>
                        <option value="PDV">PDV</option>
                        <option value="WHATSAPP">WhatsApp</option>
                      </select>

                      <button
                        onClick={() => setActiveTab("pdv")}
                        className="rounded-lg bg-[#2ec9b7] hover:bg-teal-600 text-white px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        Lançar no PDV
                      </button>
                    </div>
                  </div>

                  {/* Summary KPIs */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white rounded-xl border border-[#ededed] p-3.5">
                      <p className="text-[11px] font-semibold uppercase text-[#7a7a7a]">
                        Pedidos Ativos
                      </p>
                      <p className="text-xl font-bold text-[#222222] mt-0.5">
                        {summary.activeOrders}
                      </p>
                    </div>
                    <div className="bg-white rounded-xl border border-[#ededed] p-3.5">
                      <p className="text-[11px] font-semibold uppercase text-[#7a7a7a]">
                        Vendas
                      </p>
                      <p className="text-xl font-bold text-[#27a84c] mt-0.5">
                        {formatBRL(summary.totalSalesCents)}
                      </p>
                    </div>
                    <div className="bg-white rounded-xl border border-[#ededed] p-3.5">
                      <p className="text-[11px] font-semibold uppercase text-[#7a7a7a]">
                        Ticket Médio
                      </p>
                      <p className="text-xl font-bold text-[#222222] mt-0.5">
                        {formatBRL(summary.avgTicketCents)}
                      </p>
                    </div>
                    <div className="bg-white rounded-xl border border-[#ededed] p-3.5">
                      <p className="text-[11px] font-semibold uppercase text-[#7a7a7a]">
                        Enviados à Takeat
                      </p>
                      <p className="text-xl font-bold text-[#2ec9b7] mt-0.5">
                        {summary.takeatSyncedCount}
                      </p>
                    </div>
                  </div>

                  {/* Exact Takeat 3-Column Colored Kanban */}
                  {kanbanSubView === "active" ? (
                    <div className="grid lg:grid-cols-3 gap-4 items-start">
                      {kanbanColumns.map((col) => {
                        const colOrders = orders.filter(
                          (o) => o.status === col.key
                        );
                        return (
                          <div
                            key={col.key}
                            className="bg-white rounded-xl border border-[#ededed] overflow-hidden min-h-[380px] flex flex-col"
                          >
                            <div
                              className={`px-4 py-3 flex items-center justify-between ${col.headerBg}`}
                            >
                              <h2 className="font-bold text-sm">{col.title}</h2>
                              <span
                                className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${col.badgeBg}`}
                              >
                                {colOrders.length}
                              </span>
                            </div>

                            <div className="p-3 space-y-3 flex-1 bg-[#f6f6f6]/50">
                              {colOrders.length === 0 ? (
                                <p className="text-xs text-[#7a7a7a] text-center py-12">
                                  Nenhum pedido em {col.title.toLowerCase()}.
                                </p>
                              ) : (
                                colOrders.map((order) => (
                                  <div
                                    key={order.id}
                                    className="bg-white rounded-xl border border-[#ededed] p-3.5 shadow-xs space-y-2.5"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div>
                                        <div className="flex items-center gap-1.5">
                                          <span className="font-bold text-sm text-[#222222]">
                                            {order.code}
                                          </span>
                                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#f6f6f6] text-[#545454]">
                                            {order.channel}
                                          </span>
                                        </div>
                                        <p className="text-xs font-semibold text-[#222222] mt-0.5">
                                          {order.customerName}
                                        </p>
                                        <p className="text-[11px] text-[#7a7a7a]">
                                          {formatPhone(order.customerPhone)} ·{" "}
                                          {order.fulfillment === "delivery"
                                            ? "Delivery"
                                            : "Retirada"}
                                        </p>
                                      </div>
                                      <span className="font-bold text-sm text-[#222222]">
                                        {formatBRL(order.totalCents)}
                                      </span>
                                    </div>

                                    <div className="text-xs text-[#545454] bg-[#f6f6f6] rounded-lg p-2 space-y-0.5">
                                      {order.items.map((item) => (
                                        <p key={item.id} className="truncate">
                                          <strong>{item.quantity}x</strong>{" "}
                                          {item.name}
                                        </p>
                                      ))}
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                                      <span className="text-[#545454]">
                                        {order.paymentMethodName}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full ${
                                          order.takeatSyncStatus === "ERROR"
                                            ? "bg-red-100 text-[#E81416]"
                                            : "bg-teal-50 text-teal-700"
                                        }`}
                                      >
                                        {order.takeatSyncStatus === "ERROR" ? (
                                          <AlertTriangle className="w-3 h-3" />
                                        ) : (
                                          <CheckCircle2 className="w-3 h-3" />
                                        )}
                                        {TAKEAT_SYNC_LABELS[
                                          order.takeatSyncStatus
                                        ] || order.takeatSyncStatus}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 pt-1">
                                      {NEXT_STATUS[order.status] && (
                                        <button
                                          onClick={() => advanceOrder(order)}
                                          className="flex-1 rounded-lg bg-[#2ec9b7] hover:bg-teal-600 text-white py-2 px-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1"
                                        >
                                          {NEXT_STATUS[order.status].label}
                                          <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                      <button
                                        onClick={() => setInspectOrder(order)}
                                        title="Ver JSON Takeat"
                                        className="p-2 rounded-lg border border-[#ededed] text-[#545454] hover:bg-[#f6f6f6]"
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
                                        title="Cancelar"
                                        className="p-2 rounded-lg border border-red-200 text-[#E81416] hover:bg-red-50"
                                      >
                                        <XCircle className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="bg-white rounded-xl border border-[#ededed] p-4">
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-[#f6f6f6] text-[#545454] uppercase">
                            <tr>
                              <th className="p-2.5">Código</th>
                              <th className="p-2.5">Cliente</th>
                              <th className="p-2.5">Canal</th>
                              <th className="p-2.5">Status</th>
                              <th className="p-2.5">Takeat</th>
                              <th className="p-2.5 text-right">Total</th>
                              <th className="p-2.5 text-right">Ação</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#ededed]">
                            {orders
                              .filter((o) =>
                                kanbanSubView === "out"
                                  ? o.status === "OUT_FOR_DELIVERY"
                                  : kanbanSubView === "delivered"
                                  ? o.status === "DELIVERED"
                                  : o.status === "CANCELED"
                              )
                              .map((o) => (
                                <tr key={o.id}>
                                  <td className="p-2.5 font-bold">{o.code}</td>
                                  <td className="p-2.5">{o.customerName}</td>
                                  <td className="p-2.5">{o.channel}</td>
                                  <td className="p-2.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-full font-semibold border ${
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
                                  <td className="p-2.5 text-right">
                                    {o.status === "OUT_FOR_DELIVERY" && (
                                      <button
                                        onClick={() => advanceOrder(o)}
                                        className="rounded-lg bg-[#27a84c] text-white px-2.5 py-1 text-[11px] font-semibold"
                                      >
                                        Confirmar entrega
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: PDV */}
              {activeTab === "pdv" && store && (
                <PdvPanel
                  slug={slug}
                  products={products}
                  zones={zones.filter((z) => z.isActive)}
                  paymentMethods={store.paymentMethods}
                  onOrderCreated={loadAll}
                />
              )}

              {/* TAB: CARDÁPIO COMPLETO */}
              {activeTab === "menu" && (
                <MenuManager
                  slug={slug}
                  onChanged={loadAll}
                  onToast={showToast}
                />
              )}

              {/* TAB: CUPONS */}
              {activeTab === "coupons" && (
                <div className="grid lg:grid-cols-12 gap-5 items-start">
                  <form
                    onSubmit={createCoupon}
                    className="lg:col-span-4 bg-white rounded-xl border border-[#ededed] p-5 space-y-3"
                  >
                    <h2 className="font-bold text-sm text-[#222222]">
                      Novo cupom
                    </h2>
                    <input
                      required
                      type="text"
                      value={newCouponCode}
                      onChange={(e) =>
                        setNewCouponCode(e.target.value.toUpperCase())
                      }
                      placeholder="Código (ex: HOUSE10)"
                      className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm uppercase"
                    />
                    <select
                      value={newCouponType}
                      onChange={(e) => setNewCouponType(e.target.value)}
                      className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm bg-white"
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
                            : "Valor em R$"
                        }
                        className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm"
                      />
                    )}
                    <input
                      type="text"
                      value={newCouponMin}
                      onChange={(e) => setNewCouponMin(e.target.value)}
                      placeholder="Pedido mínimo em R$"
                      className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#2ec9b7] hover:bg-teal-600 py-2.5 text-sm font-semibold text-white"
                    >
                      Criar cupom
                    </button>
                  </form>

                  <div className="lg:col-span-8 bg-white rounded-xl border border-[#ededed] p-5">
                    <h2 className="font-bold text-sm text-[#222222] mb-3">
                      Cupons cadastrados
                    </h2>
                    <div className="divide-y divide-[#ededed]">
                      {coupons.map((c) => (
                        <div
                          key={c.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div>
                            <span className="font-mono font-bold text-sm">
                              {c.code}
                            </span>
                            <p className="text-xs text-[#7a7a7a]">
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
                              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                c.isActive
                                  ? "bg-emerald-100 text-[#27a84c]"
                                  : "bg-slate-200 text-[#545454]"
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
                              className="p-1.5 text-[#7a7a7a] hover:text-[#E81416]"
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

              {/* TAB: ZONAS */}
              {activeTab === "zones" && (
                <div className="grid lg:grid-cols-12 gap-5 items-start">
                  <form
                    onSubmit={createZone}
                    className="lg:col-span-4 bg-white rounded-xl border border-[#ededed] p-5 space-y-3"
                  >
                    <h2 className="font-bold text-sm text-[#222222]">
                      Adicionar bairro
                    </h2>
                    <input
                      required
                      type="text"
                      value={newZoneName}
                      onChange={(e) => setNewZoneName(e.target.value)}
                      placeholder="Nome do bairro"
                      className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm"
                    />
                    <input
                      required
                      type="text"
                      value={newZoneFee}
                      onChange={(e) => setNewZoneFee(e.target.value)}
                      placeholder="Taxa em R$ (ex: 8,00)"
                      className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#2ec9b7] hover:bg-teal-600 py-2.5 text-sm font-semibold text-white"
                    >
                      Salvar bairro
                    </button>
                  </form>

                  <div className="lg:col-span-8 bg-white rounded-xl border border-[#ededed] p-5">
                    <h2 className="font-bold text-sm text-[#222222] mb-3">
                      Bairros atendidos
                    </h2>
                    <div className="divide-y divide-[#ededed]">
                      {zones.map((z) => (
                        <div
                          key={z.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-semibold text-sm text-[#222222]">
                              {z.neighborhood}
                            </p>
                            <p className="text-xs text-[#7a7a7a]">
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
                            className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              z.isActive
                                ? "bg-emerald-100 text-[#27a84c]"
                                : "bg-slate-200 text-[#545454]"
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

              {/* TAB: INTEGRAÇÃO TAKEAT */}
              {activeTab === "settings" && store && (
                <div className="grid lg:grid-cols-12 gap-5 items-start">
                  <form
                    onSubmit={saveTakeatSettings}
                    className="lg:col-span-7 bg-white rounded-xl border border-[#ededed] p-5 space-y-4"
                  >
                    <h2 className="font-bold text-sm text-[#222222]">
                      Integração Takeat (`POST /v1/orders/integration`)
                    </h2>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-semibold text-[#545454] block mb-1">
                          Takeat Restaurant ID
                        </label>
                        <input
                          type="text"
                          value={restaurantIdInput}
                          onChange={(e) => setRestaurantIdInput(e.target.value)}
                          className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm font-mono"
                        />
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-semibold text-[#545454] block mb-1">
                            channel_tag (Site Próprio)
                          </label>
                          <input
                            type="text"
                            value={channelTagInput}
                            onChange={(e) => setChannelTagInput(e.target.value)}
                            className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-[#545454] block mb-1">
                            channel_tag (PDV)
                          </label>
                          <input
                            type="text"
                            value={pdvTagInput}
                            onChange={(e) => setPdvTagInput(e.target.value)}
                            className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm font-mono"
                          />
                        </div>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#222222]">
                        <input
                          type="checkbox"
                          checked={store.autoSendToTakeat}
                          onChange={(e) =>
                            setStore({
                              ...store,
                              autoSendToTakeat: e.target.checked,
                            })
                          }
                          className="accent-[#2ec9b7]"
                        />
                        Enviar automaticamente para a Takeat ao criar pedido
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="rounded-lg bg-[#2ec9b7] hover:bg-teal-600 px-5 py-2 text-xs font-semibold text-white"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={testTakeatCatalogSync}
                        className="rounded-lg border border-[#ededed] px-4 py-2 text-xs font-semibold text-[#222222]"
                      >
                        Testar conexão
                      </button>
                    </div>
                    {syncMessage && (
                      <p className="text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-lg p-3">
                        {syncMessage}
                      </p>
                    )}
                  </form>

                  <div className="lg:col-span-5 bg-white rounded-xl border border-[#ededed] p-5 space-y-3">
                    <h3 className="font-bold text-sm text-[#222222]">
                      Webhook de retorno (Takeat → Seu Site)
                    </h3>
                    <code className="block rounded-lg bg-[#222222] text-[#2ec9b7] p-3 text-xs break-all">
                      {typeof window !== "undefined"
                        ? `${window.location.origin}/api/takeat/webhook`
                        : "/api/takeat/webhook"}
                    </code>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Links Modal (igual Takeat Topbar Links) */}
      {showLinksModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-[#222222]">Links públicos da loja</h2>
              <button onClick={() => setShowLinksModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-[#ededed] p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-[#222222]">Vitrine de Delivery</p>
                  <p className="text-[#7a7a7a] truncate">{storePublicUrl}</p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(storePublicUrl);
                    showToast("Link copiado!");
                  }}
                  className="p-2 rounded-lg bg-[#f6f6f6] hover:bg-[#ededed]"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Takeat Payload Modal */}
      {inspectOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl max-h-[88vh] flex flex-col">
            <div className="px-5 py-4 border-b border-[#ededed] flex items-center justify-between">
              <div>
                <h2 className="font-bold text-[#222222]">
                  Payload Takeat · {inspectOrder.code}
                </h2>
                <p className="text-xs text-[#7a7a7a]">
                  POST /v1/orders/integration · {inspectOrder.takeatSyncStatus}
                </p>
              </div>
              <button onClick={() => setInspectOrder(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {inspectOrder.takeatError && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-[#E81416] font-semibold">
                  {inspectOrder.takeatError}
                </div>
              )}
              <pre className="rounded-xl bg-[#222222] text-slate-100 p-3.5 overflow-x-auto text-[11px]">
                {inspectOrder.takeatPayloadJson || "Nenhum payload gerado ainda."}
              </pre>
              {inspectOrder.takeatResponseJson && (
                <pre className="rounded-xl bg-[#222222] text-[#2ec9b7] p-3.5 overflow-x-auto text-[11px]">
                  {inspectOrder.takeatResponseJson}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
