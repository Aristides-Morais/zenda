import { prisma } from "../../lib/prisma.js";

export type Period = "day" | "month" | "year";

const OFFSET_MS = 60 * 60 * 1000; // Africa/Luanda = UTC+1, sem horário de verão
const MAX_SALES = 5000;
const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function getRange(period: Period, date: string) {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const start =
    period === "day" ? Date.UTC(y, m - 1, d) : period === "month" ? Date.UTC(y, m - 1, 1) : Date.UTC(y, 0, 1);
  const end =
    period === "day" ? Date.UTC(y, m - 1, d + 1) : period === "month" ? Date.UTC(y, m, 1) : Date.UTC(y + 1, 0, 1);
  return { from: new Date(start - OFFSET_MS), to: new Date(end - OFFSET_MS), year: y, month: m };
}

function buildSeries(period: Period, year: number, month: number, rows: { createdAt: Date; total: number }[]) {
  const size = period === "day" ? 24 : period === "month" ? new Date(Date.UTC(year, month, 0)).getUTCDate() : 12;
  const labels = Array.from({ length: size }, (_, i) =>
    period === "day" ? `${i}h` : period === "month" ? String(i + 1) : (MONTHS[i] ?? "")
  );
  const totals = new Array<number>(size).fill(0);

  for (const r of rows) {
    const local = new Date(r.createdAt.getTime() + OFFSET_MS);
    const idx =
      period === "day" ? local.getUTCHours() : period === "month" ? local.getUTCDate() - 1 : local.getUTCMonth();
    if (idx >= 0 && idx < size) totals[idx] = (totals[idx] ?? 0) + r.total;
  }

  return labels.map((label, i) => ({ label, total: totals[i] ?? 0 }));
}

export async function salesReport(businessId: string, period: Period, date: string) {
  const { from, to, year, month } = getRange(period, date);
  const where = { businessId, status: "COMPLETED" as const, createdAt: { gte: from, lt: to } };

  const [agg, rows, items] = await Promise.all([
    prisma.sale.aggregate({ where, _sum: { total: true }, _count: { _all: true } }),
    prisma.sale.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: MAX_SALES,
      select: {
        id: true,
        number: true,
        createdAt: true,
        total: true,
        customer: { select: { name: true } },
        user: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.saleItem.findMany({
      where: { sale: where },
      take: 50000,
      select: { quantity: true, subtotal: true, unitCost: true, product: { select: { cost: true } } },
    }),
  ]);

  const total = Number(agg._sum.total ?? 0);
  const count = agg._count._all;

  let itemsSold = 0;
  let profit = 0;
  for (const i of items) {
    itemsSold += i.quantity;
    profit += Number(i.subtotal) - i.quantity * Number(i.unitCost ?? i.product.cost);
  }

  const sales = rows.map((s) => ({
    id: s.id,
    number: s.number,
    createdAt: s.createdAt.toISOString(),
    total: Number(s.total),
    customerName: s.customer?.name ?? null,
    sellerName: s.user.name,
    itemsCount: s._count.items,
  }));

  return {
    period,
    from: from.toISOString(),
    to: to.toISOString(),
    summary: { total, count, itemsSold, averageTicket: count > 0 ? total / count : 0, profit },
    series: buildSeries(
      period,
      year,
      month,
      rows.map((r) => ({ createdAt: r.createdAt, total: Number(r.total) }))
    ),
    sales,
    truncated: count > rows.length,
  };
}

export async function saleReceipt(businessId: string, id: string, onlyUserId?: string) {
  const sale = await prisma.sale.findFirst({
    where: { id, businessId, ...(onlyUserId ? { userId: onlyUserId } : {}) },
    include: {
      business: { select: { name: true } },
      customer: { select: { name: true, phone: true } },
      user: { select: { name: true } },
      items: { include: { product: { select: { name: true, sku: true } } } },
    },
  });

  if (!sale) return null;

  return {
    id: sale.id,
    createdAt: sale.createdAt.toISOString(),
    total: Number(sale.total),
    number: sale.number,
    paymentMethod: sale.paymentMethod,
    amountPaid: Number(sale.amountPaid ?? sale.total),
    businessName: sale.business.name,
    customerName: sale.customer?.name ?? null,
    customerPhone: sale.customer?.phone ?? null,
    sellerName: sale.user.name,
    items: sale.items.map((i) => ({
      name: i.product.name,
      sku: i.product.sku,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      subtotal: Number(i.subtotal),
    })),
  };
}
