import { prisma } from "../../lib/prisma.js";

export async function getDashboardMetrics(businessId: string, startDate?: string, endDate?: string) {
  const now = new Date();
  const start = startDate ? new Date(startDate) : new Date(now.setDate(now.getDate() - 30));
  const end = endDate ? new Date(endDate) : new Date();

  // 1. Receita Total e Nº de Vendas
  const salesAgg = await prisma.sale.aggregate({
    where: {
      businessId,
      status: "COMPLETED",
      createdAt: { gte: start, lte: end },
    },
    _sum: { total: true },
    _count: { id: true },
  });

  // 2. Ticket Médio
  const totalRevenue = Number(salesAgg._sum.total || 0);
  const totalSales = salesAgg._count.id || 0;
  const averageTicket = totalSales > 0 ? totalRevenue / totalSales : 0;

  // 3. Total de Clientes Únicos
  const uniqueCustomers = await prisma.sale.groupBy({
    by: ["customerId"],
    where: {
      businessId,
      status: "COMPLETED",
      customerId: { not: null },
      createdAt: { gte: start, lte: end },
    },
  });

  // 4. Vendas por Dia (Query Corrigida com CamelCase)
  const salesByDay = await prisma.$queryRaw<Array<{ date: Date; total: number }>>`
    SELECT DATE("createdAt") as date, SUM(total) as total
    FROM sales
    WHERE "businessId" = ${businessId}
      AND status = 'COMPLETED'
      AND "createdAt" >= ${start}
      AND "createdAt" <= ${end}
    GROUP BY DATE("createdAt")
    ORDER BY date ASC
  `;

  // 5. Top 5 Produtos
  const topProducts = await prisma.saleItem.groupBy({
    by: ["productId"],
    where: {
      sale: {
        businessId,
        status: "COMPLETED",
        createdAt: { gte: start, lte: end },
      },
    },
    _sum: { quantity: true, subtotal: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 5,
  });

  const productIds = topProducts.map((p) => p.productId);
  const productsInfo = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, name: true },
  });

  const formattedTopProducts = topProducts.map((tp) => ({
    name: productsInfo.find((p) => p.id === tp.productId)?.name || "Desconhecido",
    quantity: tp._sum.quantity || 0,
    revenue: Number(tp._sum.subtotal || 0),
  }));

  return {
    kpis: {
      totalRevenue,
      totalSales,
      averageTicket,
      totalCustomers: uniqueCustomers.length,
    },
    salesByDay,
    topProducts: formattedTopProducts,
  };
}