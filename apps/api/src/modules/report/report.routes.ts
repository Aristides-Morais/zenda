import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { requireBusiness } from "../../middleware/business.middleware.js";
import { salesReport, saleReceipt } from "./report.service.js";

export const reportRouter = Router();

const querySchema = z.object({
  period: z.enum(["day", "month", "year"]),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (use AAAA-MM-DD)")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Data inválida")
    .refine((v) => {
      const y = Number(v.slice(0, 4));
      return y >= 2000 && y <= 2100;
    }, "Ano fora do intervalo"),
});

const idSchema = z.object({ id: z.string().min(1).max(40) });

// Os totais do negócio só são visíveis a Dono e Gestor
function requireManager(req: Request, res: Response, next: NextFunction): void {
  if (req.role === "EMPLOYEE") {
    res.status(403).json({
      error: { code: "FORBIDDEN", message: "Sem permissão para ver relatórios" },
    });
    return;
  }
  next();
}

reportRouter.use(requireAuth, requireBusiness);

reportRouter.get("/sales", requireManager, async (req, res, next) => {
  try {
    const { period, date } = querySchema.parse(req.query);
    res.json(await salesReport(req.businessId!, period, date));
  } catch (err) {
    next(err);
  }
});

// Recibo: um funcionário só vê as vendas que ele próprio fez
reportRouter.get("/sales/:id", async (req, res, next) => {
  try {
    const { id } = idSchema.parse(req.params);
    const onlyUserId = req.role === "EMPLOYEE" ? req.user!.sub : undefined;
    const sale = await saleReceipt(req.businessId!, id, onlyUserId);
    if (!sale) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Venda não encontrada" } });
      return;
    }
    res.json(sale);
  } catch (err) {
    next(err);
  }
});