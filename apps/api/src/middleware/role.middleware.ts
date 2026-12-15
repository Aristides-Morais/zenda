import type { NextFunction, Request, Response } from "express";

type Role = "OWNER" | "MANAGER" | "EMPLOYEE";

export function requireRole(...roles: Role[]) {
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