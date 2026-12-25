import test from "node:test";
import assert from "node:assert/strict";
import { selectAskIntent } from "../dist/services/askProvider.js";
test("Gemini provider is constrained to an allowlisted function", async () => { process.env.AI_PROVIDER = "gemini"; process.env.GEMINI_API_KEY = "mock-key"; const intent = await selectAskIntent("show the score", async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "score" }] } }] }), { status: 200, headers: { "Content-Type": "application/json" } })); assert.equal(intent, "score"); });
test("Groq invalid tool selection cannot invent an answer", async () => { process.env.AI_PROVIDER = "groq"; process.env.GROQ_API_KEY = "mock-key"; const intent = await selectAskIntent("who will win?", async () => new Response(JSON.stringify({ choices: [{ message: { content: "I think Team A will win by 20 runs" } }] }), { status: 200 })); assert.equal(intent, "unsupported"); });
test("LLM failure falls back to deterministic query selection", async () => { process.env.AI_PROVIDER = "groq"; process.env.GROQ_API_KEY = "mock-key"; assert.equal(await selectAskIntent("score", async () => new Response("down", { status: 503 })), null); });

