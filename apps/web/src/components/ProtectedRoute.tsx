import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Search, ShoppingBag, Trash2 } from "lucide-react";
import { Alert } from "./ui";
import { SaleReceiptModal } from "./SaleReceiptModal";
import { kz } from "../lib/format";
import * as productsApi from "../features/products/products.api";
import * as customersApi from "../features/customers/customer.api";
import * as salesApi from "../features/sales/sale.api";
import type { Product } from "../features/products/types";
import type { Customer } from "../features/customers/types";

type PosProduct = Product & { imageUrl?: string | null };
type Line = { product: PosProduct; quantity: number };
type Filter = "all" | "available" | "low";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "available", label: "Disponíveis" },
  { key: "low", label: "Stock baixo" },
];

export function PosScreen() {
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [cart, setCart] = useState<Line[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [p, c] = await Promise.all([
          productsApi.listProducts({ limit: 100 }),
          customersApi.listCustomers({ limit: 100 }),
        ]);
        if (cancelled) return;
        setProducts(p.data);
        setCustomers(c.data);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Não foi possível carregar os produtos.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !(p.sku ?? "").toLowerCase().includes(q)) return false;
      if (filter === "available") return p.stock > 0;
      if (filter === "low") return p.stock > 0 && p.stock <= p.minStock;
      return true;
    });
  }, [products, search, filter]);

  const qtyOf = (id: string) => cart.find((l) => l.product.id === id)?.quantity ?? 0;
  const total = cart.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
  const itemCount = cart.reduce((sum, l) => sum + l.quantity, 0);

  function add(p: PosProduct) {
    if (qtyOf(p.id) >= p.stock) {
      setError(`Stock máximo de "${p.name}" atingido (${p.stock} un.).`);
      return;
    }
    setError(null);
    setCart((prev) =>
      prev.some((l) => l.product.id === p.id)
        ? prev.map((l) => (l.product.id === p.id ? { ...l, quantity: l.quantity + 1 } : l))
        : [...prev, { product: p, quantity: 1 }]
    );
  }

  function change(id: string, delta: number) {
    setError(null);
    setCart((prev) =>
      prev
        .map((l) => (l.product.id === id ? { ...l, quantity: Math.min(l.product.stock, l.quantity + delta) } : l))
        .filter((l) => l.quantity > 0)
    );
  }

  const remove = (id: string) => setCart((prev) => prev.filter((l) => l.product.id !== id));

  async function finalize() {
    if (cart.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const created: unknown = await salesApi.createSale({
        customerId: customerId || undefined,
        items: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      });
      const id = (created as { id?: string } | null | undefined)?.id;

      // Atualiza o stock mostrado sem voltar a pedir a lista
      setProducts((prev) =>
        prev.map((p) => {
          const line = cart.find((l) => l.product.id === p.id);
          return line ? { ...p, stock: p.stock - line.quantity } : p;
        })
      );
      setCart([]);
      setCustomerId("");
      setPanelOpen(false);

      if (id) {
        setReceiptId(id);
      } else {
        setNotice("Venda registada com sucesso.");
        setTimeout(() => setNotice(null), 3000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível registar a venda.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] flex-col bg-[#f3f6f1] md:h-dvh">
      <header className="flex items-center gap-3 border-b border-zinc-200 bg-white px-4 py-3 md:px-6">
        <h1 className="hidden text-lg font-semibold tracking-tight sm:block">Nova venda</h1>
        <div className="relative flex-1 md:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Procurar produto ou SKU"
            className="input rounded-full pl-9"
          />
        </div>
      </header>

      {notice && (
        <div role="status" className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-center text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <div className="relative flex min-h-0 flex-1">
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex gap-2 overflow-x-auto px-4 py-3 md:px-6">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  filter === f.key ? "bg-brand-600 text-white" : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-24 md:px-6 lg:pb-6">
            {loading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-busy="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="h-48 animate-pulse rounded-2xl bg-white" />
                ))}
              </div>
            ) : loadError ? (
              <Alert>{loadError}</Alert>
            ) : visible.length === 0 ? (
              <p className="py-16 text-center text-sm text-zinc-500">Nenhum produto encontrado.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {visible.map((p) => {
                  const qty = qtyOf(p.id);
                  const out = p.stock <= 0;
                  return (
                    <button
                      key={p.id}
                      onClick={() => add(p)}
                      disabled={out}
                      className="relative flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white text-left transition hover:shadow-md disabled:opacity-50"
                    >
                      <div className="relative aspect-square bg-brand-50">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-5xl font-semibold text-brand-600/30">
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        {qty > 0 && (
                          <span className="absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">
                            {qty}
                          </span>
                        )}
                      </div>
                      <div className="p-3">
                        <p className="line-clamp-2 text-sm font-medium leading-snug text-zinc-900">{p.name}</p>
                        <p className="mt-1 font-semibold tabular-nums text-brand-600">{kz.format(p.price)}</p>
                        <p className={`mt-0.5 text-xs ${out ? "text-red-600" : p.stock <= p.minStock ? "text-amber-600" : "text-zinc-500"}`}>
                          {out ? "Esgotado" : `${p.stock} em stock`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {cart.length > 0 && !panelOpen && (
          <div className="absolute inset-x-0 bottom-0 z-10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
            <button
              onClick={() => setPanelOpen(true)}
              className="flex h-14 w-full items-center justify-between rounded-full bg-brand-600 px-6 font-semibold text-white shadow-xl"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5" /> Ver pedido · {itemCount}
              </span>
              <span className="tabular-nums">{kz.format(total)}</span>
            </button>
          </div>
        )}

        <aside
          className={`${panelOpen ? "flex" : "hidden"} absolute inset-0 z-20 flex-col bg-white lg:static lg:flex lg:w-[380px] lg:shrink-0 lg:border-l lg:border-zinc-200`}
        >
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
            <h2 className="font-semibold">Pedido atual</h2>
            <button onClick={() => setPanelOpen(false)} className="text-sm font-medium text-brand-600 lg:hidden">
              Voltar aos produtos
            </button>
          </div>

          <div className="border-b border-zinc-100 px-5 py-3">
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} aria-label="Cliente" className="input">
              <option value="">Consumidor final</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto px-5">
            {cart.length === 0 ? (
              <p className="py-16 text-center text-sm text-zinc-500">Toque num produto para o adicionar à venda.</p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {cart.map((l) => (
                  <li key={l.product.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-sm font-medium">{l.product.name}</p>
                      <button
                        onClick={() => remove(l.product.id)}
                        aria-label={`Remover ${l.product.name}`}
                        className="-mr-1 rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-zinc-200">
                        <button onClick={() => change(l.product.id, -1)} aria-label="Diminuir" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-zinc-100">
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-8 text-center text-sm font-semibold tabular-nums">{l.quantity}</span>
                        <button
                          onClick={() => change(l.product.id, 1)}
                          disabled={l.quantity >= l.product.stock}
                          aria-label="Aumentar"
                          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-zinc-100 disabled:opacity-40"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{kz.format(l.product.price * l.quantity)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-3 border-t border-zinc-100 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            {error && <Alert>{error}</Alert>}
            <div className="flex items-center justify-between">
              <span className="text-zinc-600">Total</span>
              <span className="text-2xl font-bold tabular-nums">{kz.format(total)}</span>
            </div>
            <button
              onClick={finalize}
              disabled={submitting || cart.length === 0}
              className="h-12 w-full rounded-full bg-brand-600 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              {submitting ? "A processar…" : "Finalizar venda"}
            </button>
          </div>
        </aside>
      </div>

      <SaleReceiptModal saleId={receiptId} onClose={() => setReceiptId(null)} doneLabel="Nova venda" />
    </div>
  );
}