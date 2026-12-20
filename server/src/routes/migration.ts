import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import {
  executeMigration,
  previewMigration,
  validateBackupPayload,
} from "../services/migrationService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKUPS_DIR = path.resolve(__dirname, "../../backups");
const LIVE_BACKUP_PATH = path.join(
  BACKUPS_DIR,
  "stratiify-live-workspace-backup.json"
);

const SECRET_PATTERNS = [
  /mongodb(\+srv)?:\/\//i,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /Bearer\s+[A-Za-z0-9._-]{20,}/i,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /(MONGODB_URI|OPENAI_API_KEY|DB_PASSWORD|JWT_SECRET)\s*=/i,
];

export const migrationRouter = Router();

migrationRouter.post("/preview", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const payload = validateBackupPayload(req.body);
    const summary = await previewMigration({
      ownerId: actor.userId,
      ownerExternalId: actor.externalUserId,
      ownershipStatus: actor.ownershipStatus,
      payload,
    });
    res.json({ summary });
  } catch (err) {
    next(err);
  }
});

migrationRouter.post("/import", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const payload = validateBackupPayload(req.body);
    const summary = await executeMigration({
      ownerId: actor.userId,
      ownerExternalId: actor.externalUserId,
      ownershipStatus: actor.ownershipStatus,
      payload,
    });
    res.status(summary.errors.length > 0 ? 207 : 200).json({ summary });
  } catch (err) {
    next(err);
  }
});

migrationRouter.post("/save-live-backup", (req, res, next) => {
  try {
    const payload = validateBackupPayload(req.body);
    const serialized = JSON.stringify(payload, null, 2);

    if (SECRET_PATTERNS.some((pattern) => pattern.test(serialized))) {
      throw new HttpError(
        400,
        "Backup rejected: potential API key or credential pattern detected."
      );
    }

    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    fs.writeFileSync(LIVE_BACKUP_PATH, serialized, "utf-8");

    res.status(201).json({
      saved: true,
      filePath: "server/backups/stratiify-live-workspace-backup.json",
      byteSize: Buffer.byteLength(serialized, "utf-8"),
      exportedAt:
        typeof (req.body as { exportedAt?: unknown }).exportedAt === "string"
          ? (req.body as { exportedAt: string }).exportedAt
          : new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});
