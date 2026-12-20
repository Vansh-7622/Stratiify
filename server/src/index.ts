import type { Server } from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import {
  connectToDatabase,
  disconnectFromDatabase,
  startDatabaseReconnectLoop,
} from "./services/database.js";

let httpServer: Server | null = null;
let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`[server] Received ${signal}. Starting graceful shutdown...`);

  const forceTimer = setTimeout(() => {
    console.error("[server] Forced exit after shutdown timeout.");
    process.exit(1);
  }, 8000);
  forceTimer.unref();

  try {
    if (httpServer) {
      await new Promise<void>((resolve, reject) => {
        httpServer!.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      console.log("[server] HTTP server closed.");
    }

    await disconnectFromDatabase();
    console.log("[server] Database connection closed.");
    clearTimeout(forceTimer);
    process.exit(0);
  } catch (err) {
    console.error(
      "[server] Error during shutdown:",
      err instanceof Error ? err.message : err
    );
    clearTimeout(forceTimer);
    process.exit(1);
  }
}

async function bootstrap(): Promise<void> {
  const app = createApp();

  // Attempt initial MongoDB connection; keep retrying in background if temporarily unavailable
  await connectToDatabase();
  startDatabaseReconnectLoop();

  httpServer = app.listen(env.port, () => {
    console.log(
      `[server] STRATIIFY API listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
    console.log(
      `[server] Allowed CORS origins: ${env.corsOrigins.join(", ")}`
    );
  });

  httpServer.on("error", (err) => {
    console.error(`[server] HTTP server error: ${err.message}`);
    process.exit(1);
  });
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("unhandledRejection", (reason) => {
  console.error("[server] Unhandled promise rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[server] Uncaught exception:", err.message);
  void shutdown("uncaughtException");
});

void bootstrap();
