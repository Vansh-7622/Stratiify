import dns from "node:dns";
import mongoose from "mongoose";
import { env } from "../config/env.js";

export type DatabaseReadyStateLabel =
  | "disconnected"
  | "connected"
  | "connecting"
  | "disconnecting"
  | "unknown";

export interface DatabaseHealth {
  connected: boolean;
  state: DatabaseReadyStateLabel;
  dbName: string | null;
  pingMs: number | null;
  lastError: string | null;
}

const READY_STATE_MAP: Record<number, DatabaseReadyStateLabel> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

let lastConnectionError: string | null = null;
let listenersAttached = false;
let inFlightConnect: Promise<{ connected: boolean; error: string | null }> | null =
  null;
let lastAttemptAt = 0;
let reconnectTimer: ReturnType<typeof setInterval> | null = null;

function sanitizeErrorMessage(err: unknown): string {
  const raw =
    err instanceof Error ? err.message : "Unknown database connection error.";
  // Scrub any embedded connection URI credentials if present
  const scrubbed = raw.replace(
    /mongodb(\+srv)?:\/\/[^@\s]+@/gi,
    "mongodb$1://<redacted>@"
  );
  if (
    scrubbed.includes("SSL alert number 80") ||
    scrubbed.includes("tlsv1 alert internal error")
  ) {
    return "MongoDB Atlas rejected the TLS connection (SSL alert 80). Verify your current public IPv4 is added in MongoDB Atlas Network Access.";
  }
  return scrubbed;
}

function validateMongoUri(uri: string): string | null {
  if (!uri) {
    return "MONGODB_URI is not set. Configure MONGODB_URI in server/.env.";
  }
  if (!/^mongodb(\+srv)?:\/\//i.test(uri)) {
    return "MONGODB_URI must start with mongodb:// or mongodb+srv://.";
  }
  if (
    uri.includes("<db_username>") ||
    uri.includes("<db_password>") ||
    uri.includes("example.mongodb.net")
  ) {
    return "MONGODB_URI still contains placeholder values. Replace them in server/.env.";
  }
  return null;
}

function attachConnectionListeners(): void {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on("connected", () => {
    lastConnectionError = null;
    console.log(
      `[database] Connected to MongoDB database "${mongoose.connection.name || "stratiify"}".`
    );
  });

  mongoose.connection.on("error", (err) => {
    lastConnectionError = sanitizeErrorMessage(err);
    console.error(`[database] Connection error: ${lastConnectionError}`);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("[database] MongoDB connection disconnected.");
  });
}

const ATLAS_CONNECT_OPTIONS = {
  dbName: "stratiify",
  serverSelectionTimeoutMS: 20000,
  connectTimeoutMS: 20000,
} as const;

export async function connectToDatabase(
  uriOverride?: string
): Promise<{ connected: boolean; error: string | null }> {
  if (mongoose.connection.readyState === 1) {
    lastConnectionError = null;
    return { connected: true, error: null };
  }

  if (inFlightConnect && !uriOverride) {
    return inFlightConnect;
  }

  const run = async (): Promise<{ connected: boolean; error: string | null }> => {
    const uri = uriOverride?.trim() ?? env.mongodbUri;
    const validationError = validateMongoUri(uri);
    if (validationError) {
      lastConnectionError = validationError;
      console.error(`[database] Configuration error: ${validationError}`);
      return { connected: false, error: validationError };
    }

    attachConnectionListeners();

    try {
      await mongoose.connect(uri, ATLAS_CONNECT_OPTIONS);
      lastConnectionError = null;
      return { connected: true, error: null };
    } catch (err) {
      const message = sanitizeErrorMessage(err);
      const isLoopbackSrvFailure =
        uri.startsWith("mongodb+srv://") &&
        message.includes("querySrv ECONNREFUSED") &&
        dns
          .getServers()
          .every((srv) => srv === "127.0.0.1" || srv === "::1");

      if (isLoopbackSrvFailure) {
        console.warn(
          "[database] Local loopback DNS refused SRV lookup; retrying with 1.1.1.1 / 8.8.8.8..."
        );
        dns.setServers(["1.1.1.1", "8.8.8.8"]);
        try {
          await mongoose.connect(uri, ATLAS_CONNECT_OPTIONS);
          lastConnectionError = null;
          return { connected: true, error: null };
        } catch (retryErr) {
          const retryMsg = sanitizeErrorMessage(retryErr);
          lastConnectionError = retryMsg;
          console.error(`[database] Failed to connect to MongoDB: ${retryMsg}`);
          return { connected: false, error: retryMsg };
        }
      }

      lastConnectionError = message;
      console.error(`[database] Failed to connect to MongoDB: ${message}`);
      return { connected: false, error: message };
    } finally {
      lastAttemptAt = Date.now();
    }
  };

  if (uriOverride) {
    return run();
  }

  inFlightConnect = run().finally(() => {
    inFlightConnect = null;
  });
  return inFlightConnect;
}

export async function ensureDatabaseConnected(): Promise<{
  connected: boolean;
  error: string | null;
}> {
  if (mongoose.connection.readyState === 1) {
    return { connected: true, error: null };
  }
  if (inFlightConnect) {
    return inFlightConnect;
  }
  if (Date.now() - lastAttemptAt < 5000) {
    return {
      connected: false,
      error:
        lastConnectionError ||
        "MongoDB Atlas is not connected. Verify your public IP is whitelisted in Atlas Network Access.",
    };
  }
  return connectToDatabase();
}

export function startDatabaseReconnectLoop(intervalMs = 30000): void {
  if (reconnectTimer) return;
  reconnectTimer = setInterval(() => {
    if (mongoose.connection.readyState !== 1 && !inFlightConnect) {
      void connectToDatabase();
    }
  }, intervalMs);
  reconnectTimer.unref();
}

export function stopDatabaseReconnectLoop(): void {
  if (!reconnectTimer) return;
  clearInterval(reconnectTimer);
  reconnectTimer = null;
}

export async function disconnectFromDatabase(): Promise<void> {
  stopDatabaseReconnectLoop();
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function getDatabaseHealth(): Promise<DatabaseHealth> {
  const readyState = mongoose.connection.readyState;
  const state = READY_STATE_MAP[readyState] ?? "unknown";

  if (readyState !== 1 || !mongoose.connection.db) {
    return {
      connected: false,
      state,
      dbName: null,
      pingMs: null,
      lastError: lastConnectionError,
    };
  }

  const start = Date.now();
  try {
    await mongoose.connection.db.admin().ping();
    return {
      connected: true,
      state,
      dbName: mongoose.connection.name || "stratiify",
      pingMs: Date.now() - start,
      lastError: null,
    };
  } catch (err) {
    const message = sanitizeErrorMessage(err);
    lastConnectionError = message;
    return {
      connected: false,
      state: "disconnected",
      dbName: mongoose.connection.name || null,
      pingMs: null,
      lastError: message,
    };
  }
}
