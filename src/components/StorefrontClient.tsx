"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  Clock,
  MapPin,
  Info,
  X,
  Plus,
  Minus,
  Tag,
  Receipt,
  Check,
  Store as StoreIcon,
  Bike,
  Package,
  CreditCard,
  MessageCircle,
  Instagram,
  LayoutDashboard,
  Trash2,
} from "lucide-react";
import { formatBRL, ORDER_STATUS_LABELS } from "@/lib/format";

interface ComplementOption {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  maxQuantity: number;
}

interface ComplementGroup {
  id: string;
  name: string;
  description: string;
  minSelect: number;
  maxSelect: number;
  options: ComplementOption[];
}

interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  imageUrl: string;
  priceCents: number;
  promoPriceCents: number | null;
  isFeatured: boolean;
  complementLinks: Array<{
    group: ComplementGroup;
  }>;
}

interface Category {
  id: string;
  name: string;
  imageUrl: string;
  products: Product[];
}

interface DeliveryZone {
  id: string;
  neighborhood: string;
  feeCents: number;
  etaMin: number;
  etaMax: number;
}

interface PaymentMethod {
  id: string;
  name: string;
  type: string;
  acceptsChange: boolean;
  forDelivery: boolean;
  forPickup: boolean;
}

interface StoreCoupon {
  id: string;
  code: string;
  type: string;
  value: number;
  minOrderCents: number;
}

interface StoreData {
  id: string;
  slug: string;
  name: string;
  brandName: string;
  description: string;
  logoUrl: string;
  coverUrl: string;
  primaryColor: string;
  whatsapp: string;
  instagram: string;
  city: string;
  state: string;
  address: string;
  isOpen: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  minOrderDelivery: number;
  minOrderPickup: number;
  prepTimeMin: number;
  prepTimeMax: number;
  openingHours: Array<{
    day: string;
    open: string;
    close: string;
    active: boolean;
  }>;
  categories: Category[];
  deliveryZones: DeliveryZone[];
  paymentMethods: PaymentMethod[];
  coupons: StoreCoupon[];
}

interface CartItem {
  cartId: string;
  product: Product;
  quantity: number;
  notes: string;
  selectedComplements: Array<{
    optionId: string;
    name: string;
    priceCents: number;
    quantity: number;
  }>;
  unitPriceCents: number;
}

export function StorefrontClient({ store }: { store: StoreData }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState(
    store.categories[0]?.id ?? ""
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [showMobileCart, setShowMobileCart] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);

  // Product modal state
  const [modalQty, setModalQty] = useState(1);
  const [modalNotes, setModalNotes] = useState("");
  const [modalSelections, setModalSelections] = useState<Record<string, number>>(
    {}
  );

  // Checkout state
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">(
    store.deliveryEnabled ? "delivery" : "pickup"
  );
  const [deliveryZoneId, setDeliveryZoneId] = useState(
    store.deliveryZones[0]?.id ?? ""
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [reference, setReference] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState(
    store.paymentMethods[0]?.id ?? ""
  );
  const [changeForInput, setChangeForInput] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountCents, setDiscountCents] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `ord-${Date.now()}`
  );

  // Order history lookup
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupOrders, setLookupOrders] = useState<
    Array<{
      id: string;
      code: string;
      status: string;
      totalCents: number;
      createdAt: string;
    }>
  >([]);
  const [lookupSearched, setLookupSearched] = useState(false);

  // Close modals on Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedProduct(null);
        setShowInfoModal(false);
        setShowOrdersModal(false);
        setShowCheckout(false);
        setShowMobileCart(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return store.categories;
    return store.categories
      .map((cat) => ({
        ...cat,
        products: cat.products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        ),
      }))
      .filter((cat) => cat.products.length > 0);
  }, [search, store.categories]);

  const totalSearchMatches = useMemo(
    () =>
      filteredCategories.reduce((acc, cat) => acc + cat.products.length, 0),
    [filteredCategories]
  );

  const selectedZone = useMemo(
    () => store.deliveryZones.find((z) => z.id === deliveryZoneId) ?? null,
    [store.deliveryZones, deliveryZoneId]
  );

  const selectedPaymentMethod = useMemo(
    () => store.paymentMethods.find((p) => p.id === paymentMethodId) ?? null,
    [store.paymentMethods, paymentMethodId]
  );

  const subtotalCents = useMemo(
    () =>
      cart.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0),
    [cart]
  );

  const deliveryFeeCents =
    fulfillment === "delivery" ? selectedZone?.feeCents ?? 0 : 0;

  const totalCents = Math.max(
    0,
    subtotalCents + deliveryFeeCents - discountCents
  );

  const minOrderCents =
    fulfillment === "delivery"
      ? store.minOrderDelivery
      : store.minOrderPickup;

  const totalCartItems = useMemo(
    () => cart.reduce((sum, i) => sum + i.quantity, 0),
    [cart]
  );

  function openProductModal(product: Product) {
    setSelectedProduct(product);
    setModalQty(1);
    setModalNotes("");
    // Pre-select first option for required single-choice groups
    const initial: Record<string, number> = {};
    for (const link of product.complementLinks) {
      if (link.group.minSelect === 1 && link.group.maxSelect === 1 && link.group.options[0]) {
        initial[link.group.options[0].id] = 1;
      }
    }
    setModalSelections(initial);
  }

  function toggleRadioOption(group: ComplementGroup, optionId: string) {
    setModalSelections((prev) => {
      const next = { ...prev };
      for (const opt of group.options) {
        delete next[opt.id];
      }
      next[optionId] = 1;
      return next;
    });
  }

  function updateOptionQty(
    group: ComplementGroup,
    option: ComplementOption,
    delta: number
  ) {
    setModalSelections((prev) => {
      const currentGroupTotal = group.options.reduce(
        (acc, o) => acc + (prev[o.id] ?? 0),
        0
      );
      const current = prev[option.id] ?? 0;
      const nextQty = Math.max(0, Math.min(option.maxQuantity, current + delta));
      if (delta > 0 && group.maxSelect > 0 && currentGroupTotal >= group.maxSelect) {
        return prev;
      }
      const next = { ...prev };
      if (nextQty === 0) {
        delete next[option.id];
      } else {
        next[option.id] = nextQty;
      }
      return next;
    });
  }

  const modalPricing = useMemo(() => {
    if (!selectedProduct) return { unitCents: 0, totalCents: 0, valid: false };
    const baseCents =
      selectedProduct.promoPriceCents ?? selectedProduct.priceCents;
    let compCents = 0;
    let valid = true;

    for (const link of selectedProduct.complementLinks) {
      const group = link.group;
      let groupSelected = 0;
      for (const opt of group.options) {
        const q = modalSelections[opt.id] ?? 0;
        groupSelected += q;
        compCents += opt.priceCents * q;
      }
      if (groupSelected < group.minSelect) valid = false;
      if (group.maxSelect > 0 && groupSelected > group.maxSelect) valid = false;
    }

    const unitCents = baseCents + compCents;
    return {
      unitCents,
      totalCents: unitCents * modalQty,
      valid,
    };
  }, [selectedProduct, modalSelections, modalQty]);

  function addToCartFromModal() {
    if (!selectedProduct || !modalPricing.valid) return;
    const selectedComplements: CartItem["selectedComplements"] = [];
    for (const link of selectedProduct.complementLinks) {
      for (const opt of link.group.options) {
        const qty = modalSelections[opt.id] ?? 0;
        if (qty > 0) {
          selectedComplements.push({
            optionId: opt.id,
            name: opt.name,
            priceCents: opt.priceCents,
            quantity: qty,
          });
        }
      }
    }

    setCart((prev) => [
      ...prev,
      {
        cartId: `${selectedProduct.id}-${Date.now()}-${Math.random()}`,
        product: selectedProduct,
        quantity: modalQty,
        notes: modalNotes.trim(),
        selectedComplements,
        unitPriceCents: modalPricing.unitCents,
      },
    ]);
    setSelectedProduct(null);
  }

  function updateCartQty(cartId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartId === cartId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  async function applyCoupon(codeOverride?: string) {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!code || cart.length === 0) return;
    setCouponMessage("");
    try {
      const res = await fetch("/api/orders/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug: store.slug,
          fulfillment,
          deliveryZoneId: fulfillment === "delivery" ? deliveryZoneId : null,
          couponCode: code,
          items: cart.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
            notes: i.notes,
            complements: i.selectedComplements.map((c) => ({
              optionId: c.optionId,
              quantity: c.quantity,
            })),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCouponMessage(data.error || "Não foi possível validar o cupom.");
        return;
      }
      if (data.couponError) {
        setAppliedCoupon(null);
        setDiscountCents(0);
        setCouponMessage(data.couponError);
      } else {
        setAppliedCoupon(data.appliedCouponCode);
        setDiscountCents(data.discountCents);
        setCouponInput(code);
        setCouponMessage(`Cupom ${data.appliedCouponCode} aplicado!`);
      }
    } catch {
      setCouponMessage("Erro ao validar cupom.");
    }
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCheckoutError("");
    if (cart.length === 0) return;

    if (!customerName.trim() || customerPhone.replace(/\D/g, "").length < 8) {
      setCheckoutError("Preencha seu nome e telefone com DDD.");
      return;
    }
    if (fulfillment === "delivery" && (!street.trim() || !number.trim() || !selectedZone)) {
      setCheckoutError("Preencha o bairro, rua e número para entrega.");
      return;
    }

    const changeForCents =
      selectedPaymentMethod?.acceptsChange && changeForInput.trim()
        ? Math.round(parseFloat(changeForInput.replace(",", ".")) * 100)
        : null;

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          storeSlug: store.slug,
          channel: "SITE",
          fulfillment,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          deliveryZoneId: fulfillment === "delivery" ? selectedZone?.id : null,
          address:
            fulfillment === "delivery" && selectedZone
              ? {
                  street: street.trim(),
                  number: number.trim(),
                  complement: complement.trim(),
                  neighborhood: selectedZone.neighborhood,
                  city: store.city,
                  state: store.state,
                  reference: reference.trim(),
                }
              : null,
          paymentMethodId,
          changeForCents:
            changeForCents && !Number.isNaN(changeForCents)
              ? changeForCents
              : null,
          couponCode: appliedCoupon,
          notes: orderNotes.trim(),
          items: cart.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
            notes: i.notes,
            complements: i.selectedComplements.map((c) => ({
              optionId: c.optionId,
              quantity: c.quantity,
            })),
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error || "Não foi possível finalizar o pedido.");
        setSubmitting(false);
        return;
      }

      setCart([]);
      setIdempotencyKey(crypto.randomUUID());
      router.push(`/pedido/${data.order.code}`);
    } catch {
      setCheckoutError("Falha de conexão ao enviar pedido.");
      setSubmitting(false);
    }
  }

  async function handleLookupOrders(e: React.FormEvent) {
    e.preventDefault();
    setLookupLoading(true);
    setLookupSearched(true);
    try {
      const res = await fetch(
        `/api/orders/by-phone?slug=${encodeURIComponent(
          store.slug
        )}&phone=${encodeURIComponent(lookupPhone)}`
      );
      const data = await res.json();
      setLookupOrders(data.orders || []);
    } finally {
      setLookupLoading(false);
    }
  }

  function scrollToCategory(catId: string) {
    setActiveCategoryId(catId);
    const el = document.getElementById(`cat-${catId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const renderCartSummary = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-red-600" />
          <h2 className="font-bold text-slate-900">Sua sacola</h2>
          <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
            {totalCartItems}
          </span>
        </div>
        {cart.length > 0 && (
          <button
            onClick={() => {
              setCart([]);
              setAppliedCoupon(null);
              setDiscountCents(0);
            }}
            className="text-xs text-slate-400 hover:text-red-600 inline-flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpar
          </button>
        )}
      </div>

      {/* Fulfillment Toggle */}
      <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl my-3">
        <button
          type="button"
          onClick={() => setFulfillment("delivery")}
          disabled={!store.deliveryEnabled}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition ${
            fulfillment === "delivery"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Bike className="w-4 h-4" />
          Entrega
        </button>
        <button
          type="button"
          onClick={() => setFulfillment("pickup")}
          disabled={!store.pickupEnabled}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition ${
            fulfillment === "pickup"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Package className="w-4 h-4" />
          Retirada
        </button>
      </div>

      {cart.length === 0 ? (
        <div className="py-10 text-center text-slate-400">
          <ShoppingBag className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm font-medium text-slate-500">
            Sua sacola está vazia
          </p>
          <p className="text-xs mt-1">
            Escolha seus itens no cardápio ao lado.
          </p>
        </div>
      ) : (
        <>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.cartId} className="py-3 flex justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {item.product.name}
                  </p>
                  {item.selectedComplements.length > 0 && (
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                      {item.selectedComplements
                        .map((c) =>
                          c.quantity > 1 ? `${c.quantity}x ${c.name}` : c.name
                        )
                        .join(", ")}
                    </p>
                  )}
                  {item.notes && (
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      Obs: {item.notes}
                    </p>
                  )}
                  <p className="text-xs font-bold text-slate-700 mt-1">
                    {formatBRL(item.unitPriceCents * item.quantity)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 self-start">
                  <button
                    onClick={() => updateCartQty(item.cartId, -1)}
                    className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                    aria-label="Diminuir quantidade"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-bold w-5 text-center">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateCartQty(item.cartId, 1)}
                    className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                    aria-label="Aumentar quantidade"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Coupon Input */}
          <div className="mt-3 pt-3 border-t border-slate-100">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Cupom (ex: HOUSE10)"
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium uppercase focus:outline-none focus:border-red-500"
              />
              <button
                type="button"
                onClick={() => applyCoupon()}
                className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Aplicar
              </button>
            </div>
            {couponMessage && (
              <p
                className={`text-xs mt-1.5 font-medium ${
                  appliedCoupon ? "text-emerald-600" : "text-red-600"
                }`}
              >
                {couponMessage}
              </p>
            )}
          </div>

          {/* Totals */}
          <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatBRL(subtotalCents)}</span>
            </div>
            {fulfillment === "delivery" && (
              <div className="flex justify-between text-slate-600">
                <span>
                  Entrega ({selectedZone?.neighborhood || "selecione bairro"})
                </span>
                <span>{formatBRL(deliveryFeeCents)}</span>
              </div>
            )}
            {discountCents > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Desconto {appliedCoupon ? `(${appliedCoupon})` : ""}</span>
                <span>- {formatBRL(discountCents)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1.5">
              <span>Total</span>
              <span>{formatBRL(totalCents)}</span>
            </div>
          </div>

          {subtotalCents < minOrderCents && (
            <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
              Faltam{" "}
              <strong>{formatBRL(minOrderCents - subtotalCents)}</strong> para
              atingir o pedido mínimo ({formatBRL(minOrderCents)}).
            </p>
          )}

          <button
            type="button"
            disabled={!store.isOpen || subtotalCents < minOrderCents}
            onClick={() => {
              setShowMobileCart(false);
              setShowCheckout(true);
            }}
            className="mt-4 w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition shadow-sm"
          >
            {store.isOpen
              ? `Continuar para entrega · ${formatBRL(totalCents)}`
              : "Loja fechada no momento"}
          </button>
        </>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-24 lg:pb-12">
      {/* Cover */}
      <div className="relative h-44 sm:h-56 w-full bg-slate-900 overflow-hidden">
        {store.coverUrl && (
          <img
            src={store.coverUrl}
            alt={store.name}
            className="w-full h-full object-cover opacity-80"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/30" />

        {/* Top utility bar */}
        <div className="absolute top-4 left-0 right-0 max-w-7xl mx-auto px-4 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/50 backdrop-blur px-3 py-1 text-xs font-semibold text-white">
            <StoreIcon className="w-3.5 h-3.5 text-red-400" />
            {store.brandName} · Canal Próprio
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowOrdersModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-white shadow-sm"
            >
              <Receipt className="w-3.5 h-3.5 text-red-600" />
              Meus pedidos
            </button>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/90 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-900 shadow-sm"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-teal-400" />
              Painel / PDV
            </Link>
          </div>
        </div>
      </div>

      {/* Store Header Card */}
      <div className="max-w-7xl mx-auto px-4 -mt-12 relative z-10">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {store.logoUrl ? (
                <img
                  src={store.logoUrl}
                  alt={store.name}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white shadow-md shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-red-600 text-white font-black text-xl flex items-center justify-center">
                  H
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    {store.name}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      store.isOpen
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        store.isOpen ? "bg-emerald-500" : "bg-red-500"
                      }`}
                    />
                    {store.isOpen ? "Aberto agora" : "Fechado"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1.5">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {store.prepTimeMin}–{store.prepTimeMax} min
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {store.city}/{store.state}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                    Pagamento na entrega
                  </span>
                  <span>
                    Mínimo delivery:{" "}
                    <strong className="text-slate-700">
                      {formatBRL(store.minOrderDelivery)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowInfoModal(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <Info className="w-4 h-4 text-red-600" />
              Informações, horários e taxas
            </button>
          </div>

          {/* Active Coupons Banner */}
          {store.coupons.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2 overflow-x-auto no-scrollbar">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600 shrink-0">
                <Tag className="w-3.5 h-3.5" />
                Cupons:
              </span>
              {store.coupons.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setCouponInput(c.code);
                    if (cart.length > 0) applyCoupon(c.code);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 shrink-0"
                >
                  <span className="font-mono font-bold">{c.code}</span>
                  <span className="text-red-500">
                    {c.type === "PERCENT"
                      ? `${c.value}% OFF`
                      : c.type === "FIXED"
                      ? `${formatBRL(c.value)} OFF`
                      : "Frete Grátis"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Category Strip & Search */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 mt-5">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-1">
            {store.categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => scrollToCategory(cat.id)}
                className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition border ${
                  activeCategoryId === cat.id
                    ? "bg-red-600 text-white border-red-600 shadow-sm"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {cat.imageUrl && (
                  <img
                    src={cat.imageUrl}
                    alt=""
                    className="w-5 h-5 rounded-full object-cover"
                  />
                )}
                {cat.name}
              </button>
            ))}
          </div>

          <div className="relative sm:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar burger, combo, bebida..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs font-medium focus:bg-white focus:outline-none focus:border-red-500"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Desktop 2-Column Content */}
      <main className="max-w-7xl mx-auto px-4 mt-6 grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Product Catalog */}
        <div className="lg:col-span-8 space-y-8">
          {search && (
            <p className="text-xs font-medium text-slate-500">
              {totalSearchMatches} resultado(s) para &ldquo;{search}&rdquo;
            </p>
          )}

          {filteredCategories.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <p className="text-slate-600 font-semibold">
                Nenhum item encontrado para &ldquo;{search}&rdquo;.
              </p>
              <button
                onClick={() => setSearch("")}
                className="mt-3 text-xs font-bold text-red-600 hover:underline"
              >
                Ver todo o cardápio
              </button>
            </div>
          ) : (
            filteredCategories.map((cat) => (
              <section
                key={cat.id}
                id={`cat-${cat.id}`}
                className="scroll-mt-24"
              >
                <h2 className="text-lg font-extrabold text-slate-900 mb-3 flex items-center gap-2">
                  {cat.name}
                  <span className="text-xs font-semibold text-slate-400">
                    ({cat.products.length})
                  </span>
                </h2>
                <div className="grid sm:grid-cols-2 gap-3.5">
                  {cat.products.map((product) => {
                    const hasPromo =
                      product.promoPriceCents !== null &&
                      product.promoPriceCents < product.priceCents;
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => openProductModal(product)}
                        className="group text-left bg-white rounded-2xl border border-slate-200 p-4 hover:border-red-300 hover:shadow-md transition flex justify-between gap-3"
                      >
                        <div className="flex flex-col justify-between min-w-0">
                          <div>
                            <h3 className="font-bold text-slate-900 group-hover:text-red-600 transition line-clamp-1">
                              {product.name}
                            </h3>
                            <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                              {product.description}
                            </p>
                          </div>
                          <div className="mt-3 flex items-baseline gap-2">
                            <span className="text-sm font-extrabold text-slate-900">
                              {formatBRL(
                                product.promoPriceCents ?? product.priceCents
                              )}
                            </span>
                            {hasPromo && (
                              <span className="text-xs text-slate-400 line-through">
                                {formatBRL(product.priceCents)}
                              </span>
                            )}
                          </div>
                        </div>
                        {product.imageUrl && (
                          <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                            {hasPromo && (
                              <span className="absolute top-1 left-1 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                PROMO
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Right: Sticky Desktop Cart Sidebar */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-20">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            {renderCartSummary()}
          </div>
        </aside>
      </main>

      {/* Mobile Floating Cart Bar */}
      {totalCartItems > 0 && (
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-30">
          <button
            onClick={() => setShowMobileCart(true)}
            className="w-full rounded-2xl bg-red-600 text-white px-5 py-3.5 shadow-xl flex items-center justify-between font-bold"
          >
            <span className="inline-flex items-center gap-2 text-sm">
              <ShoppingBag className="w-5 h-5" />
              Ver sacola ({totalCartItems})
            </span>
            <span className="text-sm">{formatBRL(totalCents)}</span>
          </button>
        </div>
      )}

      {/* Mobile Cart Sheet */}
      {showMobileCart && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="bg-white w-full rounded-t-3xl p-5 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-end mb-2">
              <button
                onClick={() => setShowMobileCart(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-600"
                aria-label="Fechar sacola"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderCartSummary()}
          </div>
        </div>
      )}

      {/* Product Customization Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl h-full sm:h-auto sm:max-h-[90vh] sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl">
            <div className="relative h-48 sm:h-56 bg-slate-100 shrink-0">
              {selectedProduct.imageUrl && (
                <img
                  src={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  className="w-full h-full object-cover"
                />
              )}
              <button
                onClick={() => setSelectedProduct(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-slate-800 flex items-center justify-center shadow hover:bg-white"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-5">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {selectedProduct.name}
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {selectedProduct.description}
                </p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-lg font-extrabold text-red-600">
                    {formatBRL(
                      selectedProduct.promoPriceCents ??
                        selectedProduct.priceCents
                    )}
                  </span>
                  {selectedProduct.promoPriceCents !== null &&
                    selectedProduct.promoPriceCents <
                      selectedProduct.priceCents && (
                      <span className="text-xs text-slate-400 line-through">
                        {formatBRL(selectedProduct.priceCents)}
                      </span>
                    )}
                </div>
              </div>

              {/* Complement Groups */}
              {selectedProduct.complementLinks.map(({ group }) => {
                const isSingleRadio =
                  group.minSelect === 1 && group.maxSelect === 1;
                const groupSelectedCount = group.options.reduce(
                  (acc, o) => acc + (modalSelections[o.id] ?? 0),
                  0
                );
                return (
                  <div
                    key={group.id}
                    className="rounded-2xl border border-slate-200 overflow-hidden"
                  >
                    <div className="bg-slate-50 px-4 py-3 flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {group.name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {group.description ||
                            (isSingleRadio
                              ? "Escolha 1 opção"
                              : `Escolha até ${group.maxSelect}`)}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          group.minSelect > 0
                            ? groupSelectedCount >= group.minSelect
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-red-100 text-red-700"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {group.minSelect > 0
                          ? groupSelectedCount >= group.minSelect
                            ? "OK"
                            : "Obrigatório"
                          : "Opcional"}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {group.options.map((opt) => {
                        const qty = modalSelections[opt.id] ?? 0;
                        if (isSingleRadio) {
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => toggleRadioOption(group, opt.id)}
                              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50"
                            >
                              <div>
                                <p className="text-sm font-medium text-slate-800">
                                  {opt.name}
                                </p>
                                {opt.priceCents > 0 && (
                                  <p className="text-xs font-semibold text-red-600">
                                    + {formatBRL(opt.priceCents)}
                                  </p>
                                )}
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                                  qty > 0
                                    ? "border-red-600 bg-red-600 text-white"
                                    : "border-slate-300"
                                }`}
                              >
                                {qty > 0 && <Check className="w-3 h-3" />}
                              </span>
                            </button>
                          );
                        }

                        return (
                          <div
                            key={opt.id}
                            className="px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-sm font-medium text-slate-800">
                                {opt.name}
                              </p>
                              {opt.priceCents > 0 && (
                                <p className="text-xs font-semibold text-red-600">
                                  + {formatBRL(opt.priceCents)}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {qty > 0 && (
                                <button
                                  type="button"
                                  onClick={() => updateOptionQty(group, opt, -1)}
                                  className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-100"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {qty > 0 && (
                                <span className="text-xs font-bold w-4 text-center">
                                  {qty}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => updateOptionQty(group, opt, 1)}
                                className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-red-600 hover:bg-red-50"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Notes */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Alguma observação?
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {modalNotes.length}/255
                  </span>
                </div>
                <textarea
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value.slice(0, 255))}
                  rows={2}
                  placeholder="Ex.: tirar cebola, molho à parte..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:border-red-500"
                />
              </div>
            </div>

            {/* Sticky Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-white flex items-center gap-3">
              <div className="flex items-center border border-slate-200 rounded-xl">
                <button
                  type="button"
                  onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                  className="p-3 text-slate-600 hover:bg-slate-50"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-bold text-sm">
                  {modalQty}
                </span>
                <button
                  type="button"
                  onClick={() => setModalQty((q) => q + 1)}
                  className="p-3 text-slate-600 hover:bg-slate-50"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                disabled={!modalPricing.valid}
                onClick={addToCartFromModal}
                className="flex-1 rounded-xl bg-red-600 py-3.5 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:bg-slate-300 flex items-center justify-between"
              >
                <span>Adicionar</span>
                <span>{formatBRL(modalPricing.totalCents)}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal (Payment on Delivery) */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCheckoutSubmit}
            className="bg-white w-full sm:max-w-xl h-full sm:h-auto sm:max-h-[92vh] sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Finalizar pedido
                </h2>
                <p className="text-xs text-slate-500">
                  {fulfillment === "delivery" ? "Entrega" : "Retirada"} ·
                  Pagamento na entrega
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckout(false)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {checkoutError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                  {checkoutError}
                </div>
              )}

              {/* Customer Info */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Seus dados
                </h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    required
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Seu nome completo"
                    className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                  />
                  <input
                    required
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="WhatsApp com DDD (ex: 73999990000)"
                    className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              {/* Delivery Address */}
              {fulfillment === "delivery" && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Endereço de entrega
                  </h3>
                  <select
                    value={deliveryZoneId}
                    onChange={(e) => setDeliveryZoneId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-red-500"
                  >
                    {store.deliveryZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.neighborhood} — Taxa {formatBRL(z.feeCents)} (
                        {z.etaMin}–{z.etaMax} min)
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-3">
                    <input
                      required
                      type="text"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="Rua / Avenida"
                      className="col-span-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                    />
                    <input
                      required
                      type="text"
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                      placeholder="Número"
                      className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={complement}
                      onChange={(e) => setComplement(e.target.value)}
                      placeholder="Complemento (apto, casa...)"
                      className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                    />
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="Ponto de referência"
                      className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                    />
                  </div>
                </div>
              )}

              {/* Payment on Delivery */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pagamento na entrega
                </h3>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {store.paymentMethods.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethodId(pm.id)}
                      className={`p-3 rounded-xl border text-left text-xs font-bold transition flex items-center justify-between ${
                        paymentMethodId === pm.id
                          ? "border-red-600 bg-red-50 text-red-700"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{pm.name}</span>
                      {paymentMethodId === pm.id && (
                        <Check className="w-4 h-4 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>

                {selectedPaymentMethod?.acceptsChange && (
                  <div className="pt-1">
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Precisa de troco para quanto? (deixe vazio se não precisar)
                    </label>
                    <input
                      type="text"
                      value={changeForInput}
                      onChange={(e) => setChangeForInput(e.target.value)}
                      placeholder="Ex: 100,00"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:border-red-500"
                    />
                  </div>
                )}
              </div>

              {/* Order Notes */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  Observações do pedido
                </label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Ex.: tocar interfone 102, mandar guardanapos..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                />
              </div>

              {/* Final Summary */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal ({totalCartItems} itens)</span>
                  <span>{formatBRL(subtotalCents)}</span>
                </div>
                {fulfillment === "delivery" && (
                  <div className="flex justify-between text-slate-600">
                    <span>Taxa de entrega</span>
                    <span>{formatBRL(deliveryFeeCents)}</span>
                  </div>
                )}
                {discountCents > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Desconto ({appliedCoupon})</span>
                    <span>- {formatBRL(discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total a pagar na entrega</span>
                  <span>{formatBRL(totalCents)}</span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-white">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-red-600 py-3.5 text-sm font-bold text-white hover:bg-red-700 disabled:bg-slate-400 transition"
              >
                {submitting
                  ? "Enviando pedido para a cozinha..."
                  : `Confirmar pedido · ${formatBRL(totalCents)}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Store Info Modal */}
      {showInfoModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-extrabold text-slate-900">{store.name}</h2>
              <button
                onClick={() => setShowInfoModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-5 text-sm">
              <p className="text-slate-600">{store.description}</p>
              <div className="flex gap-2">
                {store.whatsapp && (
                  <a
                    href={`https://wa.me/${store.whatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp
                  </a>
                )}
                {store.instagram && (
                  <a
                    href={`https://instagram.com/${store.instagram}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-pink-600 py-2.5 text-xs font-bold text-white hover:bg-pink-700"
                  >
                    <Instagram className="w-4 h-4" />
                    @{store.instagram}
                  </a>
                )}
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Horários de funcionamento
                </h3>
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {store.openingHours.map((h) => (
                    <div
                      key={h.day}
                      className="px-3.5 py-2 flex justify-between text-xs"
                    >
                      <span className="font-semibold text-slate-700">
                        {h.day}
                      </span>
                      <span className="text-slate-600">
                        {h.active ? `${h.open} – ${h.close}` : "Fechado"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Bairros e taxas de entrega
                </h3>
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {store.deliveryZones.map((z) => (
                    <div
                      key={z.id}
                      className="px-3.5 py-2 flex justify-between text-xs"
                    >
                      <span className="font-medium text-slate-700">
                        {z.neighborhood} ({z.etaMin}–{z.etaMax} min)
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatBRL(z.feeCents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* My Orders Modal */}
      {showOrdersModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-extrabold text-slate-900">Meus pedidos</h2>
              <button
                onClick={() => setShowOrdersModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <form onSubmit={handleLookupOrders} className="flex gap-2">
                <input
                  type="tel"
                  required
                  value={lookupPhone}
                  onChange={(e) => setLookupPhone(e.target.value)}
                  placeholder="Digite seu WhatsApp com DDD"
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:border-red-500"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Buscar
                </button>
              </form>

              {lookupSearched && (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {lookupOrders.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6">
                      Nenhum pedido encontrado para este telefone.
                    </p>
                  ) : (
                    lookupOrders.map((o) => (
                      <Link
                        key={o.id}
                        href={`/pedido/${o.code}`}
                        className="block rounded-xl border border-slate-200 p-3 hover:border-red-300 hover:bg-red-50/30 transition"
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-sm text-slate-900">
                            {o.code}
                          </span>
                          <span className="text-xs font-bold text-red-600">
                            {ORDER_STATUS_LABELS[o.status] || o.status}
                          </span>
                        </div>
                        <div className="flex justify-between items-center mt-1 text-xs text-slate-500">
                          <span>
                            {new Date(o.createdAt).toLocaleString("pt-BR")}
                          </span>
                          <span className="font-bold text-slate-800">
                            {formatBRL(o.totalCents)}
                          </span>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
