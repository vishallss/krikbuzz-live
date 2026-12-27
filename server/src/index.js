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
app.use((err, _req, res, _next) => { logger.error({ err }, "request failed"); res.status(500).json({ error: "internal_error", message: "An unexpected server error occurred" }); });
async function start() {
    if (!process.env.MONGODB_URI)
        throw new Error("MONGODB_URI is required");
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
        throw new Error("JWT_SECRET must contain at least 32 characters");
    await mongoose.connect(process.env.MONGODB_URI);
    await connectRealtimeRedis();
    const simulatorEnabled = process.env.SIMULATOR_ENABLED !== "false";
    if (simulatorEnabled)
        await ensureDemoMatch();
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (adminEmail && adminPassword) {
        if (adminPassword.length < 8 || adminPassword.length > 128) {
            throw new Error("ADMIN_PASSWORD must contain between 8 and 128 characters");
        }
        const existing = await User.findOne({ email: adminEmail }).select("+passwordHash");
        if (!existing) {
            await User.create({
                email: adminEmail,
                name: "Krikbuzz Admin",
                passwordHash: await bcrypt.hash(adminPassword, 12),
                role: "admin",
            });
            logger.info("Admin account created");
        }
        else if (existing.role !== "admin") {
            logger.warn("Configured admin email belongs to a fan account. Use a different admin email.");
        }
        else if (!await bcrypt.compare(adminPassword, existing.passwordHash)) {
            logger.warn("Configured admin password differs from the existing account. Existing credentials were left unchanged.");
        }
    }
    else if (adminEmail || adminPassword) {
        logger.warn("Set both ADMIN_EMAIL and ADMIN_PASSWORD to create an admin account.");
    }
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist");
    app.use(express.static(root));
    app.get("*", (_req, res) => res.sendFile(path.join(root, "index.html"), err => {
        if (err)
            res.status(404).json({ error: "not_found", message: "Client build not found" });
    }));
    const port = Number(process.env.PORT || 4000);
    if (simulatorEnabled)
        startDemoLoop();
    const server = createServer(app);
    attachWebSocket(server);
    server.listen(port, "0.0.0.0", () => logger.info({ port }, "Krikbuzz API listening"));
}
start().catch(error => { logger.fatal({ err: error }, "startup failed"); process.exit(1); });
