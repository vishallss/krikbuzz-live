import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { matchesRouter } from "../dist/routes/matches.js";
import { Match } from "../dist/models/Match.js";
import { User } from "../dist/models/User.js";
import { Ball } from "../dist/models/Ball.js";
import { Prediction } from "../dist/models/Prediction.js";
test("prediction API accepts one pick before an over and locks after its first ball", async (t) => {
  const uri = process.env.MONGODB_URI; if (!uri) {
    t.skip("Set MONGODB_URI to run prediction contract integration");
    return;
  } process.env.JWT_SECRET = "prediction-contract-secret-with-32-characters"; await mongoose.connect(uri); await Prediction.init(); const matchId = `prediction-${Date.now()}`, email = `prediction-${Date.now()}@example.test`; const user = await User.create({ email, name: "Predictor", passwordHash: "unused", role: "fan" }); await Match.create({ matchId, status: "live", format: "T20", cycle: 1, seq: 0, innings: 1, teams: [{ name: "Home", shortName: "HM", players: [] }, { name: "Away", shortName: "AW", players: [] }] }); const app = express(); app.use(express.json()); app.use("/api/matches", matchesRouter); const server = createServer(app); await new Promise(resolve => server.listen(0, "127.0.0.1", resolve)); const address = server.address(); if (!address || typeof address === "string")
    throw Error("No test listener"); const url = `http://127.0.0.1:${address.port}/api/matches/${matchId}/predictions`, token = jwt.sign({ userId: String(user._id), role: "fan" }, process.env.JWT_SECRET); const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` }; try {
      const first = await fetch(url, { method: "POST", headers, body: JSON.stringify({ innings: 1, over: 0, bucket: "6-10" }) });
      assert.equal(first.status, 201);
      const duplicate = await fetch(url, { method: "POST", headers, body: JSON.stringify({ innings: 1, over: 0, bucket: "0-5" }) });
      assert.equal(duplicate.status, 409);
      await Ball.create({ matchId, cycle: 1, seq: 1, innings: 1, over: 1, ballInOver: 1, striker: "A", nonStriker: "B", bowler: "C", runsBat: 0, extras: { type: null, runs: 0 }, commentary: "dot", timestamp: new Date() });
      const locked = await fetch(url, { method: "POST", headers, body: JSON.stringify({ innings: 1, over: 1, bucket: "0-5" }) });
      assert.equal(locked.status, 409);
    }
  finally {
    await Prediction.deleteMany({ matchId });
    await Ball.deleteMany({ matchId });
    await Match.deleteOne({ matchId });
    await User.deleteOne({ _id: user._id });
    await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
  }
});

