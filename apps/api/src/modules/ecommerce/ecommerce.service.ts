import { prisma } from "../../lib/prisma.js";
import type { CheckoutInput, CreateEcomProductInput } from "./ecommerce.schemas.js";

export class EcomError extends Error {
  constructor(public code: string, message: string, public statusCode = 400) {
    super(message);
    this.name = "EcomError";
  }
}

type OrderStatusValue = "PENDING" | "PAID" | "SHIPPED" | "DELIVERED" | "CANCELLED";

// --- LADO PÚBLICO (STORE) ---

export async function getPublicStore(businessId: string) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { name: true, whatsapp: true },
  });
  if (!business) throw new EcomError("NOT_FOUND", "Loja não encontrada", 404);

  const categories = await prisma.category.findMany({
    where: { businessId },
    orderBy: { name: "asc" },
  });

  const products = await prisma.ecomProduct.findMany({
    where: { businessId, active: true },
    orderBy: { createdAt: "desc" },
  });

  return {
    businessName: business.name,
    whatsapp: business.whatsapp,
    categories,
    products: products.map((p) => ({ ...p, price: Number(p.price) })),
  };
}

export async function processCheckout(input: CheckoutInput) {
  // Junta linhas repetidas do mesmo produto (evita contornar o limite por linha)
  const wanted = new Map<string, number>();
  for (const item of input.items) {
    wanted.set(item.productId, (wanted.get(item.productId) ?? 0) + item.quantity);
  }

  return prisma.$transaction(async (tx) => {
    let total = 0;
    const orderItemsData: Array<{ productId: string; quantity: number; unitPrice: number }> = [];

    for (const [productId, quantity] of wanted) {
      if (quantity > 100) {
        throw new EcomError("QUANTITY_LIMIT", "Quantidade máxima excedida para um produto", 400);
      }

      const product = await tx.ecomProduct.findFirst({
        where: { id: productId, businessId: input.businessId, active: true },
      });
      if (!product) throw new EcomError("PRODUCT_NOT_FOUND", "Produto não encontrado", 404);

      // Descontar o stock é atómico: dois pedidos ao mesmo tempo nunca deixam o stock negativo
      const updated = await tx.ecomProduct.updateMany({
        where: {
          id: product.id,
          businessId: input.businessId,
          active: true,
          stock: { gte: quantity },
        },
        data: { stock: { decrement: quantity } },
      });
      if (updated.count === 0) {
        throw new EcomError("INSUFFICIENT_STOCK", `Stock insuficiente para ${product.name}`, 400);
      }

      const unitPrice = Number(product.price);
      total += unitPrice * quantity;
      orderItemsData.push({ productId: product.id, quantity, unitPrice });
    }

    const order = await tx.order.create({
      data: {
        businessId: input.businessId,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerAddress: input.customerAddress,
        total,
        items: { create: orderItemsData },
      },
    });

    return { ...order, total: Number(order.total) };
  });
}

// --- LADO ADMIN (GESTÃO) ---

export async function createCategory(businessId: string, name: string) {
  const slug = name.toLowerCase().replace(/\s+/g, "-").replace(/[^\w-]+/g, "");
  return prisma.category.create({
    data: { businessId, name, slug },
  });
}

export async function listAdminProducts(businessId: string) {
  const items = await prisma.ecomProduct.findMany({
    where: { businessId },
    include: { category: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return items.map((p) => ({ ...p, price: Number(p.price) }));
}

export async function createEcomProduct(businessId: string, input: CreateEcomProductInput) {
  if (input.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: input.categoryId, businessId },
      select: { id: true },
    });
    if (!category) throw new EcomError("CATEGORY_NOT_FOUND", "Categoria não encontrada", 404);
  }

  const product = await prisma.ecomProduct.create({
    data: { businessId, ...input, price: input.price },
  });
  return { ...product, price: Number(product.price) };
}

export async function listOrders(businessId: string) {
  const orders = await prisma.order.findMany({
    where: { businessId },
    include: { items: { include: { product: { select: { name: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  return orders.map((o) => ({ ...o, total: Number(o.total) }));
}

export async function updateOrderStatus(businessId: string, orderId: string, status: OrderStatusValue) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, businessId },
      include: { items: true },
    });

    if (!order) throw new EcomError("NOT_FOUND", "Pedido não encontrado", 404);
    if (order.status === "CANCELLED") {
      throw new EcomError("ORDER_CANCELLED", "Um pedido cancelado não pode ser alterado", 409);
    }

    // Cancelar devolve o stock reservado
    if (status === "CANCELLED") {
      for (const item of order.items) {
        await tx.ecomProduct.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }

    const updated = await tx.order.update({
      where: { id: orderId },
      data: { status },
    });

    return { ...updated, total: Number(updated.total) };
  });
}
export async function getStoreSettings(businessId: string) {
  const b = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true, name: true, whatsapp: true },
  });
  if (!b) throw new EcomError("NOT_FOUND", "Negócio não encontrado", 404);
  return { businessId: b.id, name: b.name, whatsapp: b.whatsapp };
}

export async function updateStoreSettings(businessId: string, whatsapp: string | null) {
  const b = await prisma.business.update({
    where: { id: businessId },
    data: { whatsapp },
    select: { id: true, name: true, whatsapp: true },
  });
  return { businessId: b.id, name: b.name, whatsapp: b.whatsapp };
}