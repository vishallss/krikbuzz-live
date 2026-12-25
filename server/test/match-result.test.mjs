import test from "node:test";
import assert from "node:assert/strict";
import { decideMatchResult } from "../dist/simulator.js";
test("first innings team wins by runs", () => { assert.deepEqual(decideMatchResult(160, 142, 8, "HH", "VV", 1), { cycle: 1, winnerTeam: "HH", summary: "HH won by 18 runs", marginRuns: 18, marginWickets: 0 }); });
test("chasing team wins by wickets remaining", () => { assert.deepEqual(decideMatchResult(145, 146, 4, "HH", "VV", 1), { cycle: 1, winnerTeam: "VV", summary: "VV won by 6 wickets", marginRuns: 0, marginWickets: 6 }); });
test("equal innings scores are a tie", () => { assert.deepEqual(decideMatchResult(150, 150, 7, "HH", "VV", 1), { cycle: 1, winnerTeam: null, summary: "Match tied", marginRuns: 0, marginWickets: 0 }); });

