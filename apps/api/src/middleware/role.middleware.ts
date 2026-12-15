import type { NextFunction, Request, Response } from "express";

type Role = "OWNER" | "MANAGER" | "EMPLOYEE";

// Aceita requireRole("OWNER", "MANAGER") e requireRole(["OWNER", "MANAGER"])
export function requireRole(...allowed: Array<Role | Role[]>) {
  const roles = allowed.flat();
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.role || !roles.includes(req.role)) {
      res.status(403).json({
        error: { code: "FORBIDDEN", message: "Sem permissão para esta ação" },
      });
      return;
    }
    next();
  };
}