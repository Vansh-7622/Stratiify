import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "../..");

// Load server/.env without overriding already-injected process environment variables
dotenv.config({ path: path.join(serverRoot, ".env") });

function parsePort(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 65535) {
    return fallback;
  }
  return parsed;
}

function parseCorsOrigins(raw: string | undefined): string[] {
  const source = raw?.trim() || "http://localhost:5173";
  return source
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export interface ServerConfig {
  nodeEnv: string;
  port: number;
  corsOrigins: string[];
  mongodbUri: string;
}

export const env: ServerConfig = {
  nodeEnv: process.env.NODE_ENV?.trim() || "development",
  port: parsePort(process.env.PORT, 5001),
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),
  mongodbUri: process.env.MONGODB_URI?.trim() || "",
};
