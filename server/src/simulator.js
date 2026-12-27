import { Ball } from "./models/Ball.js";
import { Match } from "./models/Match.js";
import { scoreInnings } from "@krikbuzz/shared";
import { publishBall, publishMessage } from "./realtime.js";
import { onCommittedBall, persistInningsSummary } from "./services/ballEvents.js";
// Demo lineups are illustrative and are not official match selections.
const teams = [
    { name: "India", shortName: "IND", players: ["Rohit Sharma", "Shubman Gill", "Virat Kohli", "Suryakumar Yadav", "Hardik Pandya", "Rishabh Pant", "Axar Patel", "Ravindra Jadeja", "Jasprit Bumrah", "Mohammed Shami", "Kuldeep Yadav"] },
    { name: "Australia", shortName: "AUS", players: ["Travis Head", "David Warner", "Mitchell Marsh", "Glenn Maxwell", "Marcus Stoinis", "Tim David", "Matthew Wade", "Pat Cummins", "Mitchell Starc", "Adam Zampa", "Josh Hazlewood"] }
].map(t => ({ ...t, players: t.players.map((name, i) => ({ name, role: i < 4 ? "batter" : i > 7 ? "bowler" : i === 5 || i === 6 ? "keeper" : "allrounder" })) }));
const flights = new Map();
let stopped = false;
const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms));
export async function ensureDemoMatch() {
    let match = await Match.findOne({ matchId: "demo" });
    if (!match)
        match = await Match.create({ matchId: "demo", status: "live", format: "T20", cycle: 1, seq: 0, innings: 1, teams });
    // Rename the legacy demo teams without changing the current innings' players.
    // The new lineups take effect at the next cycle.
    if (match.teams[0]?.shortName === "HH" && match.teams[1]?.shortName === "VV") {
        await Match.updateOne({ matchId: "demo", "teams.0.shortName": "HH", "teams.1.shortName": "VV" }, { $set: { "teams.0.name": "India", "teams.0.shortName": "IND", "teams.1.name": "Australia", "teams.1.shortName": "AUS" } });
        match = await Match.findOne({ matchId: "demo" }) ?? match;
    }
    return match;
}
export function resolveNextBatters(balls, active) {
    const last = balls.at(-1);
    if (!last)
        return { striker: active[0], nonStriker: active[1] };
    let striker = last.striker, nonStriker = last.nonStriker;
    const extraType = last.extras?.type;
    const running = extraType === "bye" || extraType === "leg-bye" ? last.extras.runs : last.runsBat;
    if (running % 2)
        [striker, nonStriker] = [nonStriker, striker];
    if (last.wicket) {
        const incoming = active.find(name => name !== striker && name !== nonStriker);
        if (last.wicket.playerOut === striker)
            striker = incoming ?? striker;
        else if (last.wicket.playerOut === nonStriker)
            nonStriker = incoming ?? nonStriker;
    }
    const legal = extraType !== "wide" && extraType !== "no-ball";
    const previousLegal = balls.filter(b => b.extras?.type !== "wide" && b.extras?.type !== "no-ball").length;
    if (legal && previousLegal > 0 && previousLegal % 6 === 0)
        [striker, nonStriker] = [nonStriker, striker];
    return { striker, nonStriker };
}
function chooseDelivery() {
    const r = Math.random();
    if (r < .035)
        return { runsBat: 0, extras: { type: "wide", runs: 1 + Number(Math.random() < .12) }, wicket: null };
    if (r < .06)
        return { runsBat: Math.random() < .65 ? 0 : Math.random() < .7 ? 1 : 4, extras: { type: "no-ball", runs: 1 }, wicket: null };
    if (r < .085)
        return { runsBat: 0, extras: { type: "bye", runs: Math.random() < .5 ? 1 : 2 }, wicket: null };
    if (r < .105)
        return { runsBat: 0, extras: { type: "leg-bye", runs: 1 + Number(Math.random() < .25) }, wicket: null };
    if (r < .19)
        return { runsBat: 0, extras: { type: null, runs: 0 }, wicket: { type: "bowled", fielder: null } };
    const outcomes = [[0, 31], [1, 25], [2, 12], [3, 2], [4, 18], [6, 12]];
    let n = Math.random() * 100;
    for (const [runsBat, weight] of outcomes) {
        n -= weight;
        if (n < 0)
            return { runsBat, extras: { type: null, runs: 0 }, wicket: null };
    }
    return { runsBat: 1, extras: { type: null, runs: 0 }, wicket: null };
}
export function decideMatchResult(firstRuns, secondRuns, secondWickets, firstTeam, secondTeam, cycle) {
    if (firstRuns === secondRuns)
        return { cycle, winnerTeam: null, summary: "Match tied", marginRuns: 0, marginWickets: 0 };
    if (firstRuns > secondRuns)
        return { cycle, winnerTeam: firstTeam, summary: `${firstTeam} won by ${firstRuns - secondRuns} runs`, marginRuns: firstRuns - secondRuns, marginWickets: 0 };
    const marginWickets = Math.max(0, 10 - secondWickets);
    return { cycle, winnerTeam: secondTeam, summary: `${secondTeam} won by ${marginWickets} wickets`, marginRuns: 0, marginWickets };
}
function inningsTransition(match, score) {
    if (match.innings === 1) {
        if (score.legalBalls < 120 && score.wickets < 10)
            return null;
        return { innings: 2, score: { runs: 0, wickets: 0, legalBalls: 0 } };
    }
    const first = match.inningsScores?.find((row) => row.cycle === match.cycle && row.innings === 1);
    if (!first)
        throw new Error("First innings score is missing");
    if (score.runs <= first.runs && score.legalBalls < 120 && score.wickets < 10)
        return null;
    const result = decideMatchResult(first.runs, score.runs, score.wickets, match.teams[0].shortName, match.teams[1].shortName, match.cycle);
    return { status: "complete", result };
}
export async function nextDemoBall(id = "demo") {
    const pending = flights.get(id);
    if (pending)
        return pending;
    const operation = (async () => {
        let match = await Match.findOne({ matchId: id });
        if (!match || match.status === "complete")
            return null;
        let rows = await Ball.find({ matchId: id, cycle: match.cycle, innings: match.innings }).sort({ seq: 1 }).lean();
        let balls = rows.map(b => ({ ...b, timestamp: b.timestamp.toISOString() }));
        let score = scoreInnings(balls);
        const transition = inningsTransition(match, score);
        if (transition) {
            const completedCycle = match.cycle, completedInnings = match.innings;
            const priorScores = [...(match.inningsScores ?? []), { innings: completedInnings, cycle: completedCycle, runs: score.runs, wickets: score.wickets, legalBalls: score.legalBalls }];
            const changed = await Match.updateOne({ matchId: id, cycle: match.cycle, seq: match.seq }, { $set: { ...transition, inningsScores: priorScores }, ...("result" in transition ? { $push: { results: transition.result } } : {}) });
            if (changed.modifiedCount !== 1)
                throw new Error("Innings transition conflict");
            match = await Match.findOne({ matchId: id });
            if (!match)
                return null;
            void persistInningsSummary(id, completedCycle, completedInnings).catch(error => console.error("innings summary error", error));
            if (match.status === "complete") {
                publishMessage(id, { type: "match_result", status: match.status, result: match.result, results: match.results, inningsScores: match.inningsScores });
                return null;
            }
            rows = [];
            balls = [];
            score = scoreInnings(balls);
        }
        const batting = match.teams[(match.innings - 1) % 2].players.map(p => p.name), bowling = match.teams[match.innings % 2].players.map(p => p.name);
        const out = new Set(balls.filter(b => b.wicket).map(b => b.wicket.playerOut));
        const active = batting.filter(n => !out.has(n));
        const { striker, nonStriker } = resolveNextBatters(balls, active);
        const delivery = chooseDelivery();
        const wicket = delivery.wicket && Math.random() < .65 ? { ...delivery.wicket, playerOut: striker } : null;
        const seq = match.seq + 1;
        const legal = score.legalBalls;
        const doc = { matchId: id, cycle: match.cycle, seq, innings: match.innings, over: Math.floor(legal / 6), ballInOver: legal % 6 + 1, striker, nonStriker, bowler: bowling[6 + Math.floor(legal / 6) % 5], runsBat: delivery.runsBat, extras: delivery.extras, wicket, commentary: wicket ? `${striker} is out!` : delivery.runsBat ? `${striker} scores ${delivery.runsBat}.` : "No run.", timestamp: new Date() };
        const session = await Match.db.startSession();
        let result;
        try {
            await session.withTransaction(async () => {
                const claimed = await Match.findOneAndUpdate({ matchId: id, cycle: match.cycle, seq: match.seq }, { $inc: { seq: 1 } }, { new: true, session });
                if (!claimed)
                    throw new Error("Simulator sequence conflict");
                await Ball.create([doc], { session });
                const updated = scoreInnings([...balls, { ...doc, timestamp: doc.timestamp.toISOString() }]);
                await Match.updateOne({ matchId: id, cycle: match.cycle, seq }, { $set: { status: "live", score: { runs: updated.runs, wickets: updated.wickets, legalBalls: updated.legalBalls } } }, { session });
                result = { ...doc, timestamp: doc.timestamp.toISOString() };
            });
        }
        finally {
            await session.endSession();
        }
        publishBall(id, result);
        void onCommittedBall(result);
        return result;
    })();
    flights.set(id, operation);
    try {
        return await operation;
    }
    finally {
        flights.delete(id);
    }
}
export const DEMO_BALL_INTERVAL_MS = 2500;
export const DEMO_PREDICTION_WINDOW_MS = 15000;
export function demoBallDelay(ball) { const legal = ball && ball.extras?.type !== "wide" && ball.extras?.type !== "no-ball"; return legal && ball.ballInOver === 6 ? DEMO_PREDICTION_WINDOW_MS : DEMO_BALL_INTERVAL_MS; }
export const DEMO_CYCLE_PAUSE_MS = 15000;
export async function beginNextDemoCycle(id = "demo") {
    const match = await Match.findOneAndUpdate({ matchId: id, status: "complete" }, { $inc: { cycle: 1 }, $set: { status: "live", innings: 1, score: { runs: 0, wickets: 0, legalBalls: 0 }, teams } }, { new: true }).lean();
    if (match)
        publishMessage(id, { type: "match_cycle", match: { status: match.status, cycle: match.cycle, innings: match.innings, score: match.score, result: match.result, results: match.results, inningsScores: match.inningsScores, teams: match.teams } });
    return match;
}
export function startDemoLoop() {
    stopped = false;
    const run = async () => {
        while (!stopped) {
            const started = Date.now();
            let delay = DEMO_BALL_INTERVAL_MS;
            try {
                const ball = await nextDemoBall();
                if (!ball) {
                    const match = await Match.findOne({ matchId: "demo" }).lean();
                    if (match?.status === "complete") {
                        await pause(DEMO_CYCLE_PAUSE_MS);
                        if (stopped)
                            break;
                        await beginNextDemoCycle("demo");
                        continue;
                    }
                    await pause(DEMO_BALL_INTERVAL_MS);
                    continue;
                }
                delay = demoBallDelay(ball);
            }
            catch (e) {
                console.error("simulator error", e);
            }
            await pause(Math.max(0, delay - (Date.now() - started)));
        }
    };
    void run();
    return () => { stopped = true; };
}
