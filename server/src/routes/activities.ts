import { Router } from "express";
import { getActor } from "../middleware/workspaceContext.js";
import { ActivityModel, makeExternalId } from "../models/index.js";
import { ACTIVITY_TYPES } from "../utils/activityLogger.js";
import {
  optionalString,
  parsePagination,
  requireEnum,
  requireString,
} from "../utils/validation.js";

export const activitiesRouter = Router();

activitiesRouter.get("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const { page, limit, skip } = parsePagination(req.query);
    const filter: Record<string, unknown> = {
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    };

    if (typeof req.query.projectId === "string" && req.query.projectId.trim()) {
      filter.projectId = req.query.projectId.trim();
    }
    if (typeof req.query.type === "string" && req.query.type !== "all") {
      filter.type = requireEnum(req.query.type, ACTIVITY_TYPES, "type");
    }

    const [items, total] = await Promise.all([
      ActivityModel.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit),
      ActivityModel.countDocuments(filter),
    ]);

    res.json({
      items: items.map((doc) => doc.toJSON()),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

activitiesRouter.post("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const body = req.body as Record<string, unknown>;
    const type = requireEnum(body.type, ACTIVITY_TYPES, "type");
    const title = requireString(body.title, "title", 2, 200);
    const detail = requireString(body.detail, "detail", 1, 1000);
    const actorName = optionalString(body.actor, "Workspace User", 120);
    const projectId = optionalString(body.projectId, "", 120) || null;
    const projectName = optionalString(body.projectName, "", 200) || null;

    const created = await ActivityModel.create({
      externalId:
        typeof body.id === "string" && body.id.trim()
          ? body.id.trim()
          : makeExternalId("act"),
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      projectId,
      projectName,
      type,
      title,
      detail,
      actor: actorName,
      timestamp: optionalString(body.timestamp, new Date().toISOString(), 64),
    });

    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});
