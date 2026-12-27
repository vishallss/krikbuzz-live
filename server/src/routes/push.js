import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { PushSubscription } from "../models/PushSubscription.js";
import { sendPush } from "../services/webPush.js";
export const pushRouter = Router();
const testPushLimit = rateLimit({ windowMs: 60000, limit: 3, standardHeaders: true, legacyHeaders: false });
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
pushRouter.post("/:matchId/subscribe", requireAuth, async (req, res, next) => {
    const p = subscriptionSchema.safeParse(req.body);
    if (!p.success)
        return res.status(422).json({ error: "validation_error", message: "Invalid push subscription" });
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY)
        return res.status(503).json({ error: "push_unavailable", message: "Push delivery is not configured" });
    try {
        const old = await PushSubscription.findOne({ endpoint: p.data.endpoint });
        if (old && old.userId !== req.auth.userId)
            return res.status(409).json({ error: "conflict", message: "Endpoint belongs to another account" });
        await PushSubscription.updateOne({ endpoint: p.data.endpoint }, { $set: { matchId: req.params.matchId, userId: req.auth.userId, endpoint: p.data.endpoint, keys: p.data.keys } }, { upsert: true });
        res.status(201).json({ subscribed: true });
    }
    catch (e) {
        next(e);
    }
});
pushRouter.post("/:matchId/test", requireAuth, testPushLimit, async (req, res, next) => {
    try {
        if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY)
            return res.status(503).json({ error: "push_unavailable", message: "Push delivery is not configured" });
        const subscription = await PushSubscription.findOne({ matchId: req.params.matchId, userId: req.auth.userId });
        if (!subscription)
            return res.status(404).json({ error: "not_found", message: "Enable wicket alerts before sending a test notification" });
        const response = await sendPush(subscription, JSON.stringify({
            title: "Krikbuzz Live test alert",
            body: "Wicket alerts are connected on this device.",
            matchId: req.params.matchId,
            url: `/match/${req.params.matchId}`,
            tag: "wicket-alert-test",
        }));
        if (response.status === 404 || response.status === 410) {
            await PushSubscription.deleteOne({ _id: subscription._id });
            return res.status(410).json({ error: "subscription_expired", message: "This device subscription expired. Disable and re-enable wicket alerts." });
        }
        if (!response.ok) {
            console.error("Web Push test rejected", { matchId: req.params.matchId, status: response.status });
            const message = response.status === 401 || response.status === 403
                ? "The push subscription was rejected. Disable and re-enable wicket alerts to refresh it."
                : `Push service rejected the test notification (${response.status})`;
            return res.status(502).json({ error: "push_rejected", message });
        }
        return res.json({ sent: true });
    }
    catch (e) {
        next(e);
    }
});
pushRouter.delete("/:matchId/subscribe", requireAuth, async (req, res, next) => {
    const p = z.object({ endpoint: z.string().url() }).safeParse(req.body);
    if (!p.success)
        return res.status(422).json({ error: "validation_error", message: "Invalid endpoint" });
    try {
        await PushSubscription.deleteMany({ matchId: req.params.matchId, userId: req.auth.userId, endpoint: p.data.endpoint });
        res.json({ subscribed: false });
    }
    catch (e) {
        next(e);
    }
});
