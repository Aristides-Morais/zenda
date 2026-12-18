import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Search, ShoppingBag, Trash2 } from "lucide-react";
import { Alert, Field } from "./ui";
import { Modal } from "./Modal";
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

const METHODS = ["Dinheiro", "Multicaixa Express", "Transferência", "Crédito"] as const;
type Method = (typeof METHODS)[number];
const METHOD_LABEL: Record<Method, string> = {
  Dinheiro: "Dinheiro",
  "Multicaixa Express": "Multicaixa Express",
  Transferência: "Transferência",
  Crédito: "A crédito",
};

function cashSuggestions(total: number): number[] {
  const up = (step: number) => Math.ceil(total / step) * step;
  return [...new Set([total, up(1000), up(5000), up(10000)])].filter((v) => v >= total).slice(0, 4);
}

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
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const [payOpen, setPayOpen] = useState(false);
  const [method, setMethod] = useState<Method>("Dinheiro");
  const [received, setReceived] = useState("");
  const [deposit, setDeposit] = useState("");
  const [newMode, setNewMode] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

  const receivedNum = Number(received) || 0;
  const depositNum = Number(deposit) || 0;
  const change = receivedNum - total;
  const creditOk =
    (!!customerId || (newMode && newName.trim().length >= 2)) && depositNum >= 0 && depositNum < total;
  const canConfirm = method === "Dinheiro" ? receivedNum >= total : method === "Crédito" ? creditOk : true;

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

  function change_(id: string, delta: number) {
    setError(null);
    setCart((prev) =>
      prev
        .map((l) => (l.product.id === id ? { ...l, quantity: Math.min(l.product.stock, l.quantity + delta) } : l))
        .filter((l) => l.quantity > 0)
    );
  }

  const remove = (id: string) => setCart((prev) => prev.filter((l) => l.product.id !== id));

  function openPay() {
    setMethod("Dinheiro");
    setReceived("");
    setDeposit("");
    setNewMode(false);
    setNewName("");
    setNewPhone("");
    setPayError(null);
    setPayOpen(true);
  }

  async function confirmSale() {
    if (cart.length === 0 || !canConfirm) return;
    setSubmitting(true);
    setPayError(null);
    try {
      let cid = customerId || undefined;

      if (method === "Crédito" && newMode) {
        const c = await customersApi.createCustomer({ name: newName.trim(), phone: newPhone.trim() || undefined });
        cid = c.id;
        setCustomers((prev) => [c, ...prev]);
        setCustomerId(c.id);
        setNewMode(false);
      }

      const created: unknown = await salesApi.createSale({
        customerId: cid,
        paymentMethod: method,
        amountPaid: method === "Crédito" ? depositNum : undefined,
        items: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
      });
      const id = (created as { id?: string } | null | undefined)?.id;

      setProducts((prev) =>
        prev.map((p) => {
          const line = cart.find((l) => l.product.id === p.id);
          return line ? { ...p, stock: p.stock - line.quantity } : p;
        })
      );
      setCart([]);
      setCustomerId("");
      setPanelOpen(false);
      setPayOpen(false);

      if (id) {
        setReceiptId(id);
      } else {
        setNotice("Venda registada com sucesso.");
        setTimeout(() => setNotice(null), 3000);
      }
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Não foi possível registar a venda.");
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
                  <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-white" />
                ))}
              </div>
            ) : loadError ? (
              <Alert>{loadError}</Alert>
            ) : visible.length === 0 ? (
              <p className="py-16 text-center text-sm text-zinc-500">Nenhum produto encontrado.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {visible.map((p) => {
                  const qty = qtyOf(p.id);
                  const out = p.stock <= 0;
                  return (
                    <button
                      key={p.id}
                      onClick={() => add(p)}
                      disabled={out}
                      className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-zinc-200 bg-brand-50 text-left shadow-sm transition hover:shadow-lg active:scale-[0.98] disabled:opacity-60"
                    >
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt=""
                          loading="lazy"
                          className={`absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105 ${out ? "grayscale" : ""}`}
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center pb-10 text-6xl font-semibold text-brand-600/25">
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                      )}

                      <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold tabular-nums text-zinc-900 shadow">
                        {kz.format(p.price)}
                      </span>

                      {qty > 0 && (
                        <span className="absolute left-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-zinc-900 px-1.5 text-xs font-bold text-white">
                          {qty}
                        </span>
                      )}

                      {out && (
                        <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-zinc-900/80 py-1 text-center text-xs font-semibold text-white">
                          Esgotado
                        </span>
                      )}

                      <div className="absolute inset-x-0 bottom-0 rounded-t-xl bg-brand-600 px-3 py-2.5">
                        <p className="line-clamp-1 text-sm font-medium text-white">{p.name}</p>
                        <p className={`text-[11px] ${!out && p.stock <= p.minStock ? "text-amber-200" : "text-white/75"}`}>
                          {out ? "Sem stock" : `${p.stock} em stock`}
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
                        <button onClick={() => change_(l.product.id, -1)} aria-label="Diminuir" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-zinc-100">
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-8 text-center text-sm font-semibold tabular-nums">{l.quantity}</span>
                        <button
                          onClick={() => change_(l.product.id, 1)}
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
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setCart([]);
                  setError(null);
                }}
                disabled={cart.length === 0}
                className="btn-secondary h-12 rounded-full px-5!"
              >
                Limpar
              </button>
              <button
                onClick={openPay}
                disabled={cart.length === 0}
                className="h-12 flex-1 rounded-full bg-brand-600 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                Cobrar {cart.length > 0 && kz.format(total)}
              </button>
            </div>
          </div>
        </aside>
      </div>

      <Modal open={payOpen} onClose={() => !submitting && setPayOpen(false)} title="Cobrar" size="sm">
        <div className="space-y-4">
          <div className="rounded-xl bg-zinc-50 p-4 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Total a pagar</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{kz.format(total)}</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {METHODS.map((m) => (
              <button
                key={m}
                onClick={() => setMethod(m)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                  method === m ? "border-brand-600 bg-brand-50 text-brand-600" : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {METHOD_LABEL[m]}
              </button>
            ))}
          </div>

          {method === "Dinheiro" && (
            <div className="space-y-3">
              <div>
                <label htmlFor="received" className="label">Valor recebido (Kz)</label>
                <input
                  id="received"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={received}
                  onChange={(e) => setReceived(e.target.value)}
                  className="input text-lg"
                  placeholder="0"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {cashSuggestions(total).map((v) => (
                  <button
                    key={v}
                    onClick={() => setReceived(String(v))}
                    className="rounded-full border border-zinc-200 px-3 py-1.5 text-sm font-medium tabular-nums hover:bg-zinc-50"
                  >
                    {v === total ? "Valor exato" : kz.format(v)}
                  </button>
                ))}
              </div>
              <div className={`flex items-center justify-between rounded-xl px-4 py-3 ${change >= 0 && received ? "bg-emerald-50 text-emerald-700" : "bg-zinc-50 text-zinc-500"}`}>
                <span className="text-sm font-medium">Troco</span>
                <span className="text-lg font-bold tabular-nums">{received && change >= 0 ? kz.format(change) : "—"}</span>
              </div>
              {received !== "" && change < 0 && <p className="text-sm text-red-600">Faltam {kz.format(-change)}.</p>}
            </div>
          )}

          {method === "Crédito" && (
            <div className="space-y-3">
              {!newMode ? (
                <div>
                  <label htmlFor="credit-customer" className="label">Cliente</label>
                  <select id="credit-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input">
                    <option value="">Escolha um cliente…</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <button type="button" onClick={() => setNewMode(true)} className="mt-2 text-sm font-medium text-brand-600 hover:underline">
                    + Novo cliente
                  </button>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-zinc-200 p-3">
                  <Field label="Nome do cliente">
                    <input value={newName} maxLength={80} onChange={(e) => setNewName(e.target.value)} className="input" autoComplete="off" />
                  </Field>
                  <Field label="Telefone (para lembretes por WhatsApp)">
                    <input type="tel" inputMode="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className="input" placeholder="923111222" />
                  </Field>
                  <button type="button" onClick={() => setNewMode(false)} className="text-sm font-medium text-zinc-600 hover:underline">
                    Escolher um cliente existente
                  </button>
                </div>
              )}

              <Field label="Entrada (opcional)">
                <input type="number" inputMode="decimal" min="0" value={deposit} onChange={(e) => setDeposit(e.target.value)} className="input" placeholder="0" />
              </Field>

              {depositNum >= total && total > 0 ? (
                <p className="text-sm text-red-600">A entrada tem de ser menor que o total. Para pagamento completo, escolha outro método.</p>
              ) : (
                <div className="flex items-center justify-between rounded-xl bg-red-50 px-4 py-3 text-red-700">
                  <span className="text-sm font-medium">Fica em dívida</span>
                  <span className="text-lg font-bold tabular-nums">{kz.format(Math.max(total - depositNum, 0))}</span>
                </div>
              )}
            </div>
          )}

          {payError && <Alert>{payError}</Alert>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button onClick={() => setPayOpen(false)} disabled={submitting} className="btn-secondary">Cancelar</button>
            <button onClick={confirmSale} disabled={submitting || !canConfirm} className="btn-primary">
              {submitting ? "A processar…" : "Confirmar venda"}
            </button>
          </div>
        </div>
      </Modal>

      <SaleReceiptModal saleId={receiptId} onClose={() => setReceiptId(null)} doneLabel="Nova venda" />
    </div>
  );
}