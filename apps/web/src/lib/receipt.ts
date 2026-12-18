import type { jsPDF } from "jspdf";
import type { SaleDetail } from "../features/reports/reports.api";
import { kz } from "./format";

// O Intl usa espaços especiais que o PDF não desenha bem
const plain = (s: string) => s.replace(/[\u00A0\u202F]/g, " ");

export const money = (n: number) => plain(kz.format(n));

export const receiptNumber = (sale: { id: string; number?: number | null }) =>
  sale.number ? `#${String(sale.number).padStart(4, "0")}` : `#${sale.id.slice(-6).toUpperCase()}`;

export const receiptDate = (iso: string) =>
  plain(new Date(iso).toLocaleString("pt-AO", { timeZone: "Africa/Luanda", dateStyle: "short", timeStyle: "short" }));

export function receiptText(sale: SaleDetail): string {
  const lines = [`*${sale.businessName}*`, `Recibo ${receiptNumber(sale)} - ${receiptDate(sale.createdAt)}`, ""];
  for (const i of sale.items) lines.push(`${i.quantity}x ${i.name} - ${money(i.subtotal)}`);
  lines.push("", `*Total: ${money(sale.total)}*`);
  if (sale.amountPaid < sale.total) {
    lines.push(`Pago: ${money(sale.amountPaid)}`, `*Em dívida: ${money(sale.total - sale.amountPaid)}*`);
  }
  lines.push("Obrigado pela preferência!");
  return lines.join("\n");
}

export async function buildReceiptPdf(sale: SaleDetail): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const W = 80;
  const M = 5;
  const INNER = W - M * 2;

  const render = (doc: jsPDF): number => {
    let y = M + 4;

    const center = (text: string, size: number, bold = false) => {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(size);
      for (const line of doc.splitTextToSize(text, INNER) as string[]) {
        doc.text(line, W / 2, y, { align: "center" });
        y += size * 0.42;
      }
    };

    const row = (left: string, right: string, size = 9, bold = false) => {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(size);
      doc.text(left, M, y);
      doc.text(right, W - M, y, { align: "right" });
      y += size * 0.42 + 0.8;
    };

    const rule = () => {
      y += 1;
      doc.setDrawColor(170);
      doc.setLineDashPattern([0.8, 0.8], 0);
      doc.line(M, y, W - M, y);
      doc.setLineDashPattern([], 0);
      y += 4;
    };

    center(sale.businessName, 13, true);
    y += 1;
    center(`Recibo ${receiptNumber(sale)}`, 9);
    center(receiptDate(sale.createdAt), 9);
    if (sale.customerName) center(`Cliente: ${sale.customerName}`, 9);
    if (sale.sellerName) center(`Vendedor: ${sale.sellerName}`, 9);
    rule();

    for (const it of sale.items) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(0);
      for (const line of doc.splitTextToSize(it.name, INNER) as string[]) {
        doc.text(line, M, y);
        y += 3.9;
      }
      doc.setTextColor(90);
      row(`${it.quantity} x ${money(it.unitPrice)}`, money(it.subtotal), 8.5);
      doc.setTextColor(0);
      y += 1;
    }

    rule();
    row("TOTAL", money(sale.total), 12, true);
    if (sale.amountPaid < sale.total) {
      row("Pago", money(sale.amountPaid), 9);
      row("Em dívida", money(sale.total - sale.amountPaid), 10, true);
    }
    if (sale.paymentMethod) center(`Pagamento: ${sale.paymentMethod}`, 8.5);
    y += 3;
    center("Obrigado pela preferência!", 9);
    return y;
  };

  // 1.ª passagem só mede a altura; 2.ª desenha na página com a altura certa
  const height = Math.max(render(new jsPDF({ unit: "mm", format: [W, 1500] })) + M, 60);
  const doc = new jsPDF({ unit: "mm", format: [W, height] });
  render(doc);
  return doc.output("blob");
}

export async function shareReceiptPdf(sale: SaleDetail): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await buildReceiptPdf(sale);
  const name = `recibo-${receiptNumber(sale).slice(1)}.pdf`;
  const file = new File([blob], name, { type: "application/pdf" });

  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `Recibo ${receiptNumber(sale)}` });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}