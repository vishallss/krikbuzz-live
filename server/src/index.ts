import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import pino from "pino";
import { pinoHttp } from "pino-http";
import bcrypt from "bcryptjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { authRouter } from "./routes/auth.js";
import { User } from "./models/User.js";
import { matchesRouter } from "./routes/matches.js";
import { ensureDemoMatch, startDemoLoop } from "./simulator.js";
import { attachWebSocket, connectRealtimeRedis } from "./realtime.js";
import { pushRouter } from "./routes/push.js";
const logger = pino({ level: process.env.LOG_LEVEL || "info" });
const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(",").map(value => value.trim()) || "http://localhost:5173" }));
app.use(express.json({ limit: "16kb" }));
app.use(pinoHttp({ logger }));
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRouter);
app.use("/api/matches", matchesRouter);
app.use("/api/push", pushRouter);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "not_found", message: "API endpoint not found" });
});
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => { logger.error({ err }, "request failed"); res.status(500).json({ error: "internal_error", message: "An unexpected server error occurred" }); });
async function start() {
  if (!process.env.MONGODB_URI)
    throw new Error("MONGODB_URI is required");
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    throw new Error("JWT_SECRET must contain at least 32 characters");
  await mongoose.connect(process.env.MONGODB_URI);
  await connectRealtimeRedis();
  const simulatorEnabled = process.env.SIMULATOR_ENABLED !== "false";
  if (simulatorEnabled) await ensureDemoMatch();
  if (simulatorEnabled && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.toLowerCase();
    if (!await User.exists({ email }))
      await User.create({ email, name: "Krikbuzz Admin", passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12), role: "admin" });
  }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist");
  app.use(express.static(root));
  app.get("*", (_req, res) => res.sendFile(path.join(root, "index.html"), err => {
    if (err)
      res.status(404).json({ error: "not_found", message: "Client build not found" });
  }));
  const port = Number(process.env.PORT || 4000);
  if (simulatorEnabled) startDemoLoop();
  const server = createServer(app);
  attachWebSocket(server);
  server.listen(port, "0.0.0.0", () => logger.info({ port }, "Krikbuzz API listening"));
}
start().catch(error => { logger.fatal({ err: error }, "startup failed"); process.exit(1); });

