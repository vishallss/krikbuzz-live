import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { beginNextDemoCycle } from "../dist/simulator.js";
import { Match } from "../dist/models/Match.js";
test("a completed demo cycle restarts live without resetting sequence or losing its result", async (t) => {
  const uri = process.env.MONGODB_URI; if (!uri) {
    t.skip("Set MONGODB_URI to run cycle restart integration");
    return;
  } await mongoose.connect(uri); const matchId = `cycle-${Date.now()}`; await Match.create({ matchId, status: "complete", format: "T20", cycle: 3, seq: 180, innings: 2, score: { runs: 120, wickets: 5, legalBalls: 90 }, teams: [{ name: "Home", shortName: "HM", players: [] }, { name: "Away", shortName: "AW", players: [] }], result: { cycle: 3, winnerTeam: "HM", summary: "HM won by 10 runs", marginRuns: 10, marginWickets: 0 }, results: [{ cycle: 3, winnerTeam: "HM", summary: "HM won by 10 runs", marginRuns: 10, marginWickets: 0 }] }); try {
    const next = await beginNextDemoCycle(matchId);
    assert.equal(next?.status, "live");
    assert.equal(next?.cycle, 4);
    assert.equal(next?.innings, 1);
    assert.equal(next?.seq, 180);
    assert.equal(next?.result?.summary, "HM won by 10 runs");
    assert.deepEqual(next?.score, { runs: 0, wickets: 0, legalBalls: 0 });
  }
  finally {
    await Match.deleteOne({ matchId });
    await mongoose.disconnect();
  }
});

