import { Router } from "express";
import { z } from "zod";
import { Ball } from "../models/Ball.js";
import { Match } from "../models/Match.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { nextDemoBall } from "../simulator.js";
import { Chat } from "../models/Chat.js";
import { Prediction } from "../models/Prediction.js";
import { askMatch, saveChat } from "../services/matchFeatures.js";
import { User } from "../models/User.js";
import { inningsSummary } from "../services/ballEvents.js";
export const matchesRouter = Router();
matchesRouter.get("/", async (_req, res, next) => {
    try {
        const matches = await Match.find().lean();
        res.json(matches.map(m => ({ id: m.matchId, status: m.status, format: m.format, cycle: m.cycle, seq: m.seq, innings: m.innings, score: m.score, inningsScores: m.inningsScores, result: m.result, results: m.results, teams: m.teams })));
    }
    catch (e) {
        next(e);
    }
});
matchesRouter.get("/:id/balls", async (req, res, next) => {
    const parsed = z.coerce.number().int().min(0).safeParse(req.query.since ?? 0);
    if (!parsed.success)
        return res.status(422).json({ error: "validation_error", message: "since must be a non-negative integer" });
    try {
        const match = await Match.findOne({ matchId: req.params.id }).lean();
        if (!match)
            return res.status(404).json({ error: "not_found", message: "Match not found" });
        const balls = await Ball.find({ matchId: req.params.id, seq: { $gt: parsed.data } }).sort({ seq: 1 }).lean();
        res.json({ balls: balls.map(b => ({ ...b, timestamp: b.timestamp.toISOString() })) });
    }
    catch (e) {
        next(e);
    }
});
matchesRouter.post("/:id/simulate", requireAuth, requireRole("admin"), async (req, res, next) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const ball = await nextDemoBall(id);
        if (!ball)
            return res.status(404).json({ error: "not_found", message: "Match not found" });
        res.status(201).json({ ball });
    }
    catch (e) {
        next(e);
    }
});
matchesRouter.post("/:id/predictions", requireAuth, async (req, res, next) => {
    const body = z.object({ innings: z.number().int().min(1), over: z.number().int().min(0), bucket: z.enum(["0-5", "6-10", "11+"]) }).safeParse(req.body);
    if (!body.success)
        return res.status(422).json({ error: "validation_error", message: "Invalid prediction" });
    const session = await Match.db.startSession();
    const outcome = { prediction: null, failure: null };
    try {
        await session.withTransaction(async () => {
            const match = await Match.findOne({ matchId: req.params.id }).session(session).lean();
            if (!match) {
                outcome.failure = { status: 404, message: "Match not found" };
                return;
            }
            if (body.data.innings !== match.innings || match.status !== "live") {
                outcome.failure = { status: 409, message: "That innings is not open for predictions" };
                return;
            }
            const touched = await Match.updateOne({ matchId: req.params.id, cycle: match.cycle, innings: match.innings }, { $inc: { predictionVersion: 1 } }, { session });
            if (touched.modifiedCount !== 1) {
                outcome.failure = { status: 409, message: "Match changed; refresh and try again" };
                return;
            }
            const firstBall = await Ball.exists({ matchId: req.params.id, cycle: match.cycle, innings: body.data.innings, over: body.data.over }).session(session);
            if (firstBall) {
                outcome.failure = { status: 409, message: "That over is locked" };
                return;
            }
            const user = await User.findById(req.auth.userId).session(session);
            const rows = await Prediction.create([{ matchId: req.params.id, cycle: match.cycle, innings: body.data.innings, over: body.data.over, userId: req.auth.userId, userName: user?.name ?? "Fan", bucket: body.data.bucket }], { session });
            outcome.prediction = rows[0];
        });
    }
    catch (e) {
        if (e?.code === 11000)
            return res.status(409).json({ error: "conflict", message: "You already predicted this over" });
        return next(e);
    }
    finally {
        await session.endSession();
    }
    if (outcome.failure)
        return res.status(outcome.failure.status).json({ error: outcome.failure.status === 404 ? "not_found" : "conflict", message: outcome.failure.message });
    return res.status(201).json({ prediction: outcome.prediction });
});
matchesRouter.get("/:id/leaderboard", async (req, res, next) => {
    try {
        const rows = await Prediction.aggregate([{ $match: { matchId: req.params.id, scored: true } }, { $group: { _id: "$userId", name: { $first: "$userName" }, points: { $sum: "$points" }, attempts: { $sum: 1 }, correct: { $sum: { $cond: [{ $eq: ["$points", 10] }, 1, 0] } } } }, { $sort: { points: -1, correct: -1, name: 1 } }, { $limit: 100 }]);
        res.json({ leaderboard: rows.map((r, i) => ({ rank: i + 1, userId: r._id, name: r.name, points: r.points, accuracy: r.attempts ? Math.round(100 * r.correct / r.attempts) : 0 })) });
    }
    catch (e) {
        next(e);
    }
});
matchesRouter.get("/:id/chat", async (req, res, next) => {
    try {
        res.json({ messages: await Chat.find({ matchId: req.params.id }).sort({ createdAt: -1 }).limit(50).lean().then(rows => rows.reverse()) });
    }
    catch (e) {
        next(e);
    }
});
matchesRouter.post("/:id/chat", requireAuth, async (req, res, next) => {
    const p = z.object({ text: z.string().trim().min(1).max(300) }).safeParse(req.body);
    if (!p.success)
        return res.status(422).json({ error: "validation_error", message: "Message must be 1 to 300 characters" });
    try {
        const user = await User.findById(req.auth.userId);
        const result = await saveChat(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id, req.auth.userId, user?.name ?? "Fan", p.data.text);
        if ("limited" in result)
            return res.status(429).json({ error: "rate_limited", message: "Maximum 5 messages per 10 seconds" });
        if ("blocked" in result)
            return res.status(422).json({ error: "moderation", message: "Message blocked by moderation" });
        res.status(201).json(result);
    }
    catch (e) {
        next(e);
    }
});
matchesRouter.post("/:id/ask", async (req, res, next) => {
    const p = z.object({ question: z.string().trim().min(1).max(500) }).safeParse(req.body);
    if (!p.success)
        return res.status(422).json({ error: "validation_error", message: "Question must be 1 to 500 characters" });
    try {
        const result = await askMatch(req.params.id, p.data.question);
        if (!result)
            return res.status(404).json({ error: "not_found", message: "Match not found" });
        res.json(result);
    }
    catch (e) {
        next(e);
    }
});
matchesRouter.get("/:id/summary", async (req, res, next) => {
    const cycleParam = req.query.cycle === undefined ? null : z.coerce.number().int().min(1).safeParse(req.query.cycle);
    const inningsParam = req.query.innings === undefined ? null : z.coerce.number().int().min(1).max(2).safeParse(req.query.innings);
    if (cycleParam && !cycleParam.success || inningsParam && !inningsParam.success)
        return res.status(422).json({ error: "validation_error", message: "Invalid cycle or innings" });
    try {
        const match = await Match.findOne({ matchId: req.params.id }).lean();
        if (!match)
            return res.status(404).json({ error: "not_found", message: "Match not found" });
        const cycle = cycleParam ? cycleParam.data : match.status === "live" && match.innings === 1 && match.cycle > 1 ? match.cycle - 1 : match.cycle;
        const innings = inningsParam ? inningsParam.data : match.status === "complete" ? 2 : match.innings === 2 ? 1 : match.cycle > 1 ? 2 : 1;
        const summary = await inningsSummary(req.params.id, cycle, innings);
        return res.json({ summary });
    }
    catch (e) {
        return next(e);
    }
});
