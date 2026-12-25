import test from "node:test";
import assert from "node:assert/strict";
import { resolveNextBatters } from "../dist/simulator.js";
const make = (runsBat, extras = { type: null, runs: 0 }, wicket = null, striker = "A", nonStriker = "B") => ({ matchId: "demo", cycle: 1, seq: 1, innings: 1, over: 0, ballInOver: 1, striker, nonStriker, bowler: "X", runsBat, extras, wicket, commentary: "", timestamp: new Date().toISOString() });
test("odd batter runs rotate the next delivery", () => assert.deepEqual(resolveNextBatters([make(1)], ["A", "B", "C"]), { striker: "B", nonStriker: "A" }));
test("odd byes rotate strike", () => assert.deepEqual(resolveNextBatters([make(0, { type: "bye", runs: 3 })], ["A", "B", "C"]), { striker: "B", nonStriker: "A" }));
test("odd leg-byes rotate strike", () => assert.deepEqual(resolveNextBatters([make(0, { type: "leg-bye", runs: 1 })], ["A", "B", "C"]), { striker: "B", nonStriker: "A" }));
test("wide does not consume a legal ball or rotate strike unless completed wides are odd", () => assert.deepEqual(resolveNextBatters([make(0, { type: "wide", runs: 1 })], ["A", "B", "C"]), { striker: "A", nonStriker: "B" }));
test("no-ball batter runs rotate strike", () => assert.deepEqual(resolveNextBatters([make(1, { type: "no-ball", runs: 1 })], ["A", "B", "C"]), { striker: "B", nonStriker: "A" }));
test("dismissal replaces only the dismissed batter", () => assert.deepEqual(resolveNextBatters([make(0, { type: null, runs: 0 }, { type: "caught", playerOut: "A", fielder: "F" })], ["A", "B", "C"]), { striker: "C", nonStriker: "B" }));
test("end of a completed over swaps ends after delivery runs", () => { const prior = Array.from({ length: 5 }, (_, i) => make(0, { type: null, runs: 0 }, null, "A", "B")); const sixth = make(1, { type: null, runs: 0 }, null, "A", "B"); assert.deepEqual(resolveNextBatters([...prior, sixth], ["A", "B", "C"]), { striker: "A", nonStriker: "B" }); });

