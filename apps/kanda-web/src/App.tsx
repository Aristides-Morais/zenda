import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

const FALLBACK_BUSINESS_ID = import.meta.env.VITE_BUSINESS_ID || "cmvcgldqi0000wkuvb6hfiwq0";
const API_URL = import.meta.env.VITE_API_URL || "";

function resolveBusinessId(): string {
  const fromUrl = new URLSearchParams(window.location.search).get("loja");
  return fromUrl && /^[a-z0-9]{10,40}$/i.test(fromUrl) ? fromUrl : FALLBACK_BUSINESS_ID;
}
const BUSINESS_ID = resolveBusinessId();

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
};
type ApiProduct = Omit<Product, "price" | "stock"> & { price: number | string; stock: number | string };
type StoreData = { businessName: string; whatsapp: string | null; products: Product[] };
type CartItem = Product & { quantity: number };
type Customer = { name: string; phone: string; address: string };
type Status = "loading" | "ready" | "error" | "notfound";
type Sort = "default" | "asc" | "desc";

const serif = "font-['Playfair_Display',Georgia,serif]";
const numberFmt = new Intl.NumberFormat("pt-AO", { maximumFractionDigits: 0 });
const fmt = (n: number) => `${numberFmt.format(n)} Kz`;
const plain = (s: string) => s.replace(/[\u00A0\u202F]/g, " ");
const inputCls =
  "h-12 w-full rounded-xl border border-[#e6dfd5] bg-white px-4 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/15";

function orderMessage(
  storeName: string,
  items: { name: string; quantity: number; price: number }[],
  total: number,
  customer: Customer,
  ref?: string
): string {
  const lines = [`Olá! Quero encomendar na ${storeName}.`];
  if (ref) lines.push(`Pedido ${ref}`);
  lines.push("");
  for (const i of items) lines.push(`- ${i.quantity}x ${i.name}: ${fmt(i.price * i.quantity)}`);
  lines.push("", `Total: ${fmt(total)}`);
  const extra = [
    customer.name && `Nome: ${customer.name}`,
    customer.phone && `Telefone: ${customer.phone}`,
    customer.address && `Entrega: ${customer.address}`,
  ].filter(Boolean) as string[];
  if (extra.length) lines.push("", ...extra);
  return plain(lines.join("\n"));
}

const waUrl = (number: string, message: string) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

const I = {
  cart: "M6 6h15l-1.5 9h-12zM6 6L5 3H2M9 20a1 1 0 100-2 1 1 0 000 2zm9 0a1 1 0 100-2 1 1 0 000 2z",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 13l4 4L19 7",
  chat: "M21 12a9 9 0 01-13.4 7.8L3 21l1.3-4.4A9 9 0 1121 12z",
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
    <div className={`inline-flex items-center justify-between rounded-full border border-[#e6dfd5] bg-white ${className}`}>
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
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-[#eee7dc] bg-white shadow-sm transition hover:shadow-xl">
      <div className="relative aspect-[3/4] overflow-hidden bg-[#efe7dc]">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className={`flex h-full w-full items-center justify-center text-7xl text-red-600/25 ${serif}`}>{product.name.charAt(0).toUpperCase()}</div>
        )}
        {soldOut && <span className="absolute left-3 top-3 rounded-full bg-zinc-900 px-3 py-1 text-xs font-semibold text-white">Esgotado</span>}
        {low && <span className="absolute left-3 top-3 rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-white">Últimas unidades</span>}
      </div>
      <div className="flex flex-1 flex-col p-3.5 md:p-5">
        <h3 className={`${serif} line-clamp-2 text-base leading-snug text-zinc-900 md:text-xl`}>{product.name}</h3>
        <p className="mt-1.5 text-base font-bold text-red-600 md:text-lg">{fmt(product.price)}</p>
        {product.description && <p className="mt-1 line-clamp-2 text-xs text-zinc-500 md:text-sm">{product.description}</p>}
        <div className="mt-auto pt-3 md:pt-4">
          {qty > 0 ? (
            <Stepper qty={qty} max={product.stock} onDec={() => onChange(-1)} onInc={() => onChange(1)} className="w-full" />
          ) : (
            <button
              onClick={onAdd}
              disabled={soldOut}
              className="h-11 w-full rounded-full bg-red-600 text-sm font-semibold text-white transition hover:bg-red-700 disabled:bg-zinc-200 disabled:text-zinc-500"
            >
              {soldOut ? "Indisponível" : "Adicionar ao carrinho"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

const INFO = [
  { title: "Entrega", text: "O vendedor combina consigo o valor e o prazo da entrega, conforme a sua zona." },
  { title: "Trocas e devoluções", text: "Fale com o vendedor para combinar trocas ou devoluções de um pedido." },
  { title: "Pagamento", text: "O pagamento é combinado diretamente com o vendedor ao confirmar o pedido." },
];

export default function App() {
  const [status, setStatus] = useState<Status>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [store, setStore] = useState<StoreData | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("default");
  const [priceCap, setPriceCap] = useState<number | null>(null);
  const [form, setForm] = useState<Customer>({ name: "", phone: "", address: "" });
  const [placed, setPlaced] = useState<{ ref: string; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${API_URL}/api/v1/store/${encodeURIComponent(BUSINESS_ID)}`, { signal: ctrl.signal })
      .then(async (res) => {
        if (res.status === 404) {
          setStatus("notfound");
          return;
        }
        if (!res.ok) throw new Error("Resposta inválida");
        const data = await res.json();
        if (!data || !Array.isArray(data.products)) {
          setStatus("notfound");
          return;
        }
        setStore({
          businessName: String(data.businessName ?? "Loja"),
          whatsapp: typeof data.whatsapp === "string" ? data.whatsapp : null,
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
  const maxPrice = useMemo(() => Math.max(0, ...(products ?? []).map((p) => p.price)), [products]);
  const cap = priceCap ?? maxPrice;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (products ?? []).filter((p) => p.name.toLowerCase().includes(q) && p.price <= cap);
    if (sort === "asc") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "desc") return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, search, cap, sort]);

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

  const removeFromCart = (id: string) => setCart((prev) => prev.filter((i) => i.id !== id));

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

      let data: { id?: string; error?: { message?: string; details?: Record<string, string[]> } } = {};
      try {
        data = await res.json();
      } catch {
        /* resposta sem JSON */
      }

      if (!res.ok) {
        const first = data.error?.details ? Object.values(data.error.details)[0]?.[0] : undefined;
        throw new Error(first || data.error?.message || "Não foi possível processar o pedido.");
      }

      const ref = data.id ? `#${data.id.slice(-6).toUpperCase()}` : "";
      setPlaced({ ref, message: orderMessage(store?.businessName ?? "a loja", cart, cartTotal, form, ref || undefined) });
      setCart([]);
      setForm({ name: "", phone: "", address: "" });
      setIsCartOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível processar o pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  const shell = "min-h-screen bg-[#f7f4ef] font-['DM_Sans',system-ui,sans-serif] text-zinc-900";

  if (status === "loading") {
    return (
      <div className={shell}>
        <div className="mx-auto max-w-6xl px-3 pt-4 md:px-6">
          <div className="h-16 animate-pulse rounded-2xl bg-white" />
          <div className="mt-4 h-56 animate-pulse rounded-[28px] bg-[#e9dfd2] md:h-72" />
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
      <div className={`${shell} flex items-center justify-center px-6`}>
        <div className="max-w-sm text-center">
          <h1 className={`${serif} text-3xl`}>{status === "notfound" ? "Loja não encontrada" : "Não foi possível carregar a loja"}</h1>
          <p className="mt-2 text-zinc-500">{status === "notfound" ? "Confirme o link da loja com o vendedor." : "Verifique a sua ligação e tente novamente."}</p>
          {status === "error" && (
            <button onClick={retry} className="mt-6 h-11 rounded-full bg-red-600 px-6 text-sm font-semibold text-white hover:bg-red-700">
              Tentar novamente
            </button>
          )}
        </div>
      </div>
    );
  }

  const WHATSAPP = (store.whatsapp ?? "").replace(/\D/g, "");
  const generalWa = waUrl(WHATSAPP, plain(`Olá! Vi a loja ${store.businessName} e gostava de mais informações.`));

  return (
    <div className={shell}>
      {toast && (
        <div role="status" aria-live="polite" className="fixed left-1/2 top-20 z-[60] -translate-x-1/2 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <header className="sticky top-0 z-30 px-3 pt-3 md:px-6 md:pt-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.07)] md:px-6">
          <a href="#inicio" className={`${serif} min-w-0 truncate text-xl font-semibold text-red-600 md:text-2xl`}>
            {store.businessName}
          </a>
          <nav className="hidden items-center gap-1 rounded-full bg-[#f4efe9] p-1.5 md:flex" aria-label="Principal">
            {[
              ["Início", "#inicio"],
              ["Loja", "#loja"],
              ["Informações", "#info"],
            ].map(([label, href]) => (
              <a key={href} href={href} className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-900 hover:bg-white">
                {label}
              </a>
            ))}
          </nav>
          <a href="#loja" className="flex h-11 shrink-0 items-center rounded-full bg-red-600 px-5 text-sm font-bold text-white hover:bg-red-700">
            Encomendar
          </a>
        </div>
      </header>

      <section id="inicio" className="mx-auto mt-4 max-w-6xl scroll-mt-24 px-3 md:px-6">
        <div className="rounded-[28px] bg-gradient-to-br from-red-600 via-[#7f1d1d] to-[#1c0a0c] px-6 py-10 text-white md:px-14 md:py-16">
          <p className="text-xs font-semibold tracking-[0.25em] text-white/80">LOJA</p>
          <h2 className={`${serif} mt-3 text-4xl leading-tight md:text-6xl`}>A nossa loja</h2>
          <p className="mt-3 max-w-xl text-base text-white/85 md:text-lg">
            Escolha o que quer e finalize o pedido. O vendedor entra em contacto para combinar a entrega.
          </p>
        </div>
      </section>

      <main id="loja" className="mx-auto mt-6 max-w-6xl scroll-mt-24 px-3 pb-10 md:px-6">
        <div className="rounded-3xl border border-[#eee7dc] bg-white p-3 shadow-sm md:p-5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Procurar produto…"
            aria-label="Procurar produto"
            className={inputCls}
          />
          <div className="mt-3 grid gap-3 md:grid-cols-2 md:gap-6">
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Ordenar" className={inputCls}>
              <option value="default">Ordenar: relevância</option>
              <option value="asc">Preço: do mais baixo ao mais alto</option>
              <option value="desc">Preço: do mais alto ao mais baixo</option>
            </select>
            {maxPrice > 0 && (
              <label className="block">
                <span className="text-sm text-zinc-600">Preço até {fmt(cap)}</span>
                <input
                  type="range"
                  min={0}
                  max={maxPrice}
                  step={Math.max(1, Math.round(maxPrice / 100))}
                  value={cap}
                  onChange={(e) => setPriceCap(Number(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer accent-red-600"
                />
              </label>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-20 text-center">
            <h2 className={`${serif} text-2xl`}>Nenhum produto encontrado</h2>
            <p className="mt-1 text-zinc-500">Tente outro nome ou aumente o preço máximo.</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} qty={qtyOf(p.id)} onAdd={() => addToCart(p)} onChange={(d) => changeQty(p.id, d)} />
            ))}
          </div>
        )}
      </main>

      <section id="info" className="scroll-mt-16 bg-[#2a0d0f] pb-28 pt-12 md:pt-16">
        <div className="mx-auto max-w-6xl px-3 md:px-6">
          <h2 className={`${serif} text-3xl text-white md:text-4xl`}>Informações</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {INFO.map((s) => (
              <div key={s.title} className="rounded-3xl bg-white p-6">
                <h3 className={`${serif} text-xl`}>{s.title}</h3>
                <p className="mt-2 text-zinc-600">{s.text}</p>
              </div>
            ))}
          </div>
          {WHATSAPP && (
            <a href={generalWa} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex h-12 items-center rounded-full bg-[#25d366] px-7 font-bold text-white hover:brightness-95">
              Falar no WhatsApp
            </a>
          )}
          <p className="mt-10 text-sm text-white/40">
            © {new Date().getFullYear()} {store.businessName} · Loja criada com Zenda
          </p>
        </div>
      </section>

      <button
        onClick={() => setIsCartOpen(true)}
        aria-label={`Abrir carrinho, ${cartCount} item(ns)`}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-30 flex h-14 items-center gap-2.5 rounded-full bg-red-600 px-5 font-bold text-white shadow-xl shadow-red-600/30 hover:bg-red-700 md:left-6"
      >
        <Icon d={I.cart} />
        Carrinho
        {cartCount > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-red-600">{cartCount}</span>}
      </button>

      {WHATSAPP && (
        <a
          href={generalWa}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar no WhatsApp"
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-xl hover:brightness-95 md:right-6"
        >
          <Icon d={I.chat} className="h-7 w-7" />
        </a>
      )}

      {isCartOpen && <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" onClick={() => setIsCartOpen(false)} aria-hidden />}

      <aside
        aria-label="Carrinho"
        className={`fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-white shadow-2xl transition-[transform,visibility] duration-300 sm:max-w-md ${
          isCartOpen ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <h2 className={`${serif} text-2xl`}>O seu carrinho</h2>
          <button onClick={() => setIsCartOpen(false)} aria-label="Fechar carrinho" className="-mr-2 rounded-full p-2 text-zinc-500 hover:bg-zinc-100">
            <Icon d={I.close} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5">
          {cart.length === 0 ? (
            <div className="py-20 text-center">
              <p className="text-zinc-500">O carrinho está vazio.</p>
              <button onClick={() => setIsCartOpen(false)} className="mt-3 text-sm font-semibold text-red-600 hover:underline">
                Continuar a comprar
              </button>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-zinc-100">
                {cart.map((item) => (
                  <li key={item.id} className="flex gap-3 py-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#efe7dc]">
                      {item.imageUrl && <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-sm font-medium">{item.name}</p>
                        <button onClick={() => removeFromCart(item.id)} aria-label={`Remover ${item.name}`} className="-mr-1 rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600">
                          <Icon d={I.trash} className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <Stepper qty={item.quantity} max={item.stock} onDec={() => changeQty(item.id, -1)} onInc={() => changeQty(item.id, 1)} />
                        <span className="text-sm font-bold text-red-600">{fmt(item.price * item.quantity)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <form id="checkout-form" onSubmit={handleCheckout} className="space-y-3 pb-6 pt-2">
                <h3 className={`${serif} text-lg`}>Os seus dados</h3>
                <input required maxLength={100} autoComplete="name" placeholder="O seu nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
                <input required type="tel" inputMode="tel" autoComplete="tel" placeholder="Telefone (ex: 923111222)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
                <input required maxLength={250} autoComplete="street-address" placeholder="Endereço de entrega" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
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
              <span className="text-2xl font-bold text-red-600">{fmt(cartTotal)}</span>
            </div>
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="h-12 w-full rounded-full bg-red-600 text-base font-bold text-white shadow-lg shadow-red-600/25 transition hover:bg-red-700 disabled:opacity-60"
            >
              {submitting ? "A processar…" : "Finalizar pedido"}
            </button>
            {WHATSAPP && (
              <>
                <a
                  href={waUrl(WHATSAPP, orderMessage(store.businessName, cart, cartTotal, form))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#25d366] font-bold text-[#128c4a] transition hover:bg-[#25d366]/10"
                >
                  <Icon d={I.chat} className="h-5 w-5" /> Encomendar pelo WhatsApp
                </a>
                <p className="mt-2 text-center text-xs text-zinc-500">
                  "Finalizar pedido" regista o pedido na loja. O WhatsApp só envia a lista ao vendedor.
                </p>
              </>
            )}
          </div>
        )}
      </aside>

      {placed && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-2xl">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Icon d={I.check} className="h-8 w-8" />
            </div>
            <h2 className={`${serif} text-3xl`}>Pedido confirmado</h2>
            {placed.ref && <p className="mt-1 text-sm font-semibold text-zinc-700">Pedido {placed.ref}</p>}
            <p className="mt-2 text-zinc-500">O seu pedido foi enviado. O vendedor entrará em contacto brevemente.</p>
            {WHATSAPP && (
              <a
                href={waUrl(WHATSAPP, placed.message)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#25d366] font-bold text-white hover:brightness-95"
              >
                <Icon d={I.chat} className="h-5 w-5" /> Enviar pedido pelo WhatsApp
              </a>
            )}
            <button onClick={() => setPlaced(null)} className="mt-3 h-12 w-full rounded-full bg-zinc-900 font-semibold text-white hover:bg-zinc-800">
              Continuar a comprar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}