import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createServer } from "node:http";
import { WebSocket } from "ws";
import { attachWebSocket, closeWebSocket, publishBall } from "../dist/realtime.js";
import { Ball } from "../dist/models/Ball.js";
test("Mongo replay buffers live balls and emits one ordered sequence", async (t) => {
  const uri = process.env.MONGODB_URI; if (!uri) {
    t.skip("Set MONGODB_URI to run the real replica-set integration");
    return;
  } await mongoose.connect(uri); const server = createServer(); attachWebSocket(server); await new Promise(r => server.listen(0, "127.0.0.1", r)); const addr = server.address(); if (!addr || typeof addr === "string")
    throw Error("No test listener"); const matchId = `ws-${Date.now()}`; for (let seq = 1; seq <= 3; seq++)
    await Ball.create({ matchId, cycle: 1, seq, innings: 1, over: 0, ballInOver: seq, striker: "A", nonStriker: "B", bowler: "C", runsBat: 1, extras: { type: null, runs: 0 }, commentary: "one run", timestamp: new Date() }); const socket = new WebSocket(`ws://127.0.0.1:${addr.port}/ws?matchId=${matchId}&since=0`); const got = []; socket.on("message", m => { const message = JSON.parse(m.toString()); if (message.type === "ball") got.push(message.seq); }); await new Promise((resolve, reject) => { socket.once("open", resolve); socket.once("error", reject); }); for (let seq = 4; seq <= 7; seq++)
    publishBall(matchId, { matchId, cycle: 1, seq, innings: 1, over: 0, ballInOver: seq, striker: "A", nonStriker: "B", bowler: "C", runsBat: 1, extras: { type: null, runs: 0 }, commentary: "one run", timestamp: new Date().toISOString() }); await new Promise(r => setTimeout(r, 350)); assert.deepEqual(got, [1, 2, 3, 4, 5, 6, 7]); socket.close(); closeWebSocket(); await new Promise(r => server.close(() => r())); await Ball.deleteMany({ matchId }); await mongoose.disconnect();
});

