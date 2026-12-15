import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

const BUSINESS_ID = import.meta.env.VITE_BUSINESS_ID || "cmvcgldqi0000wkuvb6hfiwq0";
const API_URL = import.meta.env.VITE_API_URL || "";

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
};
type ApiProduct = Omit<Product, "price" | "stock"> & { price: number | string; stock: number | string };
type StoreData = { businessName: string; products: Product[] };
type CartItem = Product & { quantity: number };
type Status = "loading" | "ready" | "error" | "notfound";

const serif = "font-['Playfair_Display',Georgia,serif]";
const numberFmt = new Intl.NumberFormat("pt-AO", { maximumFractionDigits: 0 });
const fmt = (n: number) => `${numberFmt.format(n)} Kz`;
const inputCls =
  "h-12 w-full rounded-xl border border-zinc-200 bg-white px-4 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-[#2e7d32] focus:outline-none focus:ring-2 focus:ring-[#2e7d32]/20";

const I = {
  cart: "M6 6h15l-1.5 9h-12zM6 6L5 3H2M9 20a1 1 0 100-2 1 1 0 000 2zm9 0a1 1 0 100-2 1 1 0 000 2z",
  search: "M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 13l4 4L19 7",
};

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function Stepper({ qty, max, onDec, onInc, className = "" }: { qty: number; max: number; onDec: () => void; onInc: () => void; className?: string }) {
  const btn = "flex h-9 w-9 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 disabled:hover:bg-transparent";
  return (
    <div className={`inline-flex items-center justify-between rounded-full border border-zinc-200 bg-white ${className}`}>
      <button type="button" onClick={onDec} aria-label="Diminuir quantidade" className={btn}>
        <Icon d={I.minus} className="h-4 w-4" />
      </button>
      <span className="min-w-8 text-center text-sm font-semibold tabular-nums">{qty}</span>
      <button type="button" onClick={onInc} disabled={qty >= max} aria-label="Aumentar quantidade" className={btn}>
        <Icon d={I.plus} className="h-4 w-4" />
      </button>
    </div>
  );
}

function ProductCard({ product, qty, onAdd, onChange }: { product: Product; qty: number; onAdd: () => void; onChange: (delta: number) => void }) {
  const soldOut = product.stock <= 0;
  const low = !soldOut && product.stock <= 3;
  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-black/5 bg-white shadow-sm transition hover:shadow-xl">
      <div className="relative aspect-[4/5] overflow-hidden bg-[#efe9e1]">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className={`flex h-full w-full items-center justify-center text-6xl text-[#2e7d32]/30 ${serif}`}>
            {product.name.charAt(0).toUpperCase()}
          </div>
        )}
        {soldOut && <span className="absolute left-3 top-3 rounded-full bg-zinc-900 px-3 py-1 text-xs font-semibold text-white">Esgotado</span>}
        {low && <span className="absolute left-3 top-3 rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-white">Últimas unidades</span>}
      </div>
      <div className="flex flex-1 flex-col p-3.5 md:p-5">
        <h3 className={`${serif} line-clamp-2 text-base leading-snug text-zinc-900 md:text-lg`}>{product.name}</h3>
        {product.description && <p className="mt-1 line-clamp-2 text-xs text-zinc-500 md:text-sm">{product.description}</p>}
        <p className="mt-3 text-base font-bold text-[#2e7d32] md:text-lg">{fmt(product.price)}</p>
        <div className="mt-auto pt-3 md:pt-4">
          {qty > 0 ? (
            <Stepper qty={qty} max={product.stock} onDec={() => onChange(-1)} onInc={() => onChange(1)} className="w-full" />
          ) : (
            <button
              onClick={onAdd}
              disabled={soldOut}
              className="h-11 w-full rounded-full bg-[#2e7d32] text-sm font-semibold text-white transition hover:bg-[#256628] disabled:bg-zinc-200 disabled:text-zinc-500"
            >
              {soldOut ? "Indisponível" : "Adicionar"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

const STEPS = [
  { n: "1", title: "Escolha", text: "Adicione ao carrinho os produtos que quer comprar." },
  { n: "2", title: "Finalize", text: "Indique o seu nome, telefone e endereço de entrega." },
  { n: "3", title: "Combine", text: "O vendedor entra em contacto para confirmar o pedido e combinar a entrega." },
];

export default function App() {
  const [status, setStatus] = useState<Status>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [store, setStore] = useState<StoreData | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", address: "" });
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${API_URL}/api/v1/store/${BUSINESS_ID}`, { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error("Resposta inválida");
        const data = await res.json();
        if (!data || !Array.isArray(data.products)) {
          setStatus("notfound");
          return;
        }
        setStore({
          businessName: String(data.businessName ?? "Loja"),
          products: (data.products as ApiProduct[]).map((p) => ({ ...p, price: Number(p.price), stock: Number(p.stock) })),
        });
        setStatus("ready");
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setStatus("error");
      });
    return () => ctrl.abort();
  }, [reloadKey]);

  useEffect(() => {
    if (!isCartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsCartOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isCartOpen]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const products = store?.products;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (products ?? []).filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  const cartTotal = cart.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const qtyOf = (id: string) => cart.find((i) => i.id === id)?.quantity ?? 0;

  function retry() {
    setStatus("loading");
    setReloadKey((k) => k + 1);
  }

  function showToast(msg: string) {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }

  function addToCart(product: Product) {
    if (qtyOf(product.id) >= product.stock) {
      showToast("Limite de stock atingido.");
      return;
    }
    setCart((prev) =>
      prev.some((i) => i.id === product.id)
        ? prev.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i))
        : [...prev, { ...product, quantity: 1 }]
    );
    setErrorMsg(null);
    showToast("Adicionado ao carrinho");
  }

  function changeQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: Math.min(i.stock, i.quantity + delta) } : i))
        .filter((i) => i.quantity > 0)
    );
  }

  function removeFromCart(id: string) {
    setCart((prev) => prev.filter((i) => i.id !== id));
  }

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_URL}/api/v1/store/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: BUSINESS_ID,
          customerName: form.name,
          customerPhone: form.phone,
          customerAddress: form.address,
          items: cart.map((i) => ({ productId: i.id, quantity: i.quantity })),
        }),
      });

      let data: { error?: { message?: string; details?: Record<string, string[]> } } = {};
      try {
        data = await res.json();
      } catch {
        /* resposta sem JSON */
      }

      if (!res.ok) {
        const first = data.error?.details ? Object.values(data.error.details)[0]?.[0] : undefined;
        throw new Error(first || data.error?.message || "Não foi possível processar o pedido.");
      }

      setCart([]);
      setForm({ name: "", phone: "", address: "" });
      setIsCartOpen(false);
      setIsSuccess(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível processar o pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[#f6f3ee] font-['DM_Sans',system-ui,sans-serif]">
        <div className="mx-auto max-w-6xl px-3 pt-6 md:px-6">
          <div className="h-16 animate-pulse rounded-2xl bg-white" />
          <div className="mt-4 h-56 animate-pulse rounded-[28px] bg-[#e4ddd2] md:h-72" />
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-3xl bg-white" />
            ))}
          </div>
          <p className="mt-8 text-center text-sm text-zinc-500">A carregar a loja… o primeiro acesso pode demorar alguns segundos.</p>
        </div>
      </div>
    );
  }

  if (status !== "ready" || !store) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f3ee] px-6 font-['DM_Sans',system-ui,sans-serif]">
        <div className="max-w-sm text-center">
          <h1 className={`${serif} text-3xl text-zinc-900`}>{status === "notfound" ? "Loja não encontrada" : "Não foi possível carregar a loja"}</h1>
          <p className="mt-2 text-zinc-500">
            {status === "notfound" ? "Confirme o endereço da loja." : "Verifique a sua ligação e tente novamente."}
          </p>
          {status === "error" && (
            <button onClick={retry} className="mt-6 h-11 rounded-full bg-[#2e7d32] px-6 text-sm font-semibold text-white hover:bg-[#256628]">
              Tentar novamente
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f3ee] font-['DM_Sans',system-ui,sans-serif] text-zinc-900">
      {toast && (
        <div role="status" aria-live="polite" className="fixed left-1/2 top-20 z-[60] -translate-x-1/2 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <header className="sticky top-0 z-30 px-3 pt-3 md:px-6 md:pt-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.06)] backdrop-blur md:px-6">
          <h1 className={`${serif} min-w-0 truncate text-xl font-semibold text-[#2e7d32] md:text-2xl`}>{store.businessName}</h1>
          <button
            onClick={() => setIsCartOpen(true)}
            aria-label={`Abrir carrinho, ${cartCount} item(ns)`}
            className="relative flex h-11 items-center gap-2 rounded-full bg-[#2e7d32] px-4 text-sm font-semibold text-white hover:bg-[#256628]"
          >
            <Icon d={I.cart} className="h-5 w-5" />
            <span className="hidden sm:inline">Carrinho</span>
            {cartCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-bold text-[#2e7d32]">{cartCount}</span>
            )}
          </button>
        </div>
      </header>

      <section className="mx-auto mt-4 max-w-6xl px-3 md:px-6">
        <div className="rounded-[28px] bg-gradient-to-br from-[#2e7d32] via-[#1f5c24] to-[#0e1a11] px-6 py-10 text-white md:px-14 md:py-16">
          <p className="text-xs font-semibold tracking-[0.2em] text-white/70">LOJA ONLINE</p>
          <h2 className={`${serif} mt-3 text-4xl leading-tight md:text-6xl`}>{store.businessName}</h2>
          <p className="mt-3 max-w-xl text-base text-white/80 md:text-lg">
            Escolha os seus produtos, finalize o pedido e o vendedor entra em contacto para combinar a entrega.
          </p>
        </div>
      </section>

      <main className="mx-auto mt-6 max-w-6xl px-3 pb-8 md:px-6">
        <div className="rounded-3xl border border-black/5 bg-white p-3 shadow-sm md:p-4">
          <div className="relative">
            <Icon d={I.search} className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Procurar produto…"
              className={`${inputCls} pl-12`}
            />
          </div>
          <p className="mt-2 px-1 text-sm text-zinc-500">{filtered.length} produto(s)</p>
        </div>

        {filtered.length === 0 ? (
          <div className="py-20 text-center">
            <h2 className={`${serif} text-2xl text-zinc-900`}>Nenhum produto encontrado</h2>
            <p className="mt-1 text-zinc-500">Tente pesquisar por outro nome.</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} qty={qtyOf(p.id)} onAdd={() => addToCart(p)} onChange={(d) => changeQty(p.id, d)} />
            ))}
          </div>
        )}
      </main>

      <section className="mt-8 bg-[#0e1a11] py-12 md:py-16">
        <div className="mx-auto max-w-6xl px-3 md:px-6">
          <h2 className={`${serif} text-3xl text-white md:text-4xl`}>Como comprar</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-3xl bg-white p-6">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2e7d32]/10 text-sm font-bold text-[#2e7d32]">{s.n}</span>
                <h3 className={`${serif} mt-4 text-xl text-zinc-900`}>{s.title}</h3>
                <p className="mt-1 text-zinc-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-[#0e1a11] pb-24 text-center text-sm text-white/50">
        © {new Date().getFullYear()} {store.businessName} · Loja criada com Zenda
      </footer>

      {cartCount > 0 && !isCartOpen && (
        <button
          onClick={() => setIsCartOpen(true)}
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-30 flex h-14 items-center gap-3 rounded-full bg-[#2e7d32] px-5 text-sm font-semibold text-white shadow-xl shadow-[#2e7d32]/30 hover:bg-[#256628] md:left-6"
        >
          <Icon d={I.cart} />
          <span>{cartCount} item(ns)</span>
          <span className="border-l border-white/30 pl-3">{fmt(cartTotal)}</span>
        </button>
      )}

      {isCartOpen && <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" onClick={() => setIsCartOpen(false)} aria-hidden />}

      <aside
        aria-label="Carrinho"
        className={`fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-white shadow-2xl transition-[transform,visibility] duration-300 sm:max-w-md ${
          isCartOpen ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <h2 className={`${serif} text-2xl text-zinc-900`}>O seu carrinho</h2>
          <button onClick={() => setIsCartOpen(false)} aria-label="Fechar carrinho" className="-mr-2 rounded-full p-2 text-zinc-500 hover:bg-zinc-100">
            <Icon d={I.close} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5">
          {cart.length === 0 ? (
            <div className="py-20 text-center">
              <p className="text-zinc-500">O carrinho está vazio.</p>
              <button onClick={() => setIsCartOpen(false)} className="mt-3 text-sm font-semibold text-[#2e7d32] hover:underline">
                Continuar a comprar
              </button>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-zinc-100">
                {cart.map((item) => (
                  <li key={item.id} className="flex gap-3 py-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#efe9e1]">
                      {item.imageUrl && <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-sm font-medium text-zinc-900">{item.name}</p>
                        <button
                          onClick={() => removeFromCart(item.id)}
                          aria-label={`Remover ${item.name}`}
                          className="-mr-1 rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Icon d={I.trash} className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <Stepper qty={item.quantity} max={item.stock} onDec={() => changeQty(item.id, -1)} onInc={() => changeQty(item.id, 1)} />
                        <span className="text-sm font-bold text-[#2e7d32]">{fmt(item.price * item.quantity)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <form id="checkout-form" onSubmit={handleCheckout} className="space-y-3 pb-6 pt-2">
                <h3 className={`${serif} text-lg text-zinc-900`}>Os seus dados</h3>
                <input required maxLength={120} autoComplete="name" placeholder="O seu nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
                <input required type="tel" inputMode="tel" autoComplete="tel" placeholder="Telefone (ex: 923111222)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
                <input required maxLength={200} autoComplete="street-address" placeholder="Endereço de entrega" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
              </form>
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-zinc-100 bg-white px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            {errorMsg && (
              <div role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {errorMsg}
              </div>
            )}
            <div className="mb-3 flex items-center justify-between">
              <span className="text-zinc-600">Total</span>
              <span className="text-2xl font-bold text-[#2e7d32]">{fmt(cartTotal)}</span>
            </div>
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="h-12 w-full rounded-full bg-[#2e7d32] text-base font-semibold text-white shadow-lg shadow-[#2e7d32]/25 transition hover:bg-[#256628] disabled:opacity-60"
            >
              {submitting ? "A processar…" : "Finalizar pedido"}
            </button>
          </div>
        )}
      </aside>

      {isSuccess && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-2xl">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#2e7d32]/10 text-[#2e7d32]">
              <Icon d={I.check} className="h-8 w-8" />
            </div>
            <h2 className={`${serif} text-3xl text-zinc-900`}>Pedido confirmado</h2>
            <p className="mt-2 text-zinc-500">O seu pedido foi enviado. O vendedor entrará em contacto brevemente.</p>
            <button onClick={() => setIsSuccess(false)} className="mt-6 h-12 w-full rounded-full bg-zinc-900 font-semibold text-white hover:bg-zinc-800">
              Continuar a comprar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}