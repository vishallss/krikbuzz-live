import { Router } from "express";
import { z } from "zod";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";
import { PushSubscription } from "../models/PushSubscription.js";
export const pushRouter = Router();
pushRouter.get("/config", (_req, res) => res.json({ enabled: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY), publicKey: process.env.VAPID_PUBLIC_KEY ?? null }));
const subscriptionSchema = z.object({
  endpoint: z.string().url().refine(value => {
    try {
      const u = new URL(value);
      return u.protocol === "https:" && u.hostname !== "localhost" && !/^127\./.test(u.hostname) && u.hostname !== "::1";
    }
    catch {
      return false;
    }
  }, { message: "Push endpoint must be a public HTTPS URL" }), keys: z.object({ p256dh: z.string().min(80), auth: z.string().min(16) })
});
pushRouter.post("/:matchId/subscribe", requireAuth, async (req: AuthRequest, res, next) => {
  const p = subscriptionSchema.safeParse(req.body); if (!p.success)
    return res.status(422).json({ error: "validation_error", message: "Invalid push subscription" }); if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY)
    return res.status(503).json({ error: "push_unavailable", message: "Push delivery is not configured" }); try {
      const old = await PushSubscription.findOne({ endpoint: p.data.endpoint });
      if (old && old.userId !== req.auth!.userId)
        return res.status(409).json({ error: "conflict", message: "Endpoint belongs to another account" });
      await PushSubscription.updateOne({ endpoint: p.data.endpoint }, { $set: { matchId: req.params.matchId, userId: req.auth!.userId, endpoint: p.data.endpoint, keys: p.data.keys } }, { upsert: true });
      res.status(201).json({ subscribed: true });
    }
  catch (e) {
    next(e);
  }
});
pushRouter.delete("/:matchId/subscribe", requireAuth, async (req: AuthRequest, res, next) => {
  const p = z.object({ endpoint: z.string().url() }).safeParse(req.body); if (!p.success)
    return res.status(422).json({ error: "validation_error", message: "Invalid endpoint" }); try {
      await PushSubscription.deleteMany({ matchId: req.params.matchId, userId: req.auth!.userId, endpoint: p.data.endpoint });
      res.json({ subscribed: false });
    }
  catch (e) {
    next(e);
  }
});

