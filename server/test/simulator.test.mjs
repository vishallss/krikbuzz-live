import test from "node:test";
import assert from "node:assert/strict";
import { demoBallDelay, DEMO_BALL_INTERVAL_MS, DEMO_PREDICTION_WINDOW_MS } from "../dist/simulator.js";
test("completed legal over opens a 15 second prediction window", () => { assert.equal(demoBallDelay({ ballInOver: 6, extras: { type: null, runs: 0 } }), DEMO_PREDICTION_WINDOW_MS); });
test("illegal sixth delivery does not start the next over prediction window", () => { assert.equal(demoBallDelay({ ballInOver: 6, extras: { type: "wide", runs: 1 } }), DEMO_BALL_INTERVAL_MS); assert.equal(demoBallDelay({ ballInOver: 6, extras: { type: "no-ball", runs: 1 } }), DEMO_BALL_INTERVAL_MS); });
test("ordinary deliveries keep the normal demo pace", () => { assert.equal(demoBallDelay({ ballInOver: 1, extras: { type: null, runs: 0 } }), DEMO_BALL_INTERVAL_MS); });

