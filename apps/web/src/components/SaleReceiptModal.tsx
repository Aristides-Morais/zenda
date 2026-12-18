import { useEffect, useState } from "react";
import { FileDown, MessageCircle, Printer } from "lucide-react";
import { Modal } from "./Modal";
import { Alert } from "./ui";
import { getSaleReceipt, type SaleDetail } from "../features/reports/reports.api";
import { money, receiptDate, receiptNumber, receiptText, shareReceiptPdf } from "../lib/receipt";

type State = { id: string; sale?: SaleDetail; error?: string };

export function SaleReceiptModal({
  saleId,
  onClose,
  doneLabel = "Fechar",
}: {
  saleId: string | null;
  onClose: () => void;
  doneLabel?: string;
}) {
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!saleId) return;
    let cancelled = false;
    getSaleReceipt(saleId)
      .then((sale) => {
        if (!cancelled) setState({ id: saleId, sale });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({ id: saleId, error: err instanceof Error ? err.message : "Não foi possível carregar a venda." });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [saleId]);

  const current = state && state.id === saleId ? state : null;
  const sale = current?.sale;

  async function handlePdf() {
    if (!sale) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await shareReceiptPdf(sale);
      if (result === "downloaded") setNotice("PDF guardado no seu dispositivo.");
    } catch {
      setNotice("Não foi possível gerar o PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={!!saleId} onClose={onClose} title="Recibo da venda">
      {!current ? (
        <div className="space-y-2" aria-busy="true">
          <div className="h-5 w-2/3 animate-pulse rounded bg-zinc-100" />
          <div className="h-5 w-1/2 animate-pulse rounded bg-zinc-100" />
          <div className="h-24 animate-pulse rounded bg-zinc-100" />
        </div>
      ) : current.error || !sale ? (
        <Alert>{current.error ?? "Venda não encontrada."}</Alert>
      ) : (
        <>
          <div className="print-area rounded-lg border border-zinc-200 bg-white p-5 text-zinc-900">
            <div className="text-center">
              <p className="text-lg font-semibold">{sale.businessName}</p>
              <p className="text-xs text-zinc-500">Recibo {receiptNumber(sale)}</p>
              <p className="text-xs text-zinc-500">{receiptDate(sale.createdAt)}</p>
            </div>

            {(sale.customerName || sale.sellerName) && (
              <div className="mt-3 space-y-0.5 text-center text-xs text-zinc-600">
                {sale.customerName && <p>Cliente: {sale.customerName}</p>}
                {sale.sellerName && <p>Vendedor: {sale.sellerName}</p>}
              </div>
            )}

            <ul className="mt-4 divide-y divide-dashed divide-zinc-200 border-y border-dashed border-zinc-300">
              {sale.items.map((i, idx) => (
                <li key={idx} className="py-2.5 text-sm">
                  <p className="font-medium">{i.name}</p>
                  <div className="flex justify-between text-xs text-zinc-500">
                    <span>{i.quantity} x {money(i.unitPrice)}</span>
                    <span className="font-medium tabular-nums text-zinc-800">{money(i.subtotal)}</span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex items-center justify-between">
              <span className="font-semibold">TOTAL</span>
              <span className="text-xl font-bold tabular-nums">{money(sale.total)}</span>
            </div>

            {sale.amountPaid < sale.total && (
              <div className="mt-2 space-y-1 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Pago</span>
                  <span className="tabular-nums">{money(sale.amountPaid)}</span>
                </div>
                <div className="flex justify-between font-semibold text-red-600">
                  <span>Em dívida</span>
                  <span className="tabular-nums">{money(sale.total - sale.amountPaid)}</span>
                </div>
              </div>
            )}

            {sale.paymentMethod && (
              <p className="mt-3 text-center text-xs text-zinc-500">Pagamento: {sale.paymentMethod}</p>
            )}
            <p className="mt-4 text-center text-xs text-zinc-500">Obrigado pela preferência!</p>
          </div>

          <div className="no-print mt-4 space-y-3">
            {notice && <p className="text-center text-sm text-zinc-600">{notice}</p>}
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => window.print()} className="btn-secondary flex-col gap-1 px-2! py-3!">
                <Printer className="h-5 w-5" />
                <span className="text-xs">Imprimir</span>
              </button>
              <button onClick={handlePdf} disabled={busy} className="btn-secondary flex-col gap-1 px-2! py-3!">
                <FileDown className="h-5 w-5" />
                <span className="text-xs">{busy ? "A gerar…" : "PDF"}</span>
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(receiptText(sale))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary flex-col gap-1 px-2! py-3!"
              >
                <MessageCircle className="h-5 w-5" />
                <span className="text-xs">WhatsApp</span>
              </a>
            </div>
            <button onClick={onClose} className="btn-primary w-full">{doneLabel}</button>
          </div>
        </>
      )}
    </Modal>
  );
}