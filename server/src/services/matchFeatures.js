import { Ball } from "../models/Ball.js";
import { Chat } from "../models/Chat.js";
import { ChatRateLimit } from "../models/ChatRateLimit.js";
import { Commentary } from "../models/Commentary.js";
import { Prediction } from "../models/Prediction.js";
import { Match } from "../models/Match.js";
import { scoreInnings } from "@krikbuzz/shared";
import { publishMessage } from "../realtime.js";
import { generateProviderText, moderateChat as moderateChatWithModel, selectAskIntent } from "./askProvider.js";
export function bucketFor(runs) { return runs <= 5 ? "0-5" : runs <= 10 ? "6-10" : "11+"; }
export async function scorePredictions(matchId, cycle, innings, over, runs) {
    const actual = bucketFor(runs);
    const rows = await Prediction.find({ matchId, cycle, innings, over, scored: false });
    for (const row of rows) {
        const a = ["0-5", "6-10", "11+"].indexOf(row.bucket), b = ["0-5", "6-10", "11+"].indexOf(actual);
        await Prediction.updateOne({ _id: row._id, scored: false }, { $set: { points: a === b ? 10 : Math.abs(a - b) === 1 ? 3 : 0, scored: true } });
    }
}
export async function lockAndScorePreviousOver(matchId, ball) {
    if (ball.ballInOver !== 1 || ball.over === 0)
        return;
    const previous = await Ball.find({ matchId, cycle: ball.cycle, innings: ball.innings, over: ball.over - 1 }).lean();
    if (!previous.length)
        return;
    const score = scoreInnings(previous.map(b => ({ ...b, timestamp: b.timestamp.toISOString() })));
    await scorePredictions(matchId, ball.cycle, ball.innings, ball.over - 1, score.runs);
}
export async function scoreCompletedOver(ball) {
    const legal = ball.extras?.type !== "wide" && ball.extras?.type !== "no-ball";
    if (!legal)
        return;
    const overBalls = await Ball.find({ matchId: ball.matchId, cycle: ball.cycle, innings: ball.innings, over: ball.over }).lean();
    const score = scoreInnings(overBalls.map(b => ({ ...b, timestamp: b.timestamp.toISOString() })));
    if (score.legalBalls >= 6)
        await scorePredictions(ball.matchId, ball.cycle, ball.innings, ball.over, score.runs);
}
export async function consumeChatAllowance(matchId, userId, now = new Date()) {
    const _id = JSON.stringify([matchId, userId]);
    try {
        await ChatRateLimit.updateOne({ _id }, { $setOnInsert: { timestamps: [] } }, { upsert: true });
    }
    catch (error) {
        if (error?.code !== 11000)
            throw error;
    }
    const cutoff = new Date(now.getTime() - 10000), recent = { $filter: { input: "$timestamps", as: "sentAt", cond: { $gt: ["$$sentAt", cutoff] } } };
    try {
        const updated = await ChatRateLimit.findOneAndUpdate({ _id, $expr: { $lt: [{ $size: recent }, 5] } }, [{ $set: { timestamps: { $concatArrays: [recent, [now]] } } }], { new: true });
        return Boolean(updated);
    }
    catch (error) {
        if (error?.code === 11000)
            return false;
        throw error;
    }
}
export async function saveChat(matchId, userId, name, text) {
    const normalized = text.trim();
    const blocklist = /\b(?:fuck|shit|bitch|bastard|asshole|चूतिया|मादरचोद|भोसड़ी|हरामी)\b/i;
    if (blocklist.test(normalized))
        return { blocked: true };
    if (await moderateChatWithModel(normalized) === false)
        return { blocked: true };
    if (!await consumeChatAllowance(matchId, userId))
        return { limited: true };
    const chat = await Chat.create({ matchId, userId, name, text: normalized });
    const result = { type: "chat", id: String(chat._id), matchId, userId, name, text: normalized, createdAt: chat.createdAt.toISOString() };
    publishMessage(matchId, result);
    return { chat: result };
}
function fallbackCommentary(ball) { return ball.wicket ? `${ball.wicket.playerOut} is dismissed. ${ball.bowler} gets the breakthrough.` : ball.extras?.type === "wide" ? "Wide called. The batting side adds an extra run." : ball.extras?.type === "no-ball" ? `No-ball. ${ball.runsBat} off the bat, plus the penalty.` : ball.runsBat === 6 ? `${ball.striker} launches it for six!` : ball.runsBat === 4 ? `${ball.striker} finds the boundary for four.` : ball.runsBat ? `${ball.striker} takes ${ball.runsBat}.` : "Dot ball. Good pressure from the bowler."; }
export function validateCommentary(text, ball) {
    const line = text.replace(/[\r\n]+/g, " ").trim().split(/(?<=[.!?])\s/)[0]?.slice(0, 180);
    if (!line || line.split(/\s+/).length > 24 || /\d/.test(line))
        return null;
    const numberWords = line.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi) ?? [];
    const allowedValues = new Set([ball.runsBat, ball.runsBat + (ball.extras?.runs ?? 0)]);
    const wordValues = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
    if (numberWords.some(word => !allowedValues.has(wordValues[word.toLowerCase()])))
        return null;
    if (!ball.wicket && /\b(out|dismissed|wicket|caught|bowled)\b/i.test(line))
        return null;
    if (ball.runsBat !== 4 && ball.runsBat !== 6 && /\b(boundary|four|sixer|six)\b/i.test(line))
        return null;
    if (ball.runsBat !== 6 && /\bsix(?:er)?\b/i.test(line))
        return null;
    return line;
}
export async function generateCommentary(ball, fetcher = fetch) {
    const facts = { over: `${ball.over}.${ball.ballInOver}`, striker: ball.striker, bowler: ball.bowler, runsOffBat: ball.runsBat, extras: ball.extras, wicket: ball.wicket ? { type: ball.wicket.type, playerOut: ball.wicket.playerOut } : null };
    const generated = await generateProviderText(`Write one energetic but factual line of cricket commentary (24 words maximum) from only these facts. Do not invent cumulative score, outcome, fielding action, or player names. Do not use digits. Facts: ${JSON.stringify(facts)}`, fetcher, { maxTokens: 48, timeoutMs: 1200, retries: 0 });
    const lines = generated ? validateCommentary(generated, ball) ?? fallbackCommentary(ball) : fallbackCommentary(ball);
    try {
        await Commentary.updateOne({ matchId: ball.matchId, seq: ball.seq }, { $set: { matchId: ball.matchId, cycle: ball.cycle, seq: ball.seq, text: lines } }, { upsert: true });
        await Ball.updateOne({ matchId: ball.matchId, seq: ball.seq }, { $set: { commentary: lines } });
        publishMessage(ball.matchId, { type: "commentary", seq: ball.seq, text: lines });
    }
    catch { }
}
export async function lastChat(matchId) { return Chat.find({ matchId }).sort({ createdAt: -1 }).limit(50).lean(); }
export async function askMatch(matchId, question) {
    const m = await Match.findOne({ matchId }).lean();
    if (!m)
        return null;
    const inning = m.innings, rows = await Ball.find({ matchId, cycle: m.cycle, innings: inning }).sort({ seq: 1 }).lean();
    const balls = rows.map(b => ({ ...b, timestamp: b.timestamp.toISOString() }));
    const s = scoreInnings(balls);
    const intent = await selectAskIntent(question);
    const q = intent ? { score: "score", top_scorer: "top scorer", best_bowler: "best bowler", partnership: "partnership", run_rate: "run rate", last_over: "last over", unsupported: "unsupported" }[intent] : question.toLowerCase();
    if (/weather|predict|tomorrow|other match|who will win/.test(q))
        return { answer: "I can only answer questions from this match’s recorded score data." };
    if (/top scorer|highest scorer|most runs/.test(q)) {
        const top = Object.entries(s.batters).sort((a, b) => b[1].runs - a[1].runs)[0];
        return { answer: top ? `${top[0]} leads with ${top[1].runs} runs.` : "No batting data yet." };
    }
    if (/best bowler|most wickets/.test(q)) {
        const top = Object.entries(s.bowlers).sort((a, b) => b[1].wickets - a[1].wickets)[0];
        return { answer: top ? `${top[0]} leads with ${top[1].wickets} wickets.` : "No bowling data yet." };
    }
    if (/partnership/.test(q))
        return { answer: `The current partnership is ${s.partnership.runs} runs from ${s.partnership.legalBalls} balls.` };
    if (/run rate/.test(q))
        return { answer: `The current run rate is ${s.currentRunRate.toFixed(2)}.` };
    if (/last over/.test(q)) {
        const recent = balls.slice(-6);
        return { answer: recent.length ? `The last ${recent.length} recorded balls added ${recent.reduce((n, b) => n + b.runsBat + b.extras.runs, 0)} runs.` : "No balls have been recorded yet." };
    }
    if (/score|runs|wickets|overs/.test(q))
        return { answer: `The score is ${s.runs}/${s.wickets} in ${s.overs} overs.` };
    return { answer: "I can answer about this match’s score, run rate, top scorer, best bowler, partnership or last over." };
}
