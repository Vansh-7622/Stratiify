import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import {
  FeatureModel,
  ProjectModel,
  ReleaseModel,
  RoadmapItemModel,
  makeExternalId,
} from "../models/index.js";
import { recordActivity } from "../utils/activityLogger.js";
import {
  optionalString,
  parsePagination,
  requireEnum,
  requireNumberInRange,
  requireString,
} from "../utils/validation.js";

const FEATURE_STATUSES = [
  "proposed",
  "planned",
  "in_progress",
  "in_review",
  "shipped",
] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;

export const featuresRouter = Router();

featuresRouter.get("/", async (req, res, next) => {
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
    if (typeof req.query.releaseId === "string" && req.query.releaseId.trim()) {
      filter.releaseId = req.query.releaseId.trim();
    }
    if (typeof req.query.status === "string" && req.query.status !== "all") {
      filter.status = requireEnum(req.query.status, FEATURE_STATUSES, "status");
    }

    const [items, total] = await Promise.all([
      FeatureModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit),
      FeatureModel.countDocuments(filter),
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

featuresRouter.post("/", async (req, res, next) => {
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

    let releaseId: string | null = null;
    let releaseRef = null;
    if (typeof body.releaseId === "string" && body.releaseId.trim()) {
      const rel = await ReleaseModel.findOne({
        externalId: body.releaseId.trim(),
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
      });
      if (!rel) {
        throw new HttpError(404, "Referenced release not found.");
      }
      releaseId = rel.externalId;
      releaseRef = rel._id;
    }

    const riceObj = (body.rice ?? {}) as Record<string, unknown>;
    const iceObj = (body.ice ?? {}) as Record<string, unknown>;

    const created = await FeatureModel.create({
      externalId:
        typeof body.id === "string" && body.id.trim()
          ? body.id.trim()
          : makeExternalId("feat"),
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      projectId: project.externalId,
      projectRef: project._id,
      releaseId,
      releaseRef,
      title: requireString(body.title, "title", 3, 200),
      description: optionalString(body.description, ""),
      status: body.status
        ? requireEnum(body.status, FEATURE_STATUSES, "status")
        : "proposed",
      priority: body.priority
        ? requireEnum(body.priority, PRIORITIES, "priority")
        : "medium",
      rice: {
        reach: requireNumberInRange(riceObj.reach ?? 100, "rice.reach", 1, 1000000),
        impact: requireNumberInRange(riceObj.impact ?? 1, "rice.impact", 0.25, 3),
        confidence: requireNumberInRange(
          riceObj.confidence ?? 0.8,
          "rice.confidence",
          0.1,
          1
        ),
        effort: requireNumberInRange(riceObj.effort ?? 2, "rice.effort", 0.25, 500),
      },
      ice: {
        impact: requireNumberInRange(iceObj.impact ?? 5, "ice.impact", 1, 10),
        confidence: requireNumberInRange(
          iceObj.confidence ?? 5,
          "ice.confidence",
          1,
          10
        ),
        ease: requireNumberInRange(iceObj.ease ?? 5, "ice.ease", 1, 10),
      },
    });

    await recordActivity({
      actor,
      projectId: project.externalId,
      projectName: project.name,
      type: "feature_updated",
      title: "Added feature",
      detail: created.title,
    });

    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

const updateFeatureHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const feature = await FeatureModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!feature) {
      throw new HttpError(404, "Feature not found.");
    }

    const body = req.body as Record<string, unknown>;
    if (body.projectId !== undefined) {
      const pid = requireString(body.projectId, "projectId", 2, 120);
      const project = await ProjectModel.findOne({
        externalId: pid,
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
      });
      if (!project) throw new HttpError(404, "Referenced project not found.");
      feature.projectId = project.externalId;
      feature.projectRef = project._id;
    }
    if (body.title !== undefined) {
      feature.title = requireString(body.title, "title", 3, 200);
    }
    if (body.description !== undefined) {
      feature.description = optionalString(body.description, "");
    }
    if (body.status !== undefined) {
      feature.status = requireEnum(body.status, FEATURE_STATUSES, "status");
    }
    if (body.priority !== undefined) {
      feature.priority = requireEnum(body.priority, PRIORITIES, "priority");
    }
    if (body.releaseId !== undefined) {
      if (!body.releaseId) {
        feature.releaseId = null;
        feature.releaseRef = null;
      } else if (typeof body.releaseId === "string") {
        const rel = await ReleaseModel.findOne({
          externalId: body.releaseId.trim(),
          ownerId: actor.userId,
          workspaceId: actor.workspaceId,
        });
        if (!rel) throw new HttpError(404, "Referenced release not found.");
        feature.releaseId = rel.externalId;
        feature.releaseRef = rel._id;
      }
    }
    if (body.rice && typeof body.rice === "object") {
      const r = body.rice as Record<string, unknown>;
      feature.rice = {
        reach: requireNumberInRange(
          r.reach ?? feature.rice.reach,
          "rice.reach",
          1,
          1000000
        ),
        impact: requireNumberInRange(
          r.impact ?? feature.rice.impact,
          "rice.impact",
          0.25,
          3
        ),
        confidence: requireNumberInRange(
          r.confidence ?? feature.rice.confidence,
          "rice.confidence",
          0.1,
          1
        ),
        effort: requireNumberInRange(
          r.effort ?? feature.rice.effort,
          "rice.effort",
          0.25,
          500
        ),
      };
    }
    if (body.ice && typeof body.ice === "object") {
      const ice = body.ice as Record<string, unknown>;
      feature.ice = {
        impact: requireNumberInRange(
          ice.impact ?? feature.ice.impact,
          "ice.impact",
          1,
          10
        ),
        confidence: requireNumberInRange(
          ice.confidence ?? feature.ice.confidence,
          "ice.confidence",
          1,
          10
        ),
        ease: requireNumberInRange(
          ice.ease ?? feature.ice.ease,
          "ice.ease",
          1,
          10
        ),
      };
    }

    await feature.save();
    const project = await ProjectModel.findOne({
      externalId: feature.projectId,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    })
      .select("name")
      .lean();
    await recordActivity({
      actor,
      projectId: feature.projectId,
      projectName: project?.name,
      type: "feature_updated",
      title: "Updated feature",
      detail: feature.title,
    });
    res.json({ item: feature.toJSON() });
  } catch (err) {
    next(err);
  }
};

featuresRouter.patch("/:id", updateFeatureHandler);
featuresRouter.put("/:id", updateFeatureHandler);

featuresRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const feature = await FeatureModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!feature) {
      throw new HttpError(404, "Feature not found.");
    }

    await Promise.all([
      RoadmapItemModel.updateMany(
        {
          ownerId: actor.userId,
          workspaceId: actor.workspaceId,
          featureId: feature.externalId,
        },
        { $set: { featureId: null, featureRef: null } }
      ),
      feature.deleteOne(),
    ]);

    res.json({ deleted: true, id: feature.externalId });
  } catch (err) {
    next(err);
  }
});
