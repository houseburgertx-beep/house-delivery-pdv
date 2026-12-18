"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  MapPin,
  X,
  Plus,
  Minus,
  Tag,
  Receipt,
  Check,
  Home,
  Percent,
  ArrowLeft,
  MessageSquare,
  Bike,
  Package,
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
  imageUrl?: string;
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeBottomTab, setActiveBottomTab] = useState<
    "home" | "promos" | "discount" | "orders"
  >("home");
  const [activeCategoryId, setActiveCategoryId] = useState(
    store.categories[0]?.id ?? ""
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [infoTab, setInfoTab] = useState<"sobre" | "horarios" | "taxas">("sobre");
  const [showPromosModal, setShowPromosModal] = useState(false);
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [showCartDrawer, setShowCartDrawer] = useState(false);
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

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedProduct(null);
        setShowInfoModal(false);
        setShowPromosModal(false);
        setShowCouponModal(false);
        setShowOrdersModal(false);
        setShowCheckout(false);
        setShowCartDrawer(false);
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

  const promoProducts = useMemo(
    () =>
      store.categories
        .flatMap((c) => c.products)
        .filter(
          (p) => p.promoPriceCents !== null && p.promoPriceCents < p.priceCents
        ),
    [store.categories]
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
    fulfillment === "delivery" ? store.minOrderDelivery : store.minOrderPickup;

  const totalCartItems = useMemo(
    () => cart.reduce((sum, i) => sum + i.quantity, 0),
    [cart]
  );

  function openProductModal(product: Product) {
    setSelectedProduct(product);
    setModalQty(1);
    setModalNotes("");
    const initial: Record<string, number> = {};
    for (const link of product.complementLinks) {
      if (
        link.group.minSelect === 1 &&
        link.group.maxSelect === 1 &&
        link.group.options[0]
      ) {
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
      const nextQty = Math.max(
        0,
        Math.min(option.maxQuantity, current + delta)
      );
      if (
        delta > 0 &&
        group.maxSelect > 0 &&
        currentGroupTotal >= group.maxSelect
      ) {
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
    if (!code) return;
    setCouponMessage("");
    if (cart.length === 0) {
      setCouponInput(code);
      setCouponMessage("Cupom salvo! Adicione itens na sacola para aplicar.");
      return;
    }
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
    if (
      fulfillment === "delivery" &&
      (!street.trim() || !number.trim() || !selectedZone)
    ) {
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

  const renderCartContent = () => (
    <div className="flex flex-col">
      <div className="flex items-center justify-between pb-3 border-b border-[#ededed]">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-[#E81416]" />
          <h3 className="font-semibold text-[15px] text-[#222222]">
            Sua sacola ({totalCartItems})
          </h3>
        </div>
        {cart.length > 0 && (
          <button
            onClick={() => {
              setCart([]);
              setAppliedCoupon(null);
              setDiscountCents(0);
            }}
            className="text-xs text-[#7a7a7a] hover:text-[#E81416] inline-flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpar
          </button>
        )}
      </div>

      {/* Delivery / Pickup Toggle */}
      <div className="grid grid-cols-2 gap-1 bg-[#f6f6f6] p-1 rounded-xl my-3">
        <button
          type="button"
          onClick={() => setFulfillment("delivery")}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
            fulfillment === "delivery"
              ? "bg-white text-[#222222] shadow-xs"
              : "text-[#7a7a7a]"
          }`}
        >
          <Bike className="w-4 h-4" />
          Entrega
        </button>
        <button
          type="button"
          onClick={() => setFulfillment("pickup")}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
            fulfillment === "pickup"
              ? "bg-white text-[#222222] shadow-xs"
              : "text-[#7a7a7a]"
          }`}
        >
          <Package className="w-4 h-4" />
          Retirada
        </button>
      </div>

      {cart.length === 0 ? (
        <div className="py-10 text-center text-[#7a7a7a]">
          <ShoppingBag className="w-9 h-9 mx-auto mb-2 opacity-30" />
          <p className="text-sm font-medium text-[#545454]">Sacola vazia</p>
          <p className="text-xs mt-1">Escolha os itens no cardápio.</p>
        </div>
      ) : (
        <>
          <div className="divide-y divide-[#ededed] max-h-64 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.cartId} className="py-3 flex justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#222222] truncate">
                    {item.product.name}
                  </p>
                  {item.selectedComplements.length > 0 && (
                    <p className="text-xs text-[#545454] mt-0.5 line-clamp-2">
                      {item.selectedComplements
                        .map((c) =>
                          c.quantity > 1 ? `${c.quantity}x ${c.name}` : c.name
                        )
                        .join(", ")}
                    </p>
                  )}
                  {item.notes && (
                    <p className="text-[11px] text-[#ff7d24] mt-0.5">
                      Obs: {item.notes}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-[#222222] mt-1">
                    {formatBRL(item.unitPriceCents * item.quantity)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 self-start">
                  <button
                    onClick={() => updateCartQty(item.cartId, -1)}
                    className="w-7 h-7 rounded-lg border border-[#E81416] flex items-center justify-center text-[#E81416]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-semibold w-5 text-center">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateCartQty(item.cartId, 1)}
                    className="w-7 h-7 rounded-lg border border-[#E81416] flex items-center justify-center text-[#E81416]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="mt-3 pt-3 border-t border-[#ededed] space-y-1.5 text-xs">
            <div className="flex justify-between text-[#545454]">
              <span>Subtotal</span>
              <span>{formatBRL(subtotalCents)}</span>
            </div>
            {fulfillment === "delivery" && (
              <div className="flex justify-between text-[#545454]">
                <span>Entrega ({selectedZone?.neighborhood || "Bairro"})</span>
                <span>{formatBRL(deliveryFeeCents)}</span>
              </div>
            )}
            {discountCents > 0 && (
              <div className="flex justify-between text-[#27a84c] font-semibold">
                <span>Desconto {appliedCoupon ? `(${appliedCoupon})` : ""}</span>
                <span>- {formatBRL(discountCents)}</span>
              </div>
            )}
            <div className="flex justify-between text-[15px] font-bold text-[#222222] pt-1.5">
              <span>Total</span>
              <span>{formatBRL(totalCents)}</span>
            </div>
          </div>

          {subtotalCents < minOrderCents && (
            <p className="mt-2.5 text-xs text-[#E81416] bg-red-50 border border-red-100 rounded-xl p-2.5">
              Faltam <strong>{formatBRL(minOrderCents - subtotalCents)}</strong>{" "}
              para o pedido mínimo ({formatBRL(minOrderCents)}).
            </p>
          )}

          <button
            type="button"
            disabled={!store.isOpen || subtotalCents < minOrderCents}
            onClick={() => {
              setShowCartDrawer(false);
              setShowCheckout(true);
            }}
            className="mt-4 w-full h-[48px] rounded-lg bg-[#E81416] hover:bg-[#c8131b] disabled:bg-[#c6c6c6] text-white text-sm font-semibold transition"
          >
            {store.isOpen
              ? `Continuar · ${formatBRL(totalCents)}`
              : "Estamos fechados"}
          </button>
        </>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#ffffff] pb-[84px]">
      {/* Exact Takeat 180px Cover Banner */}
      <div className="relative w-full h-[180px] bg-[#222222] overflow-hidden">
        {store.coverUrl && (
          <img
            src={store.coverUrl}
            alt={store.name}
            className="w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-black/20" />

        {/* Top-left subtle link to Painel/PDV */}
        <Link
          href="/delivery/orders"
          className="absolute top-[20px] left-[20px] inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-2 text-xs font-semibold text-[#222222] shadow-sm hover:bg-white"
        >
          <LayoutDashboard className="w-4 h-4 text-[#E81416]" />
          Painel / PDV
        </Link>

        {/* Exact Takeat 48x48 White Rounded Search Button */}
        <button
          type="button"
          onClick={() => setSearchOpen((v) => !v)}
          aria-label="Buscar no cardápio"
          className="absolute top-[20px] right-[20px] w-[48px] h-[48px] rounded-[10px] bg-white border border-[#ededed] shadow-sm flex items-center justify-center text-[#545454] hover:text-[#222222]"
        >
          <Search className="w-[22px] h-[22px]" />
        </button>
      </div>

      {/* Overlapping Rounded White Header Sheet (exact Takeat geometry) */}
      <div className="relative z-10 -mt-[24px] bg-white rounded-t-[24px] border-b border-[#ededed]">
        <div className="max-w-7xl mx-auto px-[20px] pt-4 pb-5">
          {/* Circular 84x84 Logo overlapping cover */}
          <div className="-mt-[62px] mb-3 flex items-end justify-between">
            <div className="w-[84px] h-[84px] rounded-full bg-white p-[3px] shadow-md overflow-hidden">
              {store.logoUrl ? (
                <img
                  src={store.logoUrl}
                  alt={store.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-[#E81416] text-white font-bold text-2xl flex items-center justify-center">
                  H
                </div>
              )}
            </div>
          </div>

          {/* Store Title */}
          <h1 className="text-[20px] leading-[26px] font-bold text-[#222222]">
            {store.name}
          </h1>

          {/* Status + Minimum + Informações Row */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                store.isOpen ? "text-[#27a84c]" : "text-[#E81416]"
              }`}
            >
              <span
                className={`w-[8px] h-[8px] rounded-full ${
                  store.isOpen ? "bg-[#27a84c]" : "bg-[#E81416]"
                }`}
              />
              {store.isOpen ? "Estamos abertos" : "Estamos fechados"}
            </span>

            <span className="text-[#7a7a7a]">
              Mínimo: {formatBRL(store.minOrderDelivery)}
            </span>

            <button
              type="button"
              onClick={() => setShowInfoModal(true)}
              className="font-semibold text-[#222222] underline underline-offset-2 hover:text-[#E81416]"
            >
              Informações
            </button>
          </div>

          {/* Location Row */}
          <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[#545454]">
            <MapPin className="w-4 h-4 text-[#222222] shrink-0" />
            <span className="uppercase">
              {store.city} - {store.state}
            </span>
          </div>

          {/* Expandable Search Input */}
          {searchOpen && (
            <div className="mt-4 relative">
              <Search className="w-4 h-4 text-[#7a7a7a] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar produto no cardápio..."
                className="w-full rounded-xl border border-[#c6c6c6] bg-[#f6f6f6] focus:bg-white pl-10 pr-9 py-2.5 text-sm text-[#222222] focus:outline-none focus:border-[#E81416]"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a7a7a]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area (Takeat Categories + Product Card-Rows + Desktop Cart Sidebar) */}
      <div className="max-w-7xl mx-auto px-[20px] pt-5 grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Horizontal Circular Categories Strip (exact Takeat style) */}
          {store.categories.length > 0 && (
            <div className="sticky top-0 z-20 bg-white/95 backdrop-blur py-2 -mx-[20px] px-[20px] border-b border-[#ededed]">
              <h2 className="text-[16px] font-bold text-[#222222] mb-2.5">
                Categorias
              </h2>
              <div className="flex items-start gap-3 overflow-x-auto no-scrollbar pb-1">
                {store.categories.map((cat) => {
                  const isActive = activeCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => scrollToCategory(cat.id)}
                      className="flex flex-col items-center w-[80px] shrink-0 group"
                    >
                      <div
                        className={`w-[55px] h-[55px] rounded-full overflow-hidden border-2 transition bg-[#f6f6f6] flex items-center justify-center ${
                          isActive
                            ? "border-[#E81416]"
                            : "border-transparent group-hover:border-[#c6c6c6]"
                        }`}
                      >
                        {cat.imageUrl ? (
                          <img
                            src={cat.imageUrl}
                            alt={cat.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-sm font-bold text-[#7a7a7a]">
                            {cat.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <span
                        className={`mt-1.5 text-[12px] leading-[16px] font-medium text-center w-full truncate ${
                          isActive ? "text-[#E81416] font-semibold" : "text-[#222222]"
                        }`}
                      >
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Empty State when user hasn't added products yet */}
          {store.categories.length === 0 ? (
            <div className="rounded-[12px] border border-[#ededed] bg-[#f6f6f6] p-10 text-center space-y-3">
              <p className="text-[16px] font-bold text-[#222222]">
                Cardápio zerado — pronto para você cadastrar seus produtos
              </p>
              <p className="text-sm text-[#545454] max-w-md mx-auto">
                Acesse o Painel → <strong>Cardápio</strong> para criar suas
                categorias, produtos, fotos, preços e complementos. Tudo o que
                você cadastrar aparece automaticamente aqui na vitrine.
              </p>
              <Link
                href="/delivery/orders?tab=menu"
                className="inline-flex items-center gap-2 rounded-lg bg-[#E81416] hover:bg-[#c8131b] text-white px-5 py-3 text-sm font-semibold"
              >
                <LayoutDashboard className="w-4 h-4" />
                Abrir Painel e Cadastrar Produtos
              </Link>
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="rounded-[12px] border border-[#ededed] p-10 text-center">
              <p className="text-sm font-semibold text-[#545454]">
                Nenhum produto encontrado para &ldquo;{search}&rdquo;.
              </p>
              <button
                onClick={() => setSearch("")}
                className="mt-2 text-xs font-semibold text-[#E81416] hover:underline"
              >
                Limpar busca
              </button>
            </div>
          ) : (
            filteredCategories.map((cat) => (
              <section
                key={cat.id}
                id={`cat-${cat.id}`}
                className="scroll-mt-32 space-y-3"
              >
                <h2 className="text-[18px] leading-[24px] font-bold text-[#222222]">
                  {cat.name}
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {cat.products.map((product) => {
                    const hasPromo =
                      product.promoPriceCents !== null &&
                      product.promoPriceCents < product.priceCents;
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => openProductModal(product)}
                        className="w-full min-h-[118px] rounded-[12px] border border-[#ededed] bg-white p-[8px] hover:border-[#c6c6c6] hover:shadow-xs transition text-left flex items-center justify-between gap-[12px]"
                      >
                        <div className="flex-1 h-[100px] flex flex-col justify-between min-w-0 pl-1">
                          <div className="flex flex-col gap-1">
                            <h3 className="text-[14px] leading-[20px] font-semibold text-[#222222] line-clamp-1">
                              {product.name}
                            </h3>
                            <p className="text-[13px] leading-[18px] text-[#545454] line-clamp-2">
                              {product.description}
                            </p>
                          </div>
                          <div className="flex items-baseline gap-2">
                            <span className="text-[14px] leading-[20px] font-semibold text-[#222222]">
                              {formatBRL(
                                product.promoPriceCents ?? product.priceCents
                              )}
                            </span>
                            {hasPromo && (
                              <span className="text-[12px] text-[#7a7a7a] line-through">
                                {formatBRL(product.priceCents)}
                              </span>
                            )}
                          </div>
                        </div>

                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-[100px] h-[100px] rounded-[8px] object-cover shrink-0 bg-[#f6f6f6]"
                          />
                        ) : (
                          <div className="w-[100px] h-[100px] rounded-[8px] bg-[#f6f6f6] flex items-center justify-center text-xs font-semibold text-[#7a7a7a] shrink-0">
                            Sem foto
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

        {/* Desktop Sticky Cart Sidebar */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-6">
          <div className="rounded-[12px] border border-[#ededed] bg-white p-5 shadow-xs">
            {renderCartContent()}
          </div>
        </aside>
      </div>

      {/* Mobile Floating Cart Bar above Takeat Bottom Nav */}
      {totalCartItems > 0 && (
        <div className="lg:hidden fixed bottom-[72px] left-4 right-4 z-30">
          <button
            type="button"
            onClick={() => setShowCartDrawer(true)}
            className="w-full h-[48px] rounded-lg bg-[#E81416] text-white px-4 shadow-lg flex items-center justify-between text-sm font-semibold"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              Ver sacola ({totalCartItems})
            </span>
            <span>{formatBRL(totalCents)}</span>
          </button>
        </div>
      )}

      {/* Exact Takeat Fixed 64px Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 h-[64px] bg-white border-t border-[#ededed] flex items-center justify-evenly">
        <button
          type="button"
          onClick={() => {
            setActiveBottomTab("home");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[12px] font-medium ${
            activeBottomTab === "home" ? "text-[#E81416]" : "text-[#545454]"
          }`}
        >
          <Home className="w-[22px] h-[22px]" />
          <span>Início</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveBottomTab("promos");
            setShowPromosModal(true);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[12px] font-medium ${
            activeBottomTab === "promos" ? "text-[#E81416]" : "text-[#545454]"
          }`}
        >
          <Percent className="w-[22px] h-[22px]" />
          <span>Promoções</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveBottomTab("discount");
            setShowCouponModal(true);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[12px] font-medium ${
            activeBottomTab === "discount" ? "text-[#E81416]" : "text-[#545454]"
          }`}
        >
          <Tag className="w-[22px] h-[22px]" />
          <span>Desconto</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveBottomTab("orders");
            setShowOrdersModal(true);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[12px] font-medium ${
            activeBottomTab === "orders" ? "text-[#E81416]" : "text-[#545454]"
          }`}
        >
          <Receipt className="w-[22px] h-[22px]" />
          <span>Pedidos</span>
        </button>
      </nav>

      {/* Mobile Cart Sheet */}
      {showCartDrawer && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="bg-white w-full rounded-t-[24px] p-5 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-end mb-1">
              <button
                onClick={() => setShowCartDrawer(false)}
                className="p-1.5 rounded-full bg-[#f6f6f6] text-[#545454]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderCartContent()}
          </div>
        </div>
      )}

      {/* Exact Takeat Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-[540px] h-full sm:h-[92vh] sm:rounded-[24px] overflow-hidden flex flex-col shadow-2xl relative">
            <div className="flex-1 overflow-y-auto">
              {/* Hero Image 330px + Floating Back Button */}
              <div className="relative w-full h-[290px] sm:h-[310px] bg-[#f6f6f6]">
                {selectedProduct.imageUrl ? (
                  <img
                    src={selectedProduct.imageUrl}
                    alt={selectedProduct.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#7a7a7a] text-sm">
                    Sem imagem
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="absolute top-[12px] left-[12px] w-[42px] h-[42px] rounded-lg bg-white border border-[#ededed] shadow flex items-center justify-center text-[#E81416]"
                  aria-label="Voltar"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              </div>

              {/* Overlapping White Content Sheet (-mt-12 rounded-t-[24px]) */}
              <div className="relative -mt-[40px] bg-white rounded-t-[24px] px-4 pt-5 pb-6 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-[18px] font-semibold text-[#222222]">
                    {selectedProduct.name}
                  </h2>
                  {selectedProduct.description && (
                    <p className="text-[14px] text-[#545454] whitespace-pre-line">
                      {selectedProduct.description}
                    </p>
                  )}
                  <p className="text-[16px] font-semibold text-[#222222] pt-1">
                    {formatBRL(
                      selectedProduct.promoPriceCents ??
                        selectedProduct.priceCents
                    )}
                  </p>
                </div>

                {/* Complement Groups (exact Takeat #f6f6f6 header + #E81416 pill) */}
                {selectedProduct.complementLinks.map(({ group }) => {
                  const isSingleRadio =
                    group.minSelect === 1 && group.maxSelect === 1;
                  const groupSelected = group.options.reduce(
                    (acc, o) => acc + (modalSelections[o.id] ?? 0),
                    0
                  );
                  return (
                    <div key={group.id}>
                      <div className="bg-[#f6f6f6] rounded-xl px-4 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-[14px] font-semibold text-[#222222]">
                            {group.name}
                          </h3>
                          <p className="text-[13px] text-[#545454]">
                            {isSingleRadio
                              ? "Escolha 1 opção"
                              : `Escolha até ${group.maxSelect} opções`}
                          </p>
                        </div>
                        {group.minSelect > 0 && (
                          <span
                            className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold text-white ${
                              groupSelected >= group.minSelect
                                ? "bg-[#27a84c]"
                                : "bg-[#E81416]"
                            }`}
                          >
                            {groupSelected >= group.minSelect
                              ? "OK"
                              : "Obrigatório"}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 space-y-2">
                        {group.options.map((opt) => {
                          const qty = modalSelections[opt.id] ?? 0;
                          if (isSingleRadio) {
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => toggleRadioOption(group, opt.id)}
                                className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-[#f6f6f6] text-left gap-3"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  {opt.imageUrl && (
                                    <img
                                      src={opt.imageUrl}
                                      alt={opt.name}
                                      className="w-[48px] h-[48px] rounded-lg object-cover shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-[14px] font-medium text-[#222222]">
                                      {opt.name}
                                    </p>
                                    {opt.priceCents > 0 && (
                                      <p className="text-[13px] font-semibold text-[#222222]">
                                        + {formatBRL(opt.priceCents)}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <span
                                  className={`w-[20px] h-[20px] rounded-full border-2 flex items-center justify-center shrink-0 ${
                                    qty > 0
                                      ? "border-[#E81416] bg-[#E81416] text-white"
                                      : "border-[#7a7a7a]"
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
                              className="flex items-center justify-between p-2 rounded-lg gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {opt.imageUrl && (
                                  <img
                                    src={opt.imageUrl}
                                    alt={opt.name}
                                    className="w-[48px] h-[48px] rounded-lg object-cover shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className="text-[14px] font-medium text-[#222222]">
                                    {opt.name}
                                  </p>
                                  {opt.priceCents > 0 && (
                                    <p className="text-[13px] font-semibold text-[#222222]">
                                      + {formatBRL(opt.priceCents)}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {qty > 0 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateOptionQty(group, opt, -1)
                                      }
                                      className="w-[28px] h-[28px] rounded-full border border-[#E81416] text-[#E81416] flex items-center justify-center"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="text-sm font-semibold w-4 text-center">
                                      {qty}
                                    </span>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => updateOptionQty(group, opt, 1)}
                                  className="w-[28px] h-[28px] rounded-full bg-[#E81416] text-white flex items-center justify-center hover:bg-[#c8131b]"
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Observation Section (exact Takeat icon + 118px textarea + 0/255) */}
                <div className="pt-2">
                  <label className="flex items-center gap-1.5 text-[14px] font-medium text-[#222222]">
                    <MessageSquare className="w-4 h-4 text-[#E81416]" />
                    Quer fazer alguma observação?
                  </label>
                  <textarea
                    value={modalNotes}
                    onChange={(e) =>
                      setModalNotes(e.target.value.slice(0, 255))
                    }
                    placeholder="Ex: Retirar item X"
                    className="w-full h-[100px] mt-2 rounded-lg border border-[#c6c6c6] p-3 text-sm text-[#222222] focus:outline-none focus:border-[#E81416]"
                  />
                  <p className="text-right text-[12px] text-[#545454]">
                    {modalNotes.length}/255
                  </p>
                </div>
              </div>
            </div>

            {/* Exact Takeat Sticky Footer (130x48 stepper + 48px #E81416 CTA) */}
            <div className="shrink-0 bg-white border-t border-[#ededed] px-4 py-3 flex items-center gap-3">
              <div className="w-[130px] h-[48px] rounded-lg border border-[#E81416] flex items-center justify-between px-2">
                <button
                  type="button"
                  onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                  className={`p-1 ${
                    modalQty <= 1 ? "text-[#c6c6c6]" : "text-[#E81416]"
                  }`}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-[16px] font-semibold text-[#222222]">
                  {modalQty}
                </span>
                <button
                  type="button"
                  onClick={() => setModalQty((q) => q + 1)}
                  className="p-1 text-[#E81416]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                disabled={!modalPricing.valid}
                onClick={addToCartFromModal}
                className="flex-1 h-[48px] rounded-lg bg-[#E81416] hover:bg-[#c8131b] disabled:bg-[#c6c6c6] text-white text-[14px] font-semibold px-4 flex items-center justify-between transition"
              >
                <span>Adicionar</span>
                <span>{formatBRL(modalPricing.totalCents)}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal (Pagamento na Entrega) */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center sm:p-4">
          <form
            onSubmit={handleCheckoutSubmit}
            className="bg-white w-full sm:max-w-xl h-full sm:h-auto sm:max-h-[92vh] sm:rounded-[24px] overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[#ededed] flex items-center justify-between">
              <div>
                <h2 className="text-[17px] font-bold text-[#222222]">
                  Finalizar pedido
                </h2>
                <p className="text-xs text-[#545454]">
                  {fulfillment === "delivery" ? "Entrega" : "Retirada"} ·
                  Pagamento na entrega
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckout(false)}
                className="p-2 rounded-full hover:bg-[#f6f6f6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {checkoutError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-[#E81416]">
                  {checkoutError}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="rounded-lg border border-[#c6c6c6] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#E81416]"
                />
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="WhatsApp com DDD"
                  className="rounded-lg border border-[#c6c6c6] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#E81416]"
                />
              </div>

              {fulfillment === "delivery" && (
                <div className="space-y-3">
                  <select
                    value={deliveryZoneId}
                    onChange={(e) => setDeliveryZoneId(e.target.value)}
                    className="w-full rounded-lg border border-[#c6c6c6] px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-[#E81416]"
                  >
                    {store.deliveryZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.neighborhood} — Taxa {formatBRL(z.feeCents)}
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
                      className="col-span-2 rounded-lg border border-[#c6c6c6] px-3.5 py-2.5 text-sm"
                    />
                    <input
                      required
                      type="text"
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                      placeholder="Número"
                      className="rounded-lg border border-[#c6c6c6] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={complement}
                      onChange={(e) => setComplement(e.target.value)}
                      placeholder="Complemento"
                      className="rounded-lg border border-[#c6c6c6] px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="Ponto de referência"
                      className="rounded-lg border border-[#c6c6c6] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase text-[#545454]">
                  Pagamento na entrega
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {store.paymentMethods.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethodId(pm.id)}
                      className={`p-3 rounded-lg border text-left text-xs font-semibold flex items-center justify-between ${
                        paymentMethodId === pm.id
                          ? "border-[#E81416] bg-red-50 text-[#E81416]"
                          : "border-[#ededed] text-[#222222]"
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
                  <input
                    type="text"
                    value={changeForInput}
                    onChange={(e) => setChangeForInput(e.target.value)}
                    placeholder="Troco para quanto? (ex: 100,00)"
                    className="w-full rounded-lg border border-[#c6c6c6] px-3.5 py-2 text-sm"
                  />
                )}
              </div>

              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Observações do pedido (opcional)"
                className="w-full rounded-lg border border-[#c6c6c6] px-3.5 py-2.5 text-sm"
              />

              <div className="rounded-xl bg-[#f6f6f6] p-4 space-y-1.5 text-xs">
                <div className="flex justify-between text-[#545454]">
                  <span>Subtotal</span>
                  <span>{formatBRL(subtotalCents)}</span>
                </div>
                {fulfillment === "delivery" && (
                  <div className="flex justify-between text-[#545454]">
                    <span>Taxa de entrega</span>
                    <span>{formatBRL(deliveryFeeCents)}</span>
                  </div>
                )}
                {discountCents > 0 && (
                  <div className="flex justify-between text-[#27a84c] font-semibold">
                    <span>Desconto</span>
                    <span>- {formatBRL(discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[16px] font-bold text-[#222222] pt-2 border-t border-[#ededed]">
                  <span>Total na entrega</span>
                  <span>{formatBRL(totalCents)}</span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[#ededed]">
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-[48px] rounded-lg bg-[#E81416] hover:bg-[#c8131b] disabled:bg-[#c6c6c6] text-white text-sm font-semibold"
              >
                {submitting
                  ? "Enviando pedido..."
                  : `Confirmar pedido · ${formatBRL(totalCents)}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Store Info Bottom Sheet (Sobre / Horários / Taxas) */}
      {showInfoModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-[24px] sm:rounded-[24px] overflow-hidden shadow-2xl max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-[#ededed] flex items-center justify-between">
              <h2 className="font-bold text-[#222222]">{store.name}</h2>
              <button
                onClick={() => setShowInfoModal(false)}
                className="p-1.5 rounded-full hover:bg-[#f6f6f6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 border-b border-[#ededed] text-xs font-semibold">
              {(["sobre", "horarios", "taxas"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setInfoTab(t)}
                  className={`py-3 border-b-2 ${
                    infoTab === t
                      ? "border-[#E81416] text-[#E81416]"
                      : "border-transparent text-[#545454]"
                  }`}
                >
                  {t === "sobre"
                    ? "Sobre"
                    : t === "horarios"
                    ? "Horários"
                    : "Taxas"}
                </button>
              ))}
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-sm">
              {infoTab === "sobre" && (
                <>
                  <p className="text-[#545454]">{store.description}</p>
                  <div className="flex gap-2">
                    {store.whatsapp && (
                      <a
                        href={`https://wa.me/${store.whatsapp}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#27a84c] py-2.5 text-xs font-semibold text-white"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Fale com a loja
                      </a>
                    )}
                    {store.instagram && (
                      <a
                        href={`https://instagram.com/${store.instagram}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#E81416] py-2.5 text-xs font-semibold text-white"
                      >
                        <Instagram className="w-4 h-4" />
                        Siga-nos
                      </a>
                    )}
                  </div>
                </>
              )}
              {infoTab === "horarios" && (
                <div className="divide-y divide-[#ededed]">
                  {store.openingHours.map((h) => (
                    <div
                      key={h.day}
                      className="py-2.5 flex justify-between text-xs"
                    >
                      <span className="font-semibold text-[#222222]">
                        {h.day}
                      </span>
                      <span className="text-[#545454]">
                        {h.active ? `${h.open} – ${h.close}` : "Fechado"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {infoTab === "taxas" && (
                <div className="divide-y divide-[#ededed]">
                  {store.deliveryZones.map((z) => (
                    <div
                      key={z.id}
                      className="py-2.5 flex justify-between text-xs"
                    >
                      <span className="text-[#222222] font-medium">
                        {z.neighborhood}
                      </span>
                      <span className="font-semibold text-[#222222]">
                        {formatBRL(z.feeCents)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Promoções Sheet */}
      {showPromosModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-[#222222]">Promoções</h2>
              <button onClick={() => setShowPromosModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {promoProducts.length === 0 ? (
              <p className="text-sm text-[#545454] py-6 text-center">
                Nenhuma promoção disponível no momento.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {promoProducts.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setShowPromosModal(false);
                      openProductModal(p);
                    }}
                    className="w-full p-3 rounded-xl border border-[#ededed] flex items-center justify-between text-left"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#222222]">
                        {p.name}
                      </p>
                      <p className="text-xs text-[#E81416] font-semibold">
                        {formatBRL(p.promoPriceCents ?? p.priceCents)}{" "}
                        <span className="line-through text-[#7a7a7a] font-normal">
                          {formatBRL(p.priceCents)}
                        </span>
                      </p>
                    </div>
                    <Plus className="w-4 h-4 text-[#E81416]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Desconto / Cupom Sheet */}
      {showCouponModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-[#222222]">Cupom de desconto</h2>
              <button onClick={() => setShowCouponModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Digite o código do cupom"
                className="flex-1 rounded-lg border border-[#c6c6c6] px-3 py-2.5 text-sm uppercase"
              />
              <button
                type="button"
                onClick={() => applyCoupon()}
                className="rounded-lg bg-[#E81416] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Aplicar
              </button>
            </div>
            {couponMessage && (
              <p className="text-xs font-semibold text-[#E81416]">
                {couponMessage}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Pedidos Sheet */}
      {showOrdersModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-[#222222]">Meus pedidos</h2>
              <button onClick={() => setShowOrdersModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleLookupOrders} className="flex gap-2">
              <input
                type="tel"
                required
                value={lookupPhone}
                onChange={(e) => setLookupPhone(e.target.value)}
                placeholder="Digite seu WhatsApp com DDD"
                className="flex-1 rounded-lg border border-[#c6c6c6] px-3 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="rounded-lg bg-[#E81416] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Buscar
              </button>
            </form>
            {lookupSearched && (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {lookupOrders.length === 0 ? (
                  <p className="text-xs text-[#7a7a7a] text-center py-6">
                    Nenhum pedido encontrado.
                  </p>
                ) : (
                  lookupOrders.map((o) => (
                    <Link
                      key={o.id}
                      href={`/pedido/${o.code}`}
                      className="block rounded-xl border border-[#ededed] p-3 hover:border-[#E81416]"
                    >
                      <div className="flex justify-between text-sm font-semibold">
                        <span>{o.code}</span>
                        <span className="text-[#E81416]">
                          {ORDER_STATUS_LABELS[o.status] || o.status}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-[#545454] mt-1">
                        <span>
                          {new Date(o.createdAt).toLocaleString("pt-BR")}
                        </span>
                        <span className="font-semibold">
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
      )}
    </div>
  );
}
