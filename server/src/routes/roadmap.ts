import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import {
  FeatureModel,
  ProjectModel,
  RoadmapItemModel,
  makeExternalId,
} from "../models/index.js";
import { recordActivity } from "../utils/activityLogger.js";
import {
  optionalString,
  optionalStringArray,
  parsePagination,
  requireEnum,
  requireString,
} from "../utils/validation.js";

const HORIZONS = ["now", "next", "later"] as const;
const ROADMAP_STATUSES = [
  "planned",
  "in_progress",
  "at_risk",
  "completed",
] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;

export const roadmapRouter = Router();

roadmapRouter.get("/", async (req, res, next) => {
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
    if (typeof req.query.horizon === "string" && req.query.horizon !== "all") {
      filter.horizon = requireEnum(req.query.horizon, HORIZONS, "horizon");
    }
    if (typeof req.query.status === "string" && req.query.status !== "all") {
      filter.status = requireEnum(req.query.status, ROADMAP_STATUSES, "status");
    }
    if (typeof req.query.priority === "string" && req.query.priority !== "all") {
      filter.priority = requireEnum(req.query.priority, PRIORITIES, "priority");
    }

    const [items, total] = await Promise.all([
      RoadmapItemModel.find(filter)
        .sort({ horizon: 1, order: 1 })
        .skip(skip)
        .limit(limit),
      RoadmapItemModel.countDocuments(filter),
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

roadmapRouter.post("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const body = req.body as Record<string, unknown>;

    const projectId = requireString(body.projectId, "projectId", 2, 120);
    const project = await ProjectModel.findOne({
      externalId: projectId,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!project) {
      throw new HttpError(404, "Parent project not found.");
    }

    let featureId: string | null = null;
    let featureRef = null;
    if (typeof body.featureId === "string" && body.featureId.trim()) {
      const feat = await FeatureModel.findOne({
        externalId: body.featureId.trim(),
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
      });
      if (!feat) {
        throw new HttpError(404, "Linked feature not found.");
      }
      featureId = feat.externalId;
      featureRef = feat._id;
    }

    const horizon = body.horizon
      ? requireEnum(body.horizon, HORIZONS, "horizon")
      : "now";

    const currentMax = await RoadmapItemModel.findOne({
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
      horizon,
    })
      .sort({ order: -1 })
      .select("order")
      .lean();

    const created = await RoadmapItemModel.create({
      externalId:
        typeof body.id === "string" && body.id.trim()
          ? body.id.trim()
          : makeExternalId("rm"),
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      projectId: project.externalId,
      projectRef: project._id,
      featureId,
      featureRef,
      title: requireString(body.title, "title", 3, 200),
      description: optionalString(body.description, ""),
      horizon,
      status: body.status
        ? requireEnum(body.status, ROADMAP_STATUSES, "status")
        : "planned",
      priority: body.priority
        ? requireEnum(body.priority, PRIORITIES, "priority")
        : "medium",
      startDate: optionalString(body.startDate, "2026-12-08", 40),
      targetDate: requireString(body.targetDate, "targetDate", 4, 40),
      dependsOnIds: optionalStringArray(body.dependsOnIds, "dependsOnIds"),
      order:
        typeof body.order === "number"
          ? body.order
          : (currentMax?.order ?? -1) + 1,
    });

    await recordActivity({
      actor,
      projectId: project.externalId,
      projectName: project.name,
      type: "roadmap_updated",
      title: "Added roadmap item",
      detail: `${created.title} (${created.horizon.toUpperCase()})`,
    });

    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

const reorderHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const body = req.body as Record<string, unknown>;
    const itemId = requireString(body.itemId, "itemId", 2, 120);
    const targetHorizon = requireEnum(
      body.targetHorizon,
      HORIZONS,
      "targetHorizon"
    );

    const moving = await RoadmapItemModel.findOne({
      externalId: itemId,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!moving) {
      throw new HttpError(404, "Roadmap item not found.");
    }

    const siblings = await RoadmapItemModel.find({
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
      horizon: targetHorizon,
      externalId: { $ne: itemId },
    }).sort({ order: 1 });

    const requestedOrder =
      typeof body.targetOrder === "number" && Number.isFinite(body.targetOrder)
        ? Math.trunc(body.targetOrder)
        : siblings.length;
    const insertAt = Math.max(0, Math.min(siblings.length, requestedOrder));

    moving.horizon = targetHorizon;
    const ordered = [...siblings];
    ordered.splice(insertAt, 0, moving);

    await Promise.all(
      ordered.map((doc, index) => {
        doc.order = index;
        return doc.save();
      })
    );

    res.json({ items: ordered.map((doc) => doc.toJSON()) });
  } catch (err) {
    next(err);
  }
};

roadmapRouter.put("/reorder", reorderHandler);
roadmapRouter.post("/reorder", reorderHandler);

const updateRoadmapHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const item = await RoadmapItemModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!item) {
      throw new HttpError(404, "Roadmap item not found.");
    }

    const body = req.body as Record<string, unknown>;
    if (body.projectId !== undefined) {
      const pid = requireString(body.projectId, "projectId", 2, 120);
      const project = await ProjectModel.findOne({
        externalId: pid,
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
      });
      if (!project) throw new HttpError(404, "Parent project not found.");
      item.projectId = project.externalId;
      item.projectRef = project._id;
    }
    if (body.title !== undefined) {
      item.title = requireString(body.title, "title", 3, 200);
    }
    if (body.description !== undefined) {
      item.description = optionalString(body.description, "");
    }
    if (body.horizon !== undefined) {
      item.horizon = requireEnum(body.horizon, HORIZONS, "horizon");
    }
    if (body.status !== undefined) {
      item.status = requireEnum(body.status, ROADMAP_STATUSES, "status");
    }
    if (body.priority !== undefined) {
      item.priority = requireEnum(body.priority, PRIORITIES, "priority");
    }
    if (body.startDate !== undefined) {
      item.startDate = optionalString(body.startDate, item.startDate, 40);
    }
    if (body.targetDate !== undefined) {
      item.targetDate = requireString(body.targetDate, "targetDate", 4, 40);
    }
    if (body.dependsOnIds !== undefined) {
      item.dependsOnIds = optionalStringArray(
        body.dependsOnIds,
        "dependsOnIds"
      ).filter((id) => id !== item.externalId);
    }
    if (typeof body.order === "number" && body.order >= 0) {
      item.order = body.order;
    }
    if (body.featureId !== undefined) {
      if (!body.featureId) {
        item.featureId = null;
        item.featureRef = null;
      } else if (typeof body.featureId === "string") {
        const feat = await FeatureModel.findOne({
          externalId: body.featureId.trim(),
          ownerId: actor.userId,
          workspaceId: actor.workspaceId,
        });
        if (!feat) throw new HttpError(404, "Linked feature not found.");
        item.featureId = feat.externalId;
        item.featureRef = feat._id;
      }
    }

    await item.save();
    const project = await ProjectModel.findOne({
      externalId: item.projectId,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    })
      .select("name")
      .lean();
    await recordActivity({
      actor,
      projectId: item.projectId,
      projectName: project?.name,
      type: "roadmap_updated",
      title: "Updated roadmap item",
      detail: item.title,
    });
    res.json({ item: item.toJSON() });
  } catch (err) {
    next(err);
  }
};

roadmapRouter.patch("/:id", updateRoadmapHandler);
roadmapRouter.put("/:id", updateRoadmapHandler);

roadmapRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const item = await RoadmapItemModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!item) {
      throw new HttpError(404, "Roadmap item not found.");
    }

    await Promise.all([
      RoadmapItemModel.updateMany(
        { ownerId: actor.userId, workspaceId: actor.workspaceId },
        { $pull: { dependsOnIds: item.externalId } }
      ),
      item.deleteOne(),
    ]);
    res.json({ deleted: true, id: item.externalId });
  } catch (err) {
    next(err);
  }
});
