import { prisma } from "../../lib/prisma.js";

// Africa/Luanda = UTC+1, sem horário de verão (o servidor do Render corre em UTC)
const OFFSET_MS = 60 * 60 * 1000;
const DAY_MS = 24 * OFFSET_MS;

function startOfDay(now = new Date()): Date {
  const l = new Date(now.getTime() + OFFSET_MS);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate()) - OFFSET_MS);
}

function startOfMonth(now = new Date()): Date {
  const l = new Date(now.getTime() + OFFSET_MS);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), 1) - OFFSET_MS);
}

const localDateKey = (d: Date): string =>
  new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);

export type Summary = {
  todaySales: number;
  monthSales: number;
  monthCost: number;
  monthExpenses: number;
  estimatedProfit: number;
  todaySalesCount: number;
};

export async function getSummary(businessId: string): Promise<Summary> {
  const todayStart = startOfDay();
  const monthStart = startOfMonth();

  const [todayAgg, monthAgg, expensesAgg, soldItems] = await Promise.all([
    prisma.sale.aggregate({
      where: { businessId, status: "COMPLETED", createdAt: { gte: todayStart } },
      _sum: { total: true },
      _count: true,
    }),
    prisma.sale.aggregate({
      where: { businessId, status: "COMPLETED", createdAt: { gte: monthStart } },
      _sum: { total: true },
    }),
    prisma.expense.aggregate({
      where: { businessId, date: { gte: monthStart } },
      _sum: { amount: true },
    }),
    // Custo dos produtos vendidos no mês
    prisma.saleItem.findMany({
      where: { sale: { businessId, status: "COMPLETED", createdAt: { gte: monthStart } } },
      select: { quantity: true, unitCost: true, product: { select: { cost: true } } },
      take: 50000,
    }),
  ]);

  const todaySales = Number(todayAgg._sum.total ?? 0);
  const monthSales = Number(monthAgg._sum.total ?? 0);
  const monthExpenses = Number(expensesAgg._sum.amount ?? 0);
    const monthCost = soldItems.reduce((sum, i) => sum + i.quantity * Number(i.unitCost ?? i.product.cost), 0);

  return {
    todaySales,
    monthSales,
    monthCost,
    monthExpenses,
    estimatedProfit: monthSales - monthCost - monthExpenses,
    todaySalesCount: todayAgg._count,
  };
}

export type SalesChartPoint = {
  date: string;
  total: number;
  count: number;
};

export async function getSalesChart(businessId: string, days = 30): Promise<SalesChartPoint[]> {
  const from = new Date(startOfDay().getTime() - days * DAY_MS);

  const sales = await prisma.sale.findMany({
    where: { businessId, status: "COMPLETED", createdAt: { gte: from } },
    select: { createdAt: true, total: true },
  });

  const byDay = new Map<string, { total: number; count: number }>();
  for (let i = 0; i <= days; i++) {
    byDay.set(localDateKey(new Date(from.getTime() + i * DAY_MS)), { total: 0, count: 0 });
  }

  for (const sale of sales) {
    const entry = byDay.get(localDateKey(sale.createdAt));
    if (entry) {
      entry.total += Number(sale.total);
      entry.count += 1;
    }
  }

  return Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, data]) => ({ date, ...data }));
}

export type TopProduct = {
  productId: string;
  name: string;
  quantitySold: number;
  revenue: number;
};

export async function getTopProducts(businessId: string, limit = 5): Promise<TopProduct[]> {
  const grouped = await prisma.saleItem.groupBy({
    by: ["productId"],
    where: { sale: { businessId, status: "COMPLETED" } },
    _sum: { quantity: true, subtotal: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: limit,
  });

  if (grouped.length === 0) return [];

  const products = await prisma.product.findMany({
    where: { id: { in: grouped.map((g) => g.productId) } },
    select: { id: true, name: true },
  });

  const nameById = new Map(products.map((p) => [p.id, p.name]));

  return grouped.map((g) => ({
    productId: g.productId,
    name: nameById.get(g.productId) ?? "—",
    quantitySold: g._sum.quantity ?? 0,
    revenue: Number(g._sum.subtotal ?? 0),
  }));
}

export type LowStockProduct = {
  id: string;
  name: string;
  stock: number;
  minStock: number;
};

export async function getLowStock(businessId: string): Promise<LowStockProduct[]> {
  const products = await prisma.product.findMany({
    where: { businessId, active: true },
    select: { id: true, name: true, stock: true, minStock: true },
    orderBy: { stock: "asc" },
  });

  return products.filter((p) => p.stock <= p.minStock);
}