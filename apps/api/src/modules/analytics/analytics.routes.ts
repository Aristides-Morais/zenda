import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { requireBusiness } from "../../middleware/business.middleware.js";
import { requireRole } from "../../middleware/role.middleware.js";
import { getDashboardMetrics } from "./analytics.service.js";

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);
analyticsRouter.use(requireBusiness);
// Apenas o Dono e o Gerente podem ver os relatórios avançados
analyticsRouter.use(requireRole(["OWNER", "MANAGER"]));

analyticsRouter.get("/", async (req, res, next) => {
  try {
    const startDate = req.query.start as string | undefined;
    const endDate = req.query.end as string | undefined;
    
    const data = await getDashboardMetrics(req.businessId!, startDate, endDate);
    res.json(data);
  } catch (err) {
    next(err);
  }
});