import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { consumeChatAllowance } from "../dist/services/matchFeatures.js";
import { ChatRateLimit } from "../dist/models/ChatRateLimit.js";
test("chat rate limit allows only five concurrent messages in a rolling ten seconds", async (t) => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    t.skip("Set MONGODB_URI to run chat rate limit integration");
    return;
  }
  await mongoose.connect(uri);
  const matchId = `chat-rate-${Date.now()}`, userId = "concurrent-fan", key = JSON.stringify([matchId, userId]);
  try {
    const results = await Promise.all(Array.from({ length: 20 }, () => consumeChatAllowance(matchId, userId)));
    assert.equal(results.filter(Boolean).length, 5);
    assert.equal(await consumeChatAllowance(matchId, userId), false);
    assert.equal(await consumeChatAllowance(matchId, userId, new Date(Date.now() + 10001)), true);
  }
  finally {
    await ChatRateLimit.deleteOne({ _id: key });
    await mongoose.disconnect();
  }
});

