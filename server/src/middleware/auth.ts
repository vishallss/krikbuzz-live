import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { UserRole } from "@krikbuzz/shared";
export interface AuthRequest extends Request {
  auth?: {
    userId: string;
    role: UserRole;
  };
}
export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const value = req.header("authorization");
  if (!value?.startsWith("Bearer "))
    return res.status(401).json({ error: "unauthorized", message: "Bearer token required" });
  try {
    req.auth = jwt.verify(value.slice(7), process.env.JWT_SECRET!) as {
      userId: string;
      role: UserRole;
    };
    next();
  }
  catch {
    return res.status(401).json({ error: "unauthorized", message: "Invalid or expired token" });
  }
}
export function requireRole(role: UserRole) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.auth)
      return res.status(401).json({ error: "unauthorized", message: "Authentication required" }); if (req.auth.role !== role)
      return res.status(403).json({ error: "forbidden", message: "Insufficient permissions" }); next();
  };
}

