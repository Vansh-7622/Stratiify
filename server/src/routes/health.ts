import { Router } from "express";
import { env } from "../config/env.js";
import { getDatabaseHealth } from "../services/database.js";

export const healthRouter = Router();

healthRouter.get("/health", async (_req, res, next) => {
  try {
    const database = await getDatabaseHealth();
    const statusCode = database.connected ? 200 : 503;

    res.status(statusCode).json({
      status: database.connected ? "ok" : "degraded",
      service: "stratiify-backend",
      port: env.port,
      database,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});
