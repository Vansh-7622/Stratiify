import { Router } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import { AnalyticsDatasetModel, makeExternalId } from "../models/index.js";
import { optionalString, requireEnum } from "../utils/validation.js";

const RANGES = ["7d", "30d", "90d"] as const;

export const analyticsRouter = Router();

analyticsRouter.get("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const filter: Record<string, unknown> = {
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    };

    if (typeof req.query.range === "string") {
      filter.range = requireEnum(req.query.range, RANGES, "range");
    }
    if (typeof req.query.projectId === "string" && req.query.projectId.trim()) {
      filter.projectId = req.query.projectId.trim();
    }

    const items = await AnalyticsDatasetModel.find(filter).sort({
      updatedAt: -1,
    });
    res.json({ items: items.map((doc) => doc.toJSON()) });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.post("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const body = req.body as Record<string, unknown>;
    if (!body.summary || typeof body.summary !== "object") {
      throw new HttpError(400, "summary object is required.");
    }

    const range = body.range
      ? requireEnum(body.range, RANGES, "range")
      : "30d";
    const projectId = optionalString(body.projectId, "all", 120);
    const externalId =
      typeof body.id === "string" && body.id.trim()
        ? body.id.trim()
        : makeExternalId("analytics");

    const updated = await AnalyticsDatasetModel.findOneAndUpdate(
      { ownerId: actor.userId, externalId },
      {
        $set: {
          workspaceId: actor.workspaceId,
          projectId,
          range,
          isDemoData:
            typeof body.isDemoData === "boolean" ? body.isDemoData : true,
          sourceLabel: optionalString(
            body.sourceLabel,
            "DEMO DATA (Simulated Sample Dataset)",
            200
          ),
          summary: body.summary,
          trends: Array.isArray(body.trends) ? body.trends : [],
          retentionCohorts: Array.isArray(body.retentionCohorts)
            ? body.retentionCohorts
            : [],
          featureAdoption: Array.isArray(body.featureAdoption)
            ? body.featureAdoption
            : [],
          conversionFunnel: Array.isArray(body.conversionFunnel)
            ? body.conversionFunnel
            : [],
        },
        $setOnInsert: {
          externalId,
          ownerId: actor.userId,
          ownershipStatus: actor.ownershipStatus,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    res.status(201).json({ item: updated.toJSON() });
  } catch (err) {
    next(err);
  }
});
