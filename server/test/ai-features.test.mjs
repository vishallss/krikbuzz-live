import test from "node:test";
import assert from "node:assert/strict";
import { moderateChat } from "../dist/services/askProvider.js";
import { validateCommentary } from "../dist/services/matchFeatures.js";
test("AI chat moderation blocks a mocked abusive classification", async () => { process.env.AI_PROVIDER = "groq"; process.env.GROQ_API_KEY = "mock-key"; const result = await moderateChat("this is a test", async () => new Response(JSON.stringify({ choices: [{ message: { content: "BLOCK" } }] }), { status: 200 })); assert.equal(result, false); });
test("AI chat moderation returns null for unavailable provider so deterministic fallback can run", async () => { process.env.AI_PROVIDER = "groq"; process.env.GROQ_API_KEY = "mock-key"; const result = await moderateChat("nice shot", async () => new Response("down", { status: 503 })); assert.equal(result, null); });
const ball = { matchId: "demo", cycle: 1, seq: 1, innings: 1, over: 0, ballInOver: 1, striker: "Batter One", nonStriker: "Batter Two", bowler: "Bowler One", runsBat: 1, extras: { type: null, runs: 0 }, wicket: null, commentary: "", timestamp: new Date().toISOString() };
test("commentary validation rejects invented numeric outcomes", () => { assert.equal(validateCommentary("Batter One takes two runs.", ball), null); });
test("commentary validation accepts a factual short line", () => { assert.equal(validateCommentary("Batter One takes one run.", ball), "Batter One takes one run."); });
import { selectInningsHighlights } from "../dist/services/ballEvents.js";
test("AI summary can select only supplied factual highlight indexes", async () => { process.env.AI_PROVIDER = "groq"; process.env.GROQ_API_KEY = "mock-key"; const facts = ["120 runs were scored.", "Six wickets fell.", "Three fours were hit.", "A top batter made 60 runs."]; const selected = await selectInningsHighlights(facts, async () => new Response(JSON.stringify({ choices: [{ message: { content: "3,0,2" } }] }), { status: 200 })); assert.deepEqual(selected, [facts[3], facts[0], facts[2]]); });
test("invalid AI summary indexes fall back to deterministic highlights", async () => { process.env.AI_PROVIDER = "groq"; process.env.GROQ_API_KEY = "mock-key"; const facts = ["one", "two", "three"]; const selected = await selectInningsHighlights(facts, async () => new Response(JSON.stringify({ choices: [{ message: { content: "invented summary" } }] }), { status: 200 })); assert.equal(selected, null); });

