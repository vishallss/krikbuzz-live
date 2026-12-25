import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { authRouter } from "../dist/routes/auth.js";
import { requireAuth, requireRole } from "../dist/middleware/auth.js";
import { User } from "../dist/models/User.js";
test("signup and login satisfy the bearer auth contract and assign fan role", async (t) => {
  const uri = process.env.MONGODB_URI; if (!uri) {
    t.skip("Set MONGODB_URI to run auth contract integration");
    return;
  } process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-auth-contract"; await mongoose.connect(uri); const app = express(); app.use(express.json()); app.use("/api/auth", authRouter); app.get("/admin", requireAuth, requireRole("admin"), (_req, res) => res.json({ ok: true })); const server = createServer(app); await new Promise(resolve => server.listen(0, "127.0.0.1", resolve)); const address = server.address(); if (!address || typeof address === "string")
    throw Error("No test listener"); const base = `http://127.0.0.1:${address.port}`; const email = `auth-${Date.now()}@example.test`; try {
      const signup = await fetch(`${base}/api/auth/signup`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "correct-horse-battery", name: "Test Fan" }) });
      assert.equal(signup.status, 201);
      const created = await signup.json();
      assert.equal(created.user.role, "fan");
      assert.ok(created.token);
      const login = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "correct-horse-battery" }) });
      assert.equal(login.status, 200);
      const logged = await login.json();
      assert.ok(logged.token);
      assert.equal(logged.user.email, email);
      const fanAdmin = await fetch(`${base}/admin`, { headers: { Authorization: `Bearer ${logged.token}` } });
      assert.equal(fanAdmin.status, 403);
      const adminToken = jwt.sign({ userId: "admin", role: "admin" }, process.env.JWT_SECRET);
      const admin = await fetch(`${base}/admin`, { headers: { Authorization: `Bearer ${adminToken}` } });
      assert.equal(admin.status, 200);
      assert.equal((await admin.json()).ok, true);
    }
  finally {
    await User.deleteOne({ email });
    await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
  }
});

