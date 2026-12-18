"use client";

import React, { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  FolderPlus,
  PackagePlus,
  Layers,
  X,
} from "lucide-react";
import { formatBRL } from "@/lib/format";

interface CategoryItem {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
  _count?: { products: number };
}

interface ProductItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  imageUrl: string;
  priceCents: number;
  promoPriceCents: number | null;
  isAvailable: boolean;
  takeatProductId: number | null;
  externalCode: string | null;
  category: { name: string };
  complementLinks?: Array<{ groupId: string }>;
}

interface ComplementGroupItem {
  id: string;
  name: string;
  description: string;
  minSelect: number;
  maxSelect: number;
  options: Array<{
    id: string;
    name: string;
    priceCents: number;
    maxQuantity: number;
    imageUrl: string;
  }>;
  _count?: { products: number };
}

export function MenuManager({
  slug,
  onChanged,
  onToast,
}: {
  slug: string;
  onChanged: () => void;
  onToast: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<"products" | "categories" | "complements">(
    "products"
  );
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [groups, setGroups] = useState<ComplementGroupItem[]>([]);

  // Category Form
  const [catName, setCatName] = useState("");
  const [catImg, setCatImg] = useState("");

  // Product Form
  const [showProdForm, setShowProdForm] = useState(false);
  const [prodCategoryId, setProdCategoryId] = useState("");
  const [prodName, setProdName] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodImg, setProdImg] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodPromo, setProdPromo] = useState("");
  const [prodTakeatId, setProdTakeatId] = useState("");
  const [prodExtCode, setProdExtCode] = useState("");
  const [prodGroupIds, setProdGroupIds] = useState<string[]>([]);

  // Complement Group Form
  const [groupName, setGroupName] = useState("");
  const [groupMin, setGroupMin] = useState("0");
  const [groupMax, setGroupMax] = useState("1");
  const [draftOptions, setDraftOptions] = useState<
    Array<{ name: string; price: string; maxQuantity: string }>
  >([{ name: "", price: "0", maxQuantity: "1" }]);

  async function loadMenuData() {
    const [catRes, prodRes, compRes] = await Promise.all([
      fetch(`/api/admin/categories?slug=${slug}`, { cache: "no-store" }),
      fetch(`/api/admin/products?slug=${slug}`, { cache: "no-store" }),
      fetch(`/api/admin/complements?slug=${slug}`, { cache: "no-store" }),
    ]);
    if (catRes.ok) {
      const d = await catRes.json();
      setCategories(d.categories || []);
      if (!prodCategoryId && d.categories?.[0]?.id) {
        setProdCategoryId(d.categories[0].id);
      }
    }
    if (prodRes.ok) {
      const d = await prodRes.json();
      setProducts(d.products || []);
    }
    if (compRes.ok) {
      const d = await compRes.json();
      setGroups(d.groups || []);
    }
  }

  useEffect(() => {
    loadMenuData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeSlug: slug,
        name: catName,
        imageUrl: catImg,
      }),
    });
    if (res.ok) {
      setCatName("");
      setCatImg("");
      onToast("Categoria criada!");
      await loadMenuData();
      onChanged();
    } else {
      const d = await res.json();
      onToast(d.error || "Erro ao criar categoria.");
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!prodCategoryId) {
      onToast("Crie e selecione uma categoria primeiro.");
      return;
    }
    const priceCents = Math.round(
      parseFloat(prodPrice.replace(",", ".") || "0") * 100
    );
    const promoCents = prodPromo.trim()
      ? Math.round(parseFloat(prodPromo.replace(",", ".")) * 100)
      : null;

    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeSlug: slug,
        categoryId: prodCategoryId,
        name: prodName,
        description: prodDesc,
        imageUrl: prodImg,
        priceCents,
        promoPriceCents: promoCents && promoCents > 0 ? promoCents : null,
        takeatProductId: prodTakeatId.trim() ? Number(prodTakeatId) : null,
        externalCode: prodExtCode.trim() || null,
        complementGroupIds: prodGroupIds,
      }),
    });
    if (res.ok) {
      setProdName("");
      setProdDesc("");
      setProdImg("");
      setProdPrice("");
      setProdPromo("");
      setProdTakeatId("");
      setProdExtCode("");
      setProdGroupIds([]);
      setShowProdForm(false);
      onToast("Produto cadastrado!");
      await loadMenuData();
      onChanged();
    } else {
      const d = await res.json();
      onToast(d.error || "Erro ao cadastrar produto.");
    }
  }

  async function handleCreateComplementGroup(e: React.FormEvent) {
    e.preventDefault();
    const validOptions = draftOptions
      .filter((o) => o.name.trim())
      .map((o) => ({
        name: o.name.trim(),
        priceCents: Math.round(
          parseFloat(o.price.replace(",", ".") || "0") * 100
        ),
        maxQuantity: Math.max(1, Number(o.maxQuantity) || 1),
        imageUrl: "",
      }));

    const res = await fetch("/api/admin/complements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeSlug: slug,
        name: groupName,
        minSelect: Math.max(0, Number(groupMin) || 0),
        maxSelect: Math.max(1, Number(groupMax) || 1),
        options: validOptions,
      }),
    });

    if (res.ok) {
      setGroupName("");
      setGroupMin("0");
      setGroupMax("1");
      setDraftOptions([{ name: "", price: "0", maxQuantity: "1" }]);
      onToast("Grupo de complementos criado!");
      await loadMenuData();
      onChanged();
    } else {
      const d = await res.json();
      onToast(d.error || "Erro ao criar grupo.");
    }
  }

  async function patchProduct(id: string, patch: Record<string, unknown>) {
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      onToast("Produto atualizado!");
      await loadMenuData();
      onChanged();
    }
  }

  async function deleteProduct(id: string) {
    if (!window.confirm("Excluir este produto?")) return;
    await fetch(`/api/admin/products?id=${id}`, { method: "DELETE" });
    onToast("Produto excluído.");
    await loadMenuData();
    onChanged();
  }

  return (
    <div className="space-y-4">
      {/* Sub-tabs igual Takeat /register/menu */}
      <div className="bg-white rounded-xl border border-[#ededed] p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSubTab("products")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              subTab === "products"
                ? "bg-[#2ec9b7] text-white"
                : "text-[#545454] hover:bg-[#f6f6f6]"
            }`}
          >
            <PackagePlus className="w-4 h-4" />
            Produtos ({products.length})
          </button>
          <button
            onClick={() => setSubTab("categories")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              subTab === "categories"
                ? "bg-[#2ec9b7] text-white"
                : "text-[#545454] hover:bg-[#f6f6f6]"
            }`}
          >
            <FolderPlus className="w-4 h-4" />
            Categorias ({categories.length})
          </button>
          <button
            onClick={() => setSubTab("complements")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              subTab === "complements"
                ? "bg-[#2ec9b7] text-white"
                : "text-[#545454] hover:bg-[#f6f6f6]"
            }`}
          >
            <Layers className="w-4 h-4" />
            Complementos ({groups.length})
          </button>
        </div>

        {subTab === "products" && (
          <button
            onClick={() => {
              if (categories.length === 0) {
                setSubTab("categories");
                onToast("Crie sua primeira categoria antes de adicionar produtos.");
              } else {
                setShowProdForm(true);
              }
            }}
            className="rounded-lg bg-[#2ec9b7] hover:bg-teal-600 text-white px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Novo Produto
          </button>
        )}
      </div>

      {/* PRODUTOS TAB */}
      {subTab === "products" && (
        <div className="bg-white rounded-xl border border-[#ededed] p-5 space-y-4">
          {products.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-[#222222]">
                Nenhum produto cadastrado ainda
              </p>
              <p className="text-xs text-[#7a7a7a]">
                1) Crie suas categorias na aba <strong>Categorias</strong> → 2)
                Cadastre seus produtos e vincule o <strong>Takeat Product ID</strong>{" "}
                ou <strong>Código PDV</strong>.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#f6f6f6] text-[#545454] uppercase">
                  <tr>
                    <th className="p-3">Produto</th>
                    <th className="p-3">Categoria</th>
                    <th className="p-3">Preço</th>
                    <th className="p-3">Promoção</th>
                    <th className="p-3">Takeat ID</th>
                    <th className="p-3">Código PDV</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ededed]">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-[#f6f6f6]/50">
                      <td className="p-3 flex items-center gap-2.5">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt=""
                            className="w-10 h-10 rounded-lg object-cover bg-[#f6f6f6]"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-[#f6f6f6]" />
                        )}
                        <div>
                          <p className="font-semibold text-[#222222]">{p.name}</p>
                          <p className="text-[11px] text-[#7a7a7a] line-clamp-1 max-w-xs">
                            {p.description}
                          </p>
                        </div>
                      </td>
                      <td className="p-3 text-[#545454]">{p.category.name}</td>
                      <td className="p-3 font-semibold">
                        {formatBRL(p.priceCents)}
                      </td>
                      <td className="p-3 text-[#E81416] font-semibold">
                        {p.promoPriceCents ? formatBRL(p.promoPriceCents) : "—"}
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          defaultValue={p.takeatProductId ?? ""}
                          onBlur={(e) =>
                            patchProduct(p.id, {
                              takeatProductId: e.target.value
                                ? Number(e.target.value)
                                : null,
                            })
                          }
                          className="w-24 rounded-lg border border-[#ededed] px-2 py-1 font-mono"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          defaultValue={p.externalCode ?? ""}
                          onBlur={(e) =>
                            patchProduct(p.id, {
                              externalCode: e.target.value.trim() || null,
                            })
                          }
                          className="w-24 rounded-lg border border-[#ededed] px-2 py-1 font-mono"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() =>
                            patchProduct(p.id, { isAvailable: !p.isAvailable })
                          }
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            p.isAvailable
                              ? "bg-emerald-100 text-[#27a84c]"
                              : "bg-slate-200 text-[#545454]"
                          }`}
                        >
                          {p.isAvailable ? "Ativo" : "Pausado"}
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => deleteProduct(p.id)}
                          className="p-1.5 text-[#7a7a7a] hover:text-[#E81416]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CATEGORIAS TAB */}
      {subTab === "categories" && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleCreateCategory}
            className="lg:col-span-4 bg-white rounded-xl border border-[#ededed] p-5 space-y-3"
          >
            <h3 className="font-bold text-sm text-[#222222]">Nova categoria</h3>
            <input
              required
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Nome (ex: Burgers, Combos, Bebidas)"
              className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm"
            />
            <input
              type="url"
              value={catImg}
              onChange={(e) => setCatImg(e.target.value)}
              placeholder="URL da foto circular (opcional)"
              className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-[#2ec9b7] hover:bg-teal-600 py-2.5 text-sm font-semibold text-white"
            >
              Salvar categoria
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-xl border border-[#ededed] p-5">
            <h3 className="font-bold text-sm text-[#222222] mb-3">
              Categorias cadastradas
            </h3>
            {categories.length === 0 ? (
              <p className="text-xs text-[#7a7a7a] py-6 text-center">
                Nenhuma categoria criada ainda.
              </p>
            ) : (
              <div className="divide-y divide-[#ededed]">
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      {c.imageUrl ? (
                        <img
                          src={c.imageUrl}
                          alt=""
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#f6f6f6] flex items-center justify-center text-xs font-bold text-[#7a7a7a]">
                          {c.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="font-semibold text-sm text-[#222222]">
                          {c.name}
                        </p>
                        <p className="text-xs text-[#7a7a7a]">
                          {c._count?.products ?? 0} produto(s)
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        if (!window.confirm(`Excluir categoria "${c.name}"?`))
                          return;
                        await fetch(`/api/admin/categories?id=${c.id}`, {
                          method: "DELETE",
                        });
                        onToast("Categoria excluída.");
                        await loadMenuData();
                        onChanged();
                      }}
                      className="p-1.5 text-[#7a7a7a] hover:text-[#E81416]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* COMPLEMENTOS TAB */}
      {subTab === "complements" && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleCreateComplementGroup}
            className="lg:col-span-5 bg-white rounded-xl border border-[#ededed] p-5 space-y-3"
          >
            <h3 className="font-bold text-sm text-[#222222]">
              Novo grupo de complementos
            </h3>
            <input
              required
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Pergunta / Nome (ex: Ponto da carne, Adicionais)"
              className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-[#545454]">
                  Mínimo (1 = obrigatório)
                </label>
                <input
                  type="number"
                  min={0}
                  value={groupMin}
                  onChange={(e) => setGroupMin(e.target.value)}
                  className="w-full rounded-lg border border-[#c6c6c6] px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#545454]">
                  Máximo de escolhas
                </label>
                <input
                  type="number"
                  min={1}
                  value={groupMax}
                  onChange={(e) => setGroupMax(e.target.value)}
                  className="w-full rounded-lg border border-[#c6c6c6] px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#545454]">
                  Opções do grupo
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraftOptions((prev) => [
                      ...prev,
                      { name: "", price: "0", maxQuantity: "1" },
                    ])
                  }
                  className="text-xs font-semibold text-[#2ec9b7] hover:underline"
                >
                  + Adicionar opção
                </button>
              </div>
              {draftOptions.map((opt, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <input
                    required
                    type="text"
                    value={opt.name}
                    onChange={(e) =>
                      setDraftOptions((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Nome da opção"
                    className="col-span-6 rounded-lg border border-[#c6c6c6] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={opt.price}
                    onChange={(e) =>
                      setDraftOptions((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, price: e.target.value } : item
                        )
                      )
                    }
                    placeholder="R$ 0,00"
                    className="col-span-3 rounded-lg border border-[#c6c6c6] px-2 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={opt.maxQuantity}
                    onChange={(e) =>
                      setDraftOptions((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, maxQuantity: e.target.value }
                            : item
                        )
                      )
                    }
                    placeholder="Qtd"
                    className="col-span-3 rounded-lg border border-[#c6c6c6] px-2 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#2ec9b7] hover:bg-teal-600 py-2.5 text-sm font-semibold text-white"
            >
              Salvar grupo de complementos
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-xl border border-[#ededed] p-5">
            <h3 className="font-bold text-sm text-[#222222] mb-3">
              Grupos cadastrados
            </h3>
            {groups.length === 0 ? (
              <p className="text-xs text-[#7a7a7a] py-6 text-center">
                Nenhum grupo de complementos criado ainda.
              </p>
            ) : (
              <div className="space-y-3">
                {groups.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-[#ededed] p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-sm text-[#222222]">
                          {g.name}
                        </p>
                        <p className="text-xs text-[#7a7a7a]">
                          Mín: {g.minSelect} · Máx: {g.maxSelect} ·{" "}
                          {g.options.length} opções
                        </p>
                      </div>
                      <button
                        onClick={async () => {
                          await fetch(`/api/admin/complements?id=${g.id}`, {
                            method: "DELETE",
                          });
                          onToast("Grupo excluído.");
                          await loadMenuData();
                        }}
                        className="p-1.5 text-[#7a7a7a] hover:text-[#E81416]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {g.options.map((o) => (
                        <span
                          key={o.id}
                          className="text-[11px] bg-[#f6f6f6] px-2 py-0.5 rounded-md text-[#545454]"
                        >
                          {o.name}{" "}
                          {o.priceCents > 0 ? `(+${formatBRL(o.priceCents)})` : ""}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Criar Produto */}
      {showProdForm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateProduct}
            className="bg-white w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-[#ededed] flex items-center justify-between">
              <h3 className="font-bold text-[#222222]">Cadastrar novo produto</h3>
              <button
                type="button"
                onClick={() => setShowProdForm(false)}
                className="p-1 rounded-full hover:bg-[#f6f6f6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 text-sm">
              <div>
                <label className="text-xs font-semibold text-[#545454] block mb-1">
                  Categoria
                </label>
                <select
                  required
                  value={prodCategoryId}
                  onChange={(e) => setProdCategoryId(e.target.value)}
                  className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2 bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                type="text"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Nome do produto (ex: House 190 Clássico)"
                className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2"
              />
              <textarea
                rows={2}
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                placeholder="Descrição / ingredientes"
                className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2"
              />
              <input
                type="url"
                value={prodImg}
                onChange={(e) => setProdImg(e.target.value)}
                placeholder="URL da foto do produto (opcional)"
                className="w-full rounded-lg border border-[#c6c6c6] px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="text"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  placeholder="Preço R$ (ex: 34,90)"
                  className="rounded-lg border border-[#c6c6c6] px-3 py-2"
                />
                <input
                  type="text"
                  value={prodPromo}
                  onChange={(e) => setProdPromo(e.target.value)}
                  placeholder="Preço promocional (opcional)"
                  className="rounded-lg border border-[#c6c6c6] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  value={prodTakeatId}
                  onChange={(e) => setProdTakeatId(e.target.value)}
                  placeholder="Takeat Product ID (opcional)"
                  className="rounded-lg border border-[#c6c6c6] px-3 py-2 font-mono text-xs"
                />
                <input
                  type="text"
                  value={prodExtCode}
                  onChange={(e) => setProdExtCode(e.target.value)}
                  placeholder="Código PDV (external_code)"
                  className="rounded-lg border border-[#c6c6c6] px-3 py-2 font-mono text-xs"
                />
              </div>

              {groups.length > 0 && (
                <div className="pt-1">
                  <p className="text-xs font-semibold text-[#545454] mb-1.5">
                    Vincular grupos de complementos:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {groups.map((g) => {
                      const checked = prodGroupIds.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() =>
                            setProdGroupIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== g.id)
                                : [...prev, g.id]
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                            checked
                              ? "border-[#2ec9b7] bg-teal-50 text-teal-700"
                              : "border-[#ededed] text-[#545454]"
                          }`}
                        >
                          {g.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-3 border-t border-[#ededed] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowProdForm(false)}
                className="px-4 py-2 rounded-lg border border-[#E81416] text-[#E81416] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#2ec9b7] hover:bg-teal-600 text-white text-xs font-semibold"
              >
                Salvar Produto
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
