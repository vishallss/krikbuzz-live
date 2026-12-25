import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Match } from "../dist/models/Match.js";
import { persistInningsSummary } from "../dist/services/ballEvents.js";

test("completed innings summary stores exactly three grounded highlights", async (t) => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    t.skip("Set MONGODB_URI to run innings summary integration");
    return;
  }

  await mongoose.connect(uri);
  const matchId = `summary-${Date.now()}`;
  try {
    await Match.create({
      matchId,
      status: "live",
      format: "T20",
      cycle: 1,
      innings: 2,
      inningsScores: [
        { cycle: 1, innings: 1, runs: 42, wickets: 2, legalBalls: 24 },
      ],
      teams: [
        { name: "Home", shortName: "HM", players: [] },
        { name: "Away", shortName: "AW", players: [] },
      ],
    });

    const summary = await persistInningsSummary(matchId, 1, 1);
    const saved = await Match.findOne({ matchId }).lean();
    const highlights = saved?.inningsScores?.[0]?.summary;

    assert.ok(summary);
    assert.equal(highlights?.length, 3);
    assert.equal(summary.highlights.length, 3);
    assert.ok(highlights?.every((line) => typeof line === "string"));
  } finally {
    await Match.deleteOne({ matchId });
    await mongoose.disconnect();
  }
});
