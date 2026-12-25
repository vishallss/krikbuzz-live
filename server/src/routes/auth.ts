import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User } from "../models/User.js";
export const authRouter = Router();
const signupLimit = rateLimit({ windowMs: 10 * 60000, limit: 10, standardHeaders: true, legacyHeaders: false });
const loginLimit = rateLimit({ windowMs: 10 * 60000, limit: 10, standardHeaders: true, legacyHeaders: false });
const signupSchema = z.object({ email: z.string().email().max(254), password: z.string().min(8).max(128), name: z.string().trim().min(1).max(80) }).strict();
const loginSchema = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(128) }).strict();
function issueToken(user: {
  _id: unknown;
  role: string;
}) { return jwt.sign({ userId: String(user._id), role: user.role }, process.env.JWT_SECRET!, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" } as jwt.SignOptions); }
authRouter.post("/signup", signupLimit, async (req, res, next) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(422).json({ error: "validation_error", message: parsed.error.issues[0]?.message || "Invalid signup data" });
  try {
    const email = parsed.data.email.toLowerCase();
    if (await User.exists({ email }))
      return res.status(409).json({ error: "conflict", message: "An account with this email already exists" });
    const user = await User.create({ email, name: parsed.data.name, passwordHash: await bcrypt.hash(parsed.data.password, 12), role: "fan" });
    return res.status(201).json({ token: issueToken(user), user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  }
  catch (e) {
    if ((e as {
      code?: number;
    }).code === 11000)
      return res.status(409).json({ error: "conflict", message: "An account with this email already exists" });
    next(e);
  }
});
authRouter.post("/login", loginLimit, async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(422).json({ error: "validation_error", message: parsed.error.issues[0]?.message || "Invalid login data" });
  try {
    const user = await User.findOne({ email: parsed.data.email.toLowerCase() }).select("+passwordHash");
    if (!user || !await bcrypt.compare(parsed.data.password, user.passwordHash))
      return res.status(401).json({ error: "unauthorized", message: "Email or password is incorrect" });
    return res.json({ token: issueToken(user), user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  }
  catch (e) {
    next(e);
  }
});

