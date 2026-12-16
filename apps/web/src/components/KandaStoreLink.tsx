import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, MessageCircle } from "lucide-react";
import { Alert } from "./ui";
import { apiFetch } from "../lib/api";

type Settings = { businessId: string; name: string; whatsapp: string | null };

const STORE_URL = (import.meta.env.VITE_STORE_URL as string | undefined) || "https://kanda-web-cyan.vercel.app";
const localPart = (w: string | null) => (w ? w.replace(/^244/, "") : "");

export function KandaStoreLink() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch<Settings>("/api/v1/ecom/settings")
      .then((s) => {
        if (cancelled) return;
        setSettings(s);
        setPhone(localPart(s.whatsapp));
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Não foi possível carregar as definições da loja.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const link = settings ? `${STORE_URL}/?loja=${encodeURIComponent(settings.businessId)}` : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage({ ok: false, text: "Não foi possível copiar. Selecione o link e copie manualmente." });
    }
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const s = await apiFetch<Settings>("/api/v1/ecom/settings", {
        method: "PATCH",
        body: JSON.stringify({ whatsapp: phone }),
      });
      setSettings(s);
      setPhone(localPart(s.whatsapp));
      setMessage({ ok: true, text: s.whatsapp ? "Número guardado." : "Número removido." });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Não foi possível guardar o número." });
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return <div className="mb-5"><Alert>{loadError}</Alert></div>;
  if (!settings) return <div className="mb-5 h-40 animate-pulse rounded-xl bg-white" aria-busy="true" />;

  const shareHref = `https://wa.me/?text=${encodeURIComponent(`Veja a nossa loja online: ${link}`)}`;

  return (
    <section className="card mb-5 p-4 md:p-5">
      <h2 className="font-semibold text-zinc-900">Link da sua loja</h2>
      <p className="mt-0.5 text-sm text-zinc-500">Envie este link aos clientes para verem os produtos e encomendarem.</p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Link da loja" className="input flex-1 text-sm" />
        <div className="flex gap-2">
          <button onClick={copy} className="btn-secondary flex-1 sm:flex-none">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
          <a href={link} target="_blank" rel="noopener noreferrer" className="btn-secondary flex-1 sm:flex-none">
            <ExternalLink className="h-4 w-4" /> Abrir
          </a>
          <a href={shareHref} target="_blank" rel="noopener noreferrer" className="btn-secondary flex-1 sm:flex-none">
            <MessageCircle className="h-4 w-4" /> Partilhar
          </a>
        </div>
      </div>

      <div className="mt-5 border-t border-zinc-100 pt-4">
        <label htmlFor="wa" className="label">WhatsApp para receber encomendas</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex flex-1 items-center rounded-lg border border-zinc-300 bg-white focus-within:border-zinc-900 focus-within:ring-2 focus-within:ring-zinc-900/10">
            <span className="pl-3 text-sm text-zinc-500">+244</span>
            <input
              id="wa"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="923111222"
              className="w-full rounded-lg bg-transparent px-2 py-2.5 text-base outline-none sm:py-2 sm:text-sm"
            />
          </div>
          <button onClick={save} disabled={saving} className="btn-primary">{saving ? "A guardar…" : "Guardar número"}</button>
        </div>
        {message && (
          <p className={`mt-2 text-sm ${message.ok ? "text-emerald-700" : "text-red-600"}`} role={message.ok ? "status" : "alert"}>
            {message.text}
          </p>
        )}
        <p className="mt-2 text-xs text-zinc-500">Sem número guardado, a loja funciona, mas sem os botões de WhatsApp.</p>
      </div>
    </section>
  );
}