import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { requireBusiness } from "../../middleware/business.middleware.js";
import { requireRole } from "../../middleware/role.middleware.js";
import { getDebtor, listDebtors, registerPayment } from "./debt.service.js";

export const debtRouter = Router();

debtRouter.use(requireAuth, requireBusiness, requireRole("OWNER", "MANAGER"));

const idSchema = z.object({ customerId: z.string().min(1).max(40) });

const listQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  all: z.enum(["1", "0"]).optional(),
});

const paymentSchema = z.object({
  amount: z.number().positive("O valor deve ser maior que zero").max(1_000_000_000),
  method: z.enum(["Dinheiro", "Multicaixa Express", "Transferência"]),
  note: z.string().trim().max(200).optional().nullable(),
});

debtRouter.get("/", async (req, res, next) => {
  try {
    const { q, all } = listQuerySchema.parse(req.query);
    res.json(await listDebtors(req.businessId!, q, all === "1"));
  } catch (err) {
    next(err);
  }
});

debtRouter.get("/:customerId", async (req, res, next) => {
  try {
    const { customerId } = idSchema.parse(req.params);
    res.json(await getDebtor(req.businessId!, customerId));
  } catch (err) {
    next(err);
  }
});

debtRouter.post("/:customerId/payments", async (req, res, next) => {
  try {
    const { customerId } = idSchema.parse(req.params);
    const input = paymentSchema.parse(req.body);
    const result = await registerPayment(req.businessId!, req.user!.sub, customerId, input);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});