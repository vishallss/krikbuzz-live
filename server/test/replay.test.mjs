import test from "node:test";
import assert from "node:assert/strict";
import { deliverReplay } from "../dist/realtime.js";
test("replay orders stored and buffered live balls and removes duplicates", async () => { const sent = []; const c = { last: 0, replaying: true, buffer: [{ seq: 3 }, { seq: 5 }, { seq: 4 }], ws: { readyState: 1, send: s => sent.push(JSON.parse(s)) } }; await deliverReplay(c, [{ seq: 2, timestamp: new Date() }, { seq: 1, timestamp: new Date() }, { seq: 3, timestamp: new Date() }]); assert.deepEqual(sent.map(x => x.seq), [1, 2, 3, 4, 5]); assert.equal(c.last, 5); assert.equal(c.replaying, false); });
test("resume from since skips already received sequence numbers", async () => { const sent = []; const c = { last: 7, replaying: true, buffer: [{ seq: 8 }], ws: { readyState: 1, send: s => sent.push(JSON.parse(s)) } }; await deliverReplay(c, [{ seq: 6, timestamp: new Date() }, { seq: 7, timestamp: new Date() }]); assert.deepEqual(sent.map(x => x.seq), [8]); });

