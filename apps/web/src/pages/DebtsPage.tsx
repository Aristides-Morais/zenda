import { useEffect, useState, type FormEvent } from "react";
import { MessageCircle } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { Modal } from "../components/Modal";
import { Alert, EmptyState, Field, ListSkeleton, SearchInput } from "../components/ui";
import { useAuth } from "../features/auth/AuthContext";
import { formatDateTime, kz } from "../lib/format";
import * as debtsApi from "../features/debts/debts.api";
import type { DebtDetail, DebtList } from "../features/debts/debts.api";

type PayMethod = "Dinheiro" | "Multicaixa Express" | "Transferência";
const PAY_METHODS: PayMethod[] = ["Dinheiro", "Multicaixa Express", "Transferência"];

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("pt-AO", { timeZone: "Africa/Luanda" });
const plain = (s: string) => s.replace(/[\u00A0\u202F]/g, " ");

function waNumber(phone: string | null): string | null {
  if (!phone) return null;
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("244") && d.length === 12) return d;
  if (d.length === 9) return `244${d}`;
  return null;
}

function Stat({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "red" }) {
  return (
    <div className="card p-4 md:p-5">
      <div className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</div>
      <div className={`truncate text-lg font-semibold tabular-nums sm:text-2xl ${tone === "red" ? "text-red-600" : "text-zinc-900"}`}>{value}</div>
    </div>
  );
}

function DebtDetailModal({ customerId, onClose, onChanged }: { customerId: string; onClose: () => void; onChanged: () => void }) {
  const { business } = useAuth();
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ v: number; data?: DebtDetail; error?: string } | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PayMethod>("Dinheiro");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    debtsApi
      .getDebt(customerId)
      .then((data) => {
        if (!cancelled) setResult({ v: version, data });
      })
      .catch((err: unknown) => {
        if (!cancelled) setResult({ v: version, error: err instanceof Error ? err.message : "Não foi possível carregar a dívida." });
      });
    return () => {
      cancelled = true;
    };
  }, [customerId, version]);

  const current = result && result.v === version ? result : null;
  const data = current?.data;

  async function pay(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    const value = Number(amount);
    if (!value || value <= 0) {
      setFormError("Indique um valor maior que zero.");
      return;
    }
    if (value > data.balance) {
      setFormError(`O valor não pode ser maior que a dívida (${kz.format(data.balance)}).`);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await debtsApi.registerPayment(customerId, { amount: value, method, note: note.trim() || undefined });
      setAmount("");
      setNote("");
      setVersion((v) => v + 1);
      onChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Não foi possível registar o pagamento.");
    } finally {
      setSaving(false);
    }
  }

  const wa = data ? waNumber(data.customer.phone) : null;
  const reminder = data
    ? plain(
        `Olá ${data.customer.name}! Passamos para lembrar que tem um valor em aberto de ${kz.format(data.balance)} na ${business?.name ?? "nossa loja"}. Quando puder, pode regularizar? Obrigado!`
      )
    : "";

  return (
    <Modal open onClose={onClose} title={data?.customer.name ?? "Dívida"} size="lg">
      {!current ? (
        <div className="space-y-2" aria-busy="true">
          <div className="h-16 animate-pulse rounded-xl bg-zinc-100" />
          <div className="h-24 animate-pulse rounded-xl bg-zinc-100" />
        </div>
      ) : current.error || !data ? (
        <Alert>{current.error ?? "Cliente não encontrado."}</Alert>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-zinc-50 p-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Dívida atual</p>
              <p className={`text-2xl font-bold tabular-nums ${data.balance > 0 ? "text-red-600" : "text-emerald-600"}`}>{kz.format(data.balance)}</p>
              {data.customer.phone && <p className="mt-0.5 text-sm text-zinc-500">{data.customer.phone}</p>}
            </div>
            {data.balance > 0 && wa && (
              <a
                href={`https://wa.me/${wa}?text=${encodeURIComponent(reminder)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary shrink-0"
              >
                <MessageCircle className="h-4 w-4" /> Lembrar
              </a>
            )}
          </div>

          {data.balance > 0 ? (
            <form onSubmit={pay} className="space-y-3 rounded-xl border border-zinc-200 p-4">
              <h3 className="font-semibold">Registar pagamento</h3>
              {formError && <Alert>{formError}</Alert>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Valor (Kz)">
                  <input type="number" inputMode="decimal" min="0" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="input" placeholder="0" />
                </Field>
                <Field label="Método">
                  <select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)} className="input">
                    {PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Nota (opcional)">
                <input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} className="input" />
              </Field>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setAmount(String(data.balance))} className="btn-secondary">Pagar tudo</button>
                <button type="submit" disabled={saving} className="btn-primary">{saving ? "A guardar…" : "Registar pagamento"}</button>
              </div>
            </form>
          ) : (
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Este cliente não tem dívidas em aberto.</p>
          )}

          {data.creditSales.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold">Vendas a crédito</h3>
              <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                {data.creditSales.map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">{s.number ? `Venda #${String(s.number).padStart(4, "0")}` : "Venda"}</p>
                      <p className="text-xs text-zinc-500">{formatDateTime(s.createdAt)}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-medium">{kz.format(s.total)}</p>
                      <p className="text-xs text-zinc-500">Entrada {kz.format(s.amountPaid)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.payments.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold">Pagamentos recebidos</h3>
              <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                {data.payments.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">{p.method}</p>
                      <p className="text-xs text-zinc-500">{formatDateTime(p.createdAt)}{p.note ? ` · ${p.note}` : ""}</p>
                    </div>
                    <span className="font-medium tabular-nums text-emerald-600">+ {kz.format(p.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function DebtsPage() {
  const [search, setSearch] = useState("");
  const [all, setAll] = useState(false);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: DebtList; error?: string } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const key = `${search}|${all}|${reload}`;

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      debtsApi
        .listDebts(search, all)
        .then((data) => {
          if (!cancelled) setResult({ key, data });
        })
        .catch((err: unknown) => {
          if (!cancelled) setResult({ key, error: err instanceof Error ? err.message : "Não foi possível carregar as dívidas." });
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [search, all, key]);

  const current = result?.key === key ? result : null;
  const data = current?.data;

  return (
    <>
      <PageHeader title="Dívidas" subtitle="Quem lhe deve e quanto" />

      <div className="space-y-5 p-4 md:p-8">
        <div className="grid grid-cols-2 gap-3 md:gap-4">
          <Stat label="Total em dívida" value={kz.format(data?.totals.totalOwed ?? 0)} tone="red" />
          <Stat label="Clientes devedores" value={String(data?.totals.debtorsCount ?? 0)} />
        </div>

        <div className="inline-flex rounded-full border border-zinc-200 bg-white p-1">
          {[
            [false, "Em dívida"],
            [true, "Todos os clientes"],
          ].map(([value, label]) => (
            <button
              key={String(label)}
              onClick={() => setAll(value as boolean)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${all === value ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"}`}
            >
              {label as string}
            </button>
          ))}
        </div>

        <div className="card overflow-hidden">
          <SearchInput value={search} onChange={setSearch} placeholder="Pesquisar por nome ou telefone" />

          {!current ? (
            <ListSkeleton />
          ) : current.error ? (
            <div className="px-6 py-12 text-center text-sm text-red-600">{current.error}</div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title={search ? "Nenhum resultado" : all ? "Ainda não há clientes" : "Sem dívidas em aberto"}
              text={
                search
                  ? "Tente outro nome ou telefone."
                  : "Quando vender a crédito no caixa, o cliente aparece aqui com o valor em falta."
              }
            />
          ) : (
            <>
              <ul className="divide-y divide-zinc-100 md:hidden">
                {data.items.map((d) => (
                  <li key={d.id}>
                    <button onClick={() => setOpenId(d.id)} className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-zinc-50">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-900">{d.name}</p>
                        <p className="text-xs text-zinc-500">{d.phone || "Sem telefone"}</p>
                      </div>
                      <span className={`shrink-0 font-semibold tabular-nums ${d.balance > 0 ? "text-red-600" : "text-zinc-400"}`}>{kz.format(d.balance)}</span>
                    </button>
                  </li>
                ))}
              </ul>

              <table className="hidden w-full text-left text-sm md:table">
                <thead className="bg-zinc-50 text-xs font-medium text-zinc-500">
                  <tr>
                    <th className="px-5 py-3">Cliente</th>
                    <th className="px-5 py-3">Telefone</th>
                    <th className="px-5 py-3">Última compra</th>
                    <th className="px-5 py-3 text-right">Em dívida</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {data.items.map((d) => (
                    <tr
                      key={d.id}
                      tabIndex={0}
                      onClick={() => setOpenId(d.id)}
                      onKeyDown={(e) => e.key === "Enter" && setOpenId(d.id)}
                      className="cursor-pointer hover:bg-zinc-50/70"
                    >
                      <td className="px-5 py-3 font-medium text-zinc-900">{d.name}</td>
                      <td className="px-5 py-3 text-zinc-600">{d.phone || "—"}</td>
                      <td className="px-5 py-3 text-zinc-600">{d.lastSaleAt ? fmtDate(d.lastSaleAt) : "—"}</td>
                      <td className={`px-5 py-3 text-right font-semibold tabular-nums ${d.balance > 0 ? "text-red-600" : "text-zinc-400"}`}>{kz.format(d.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>

      {openId && (
        <DebtDetailModal key={openId} customerId={openId} onClose={() => setOpenId(null)} onChanged={() => setReload((r) => r + 1)} />
      )}
    </>
  );
}