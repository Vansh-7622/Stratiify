import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import {
  CompetitorModel,
  FeatureModel,
  MilestoneModel,
  ProjectModel,
  ReleaseModel,
  RoadmapItemModel,
  TaskModel,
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

const PROJECT_STATUSES = [
  "planning",
  "in_progress",
  "in_review",
  "completed",
  "on_hold",
] as const;

const PRIORITIES = ["low", "medium", "high", "critical"] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "KP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const projectsRouter = Router();

projectsRouter.get("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const { page, limit, skip } = parsePagination(req.query);
    const filter: Record<string, unknown> = {
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    };

    if (typeof req.query.status === "string" && req.query.status !== "all") {
      filter.status = requireEnum(req.query.status, PROJECT_STATUSES, "status");
    }

    const [items, total] = await Promise.all([
      ProjectModel.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      ProjectModel.countDocuments(filter),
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

projectsRouter.get("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const project = await ProjectModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!project) {
      throw new HttpError(404, "Project not found.");
    }
    res.json({ item: project.toJSON() });
  } catch (err) {
    next(err);
  }
});

projectsRouter.post("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const body = req.body as Record<string, unknown>;

    const name = requireString(body.name, "name", 3, 200);
    const description = requireString(body.description, "description", 5, 2000);
    const overview = optionalString(body.overview, description);
    const documentation = optionalString(body.documentation, "");
    const status = body.status
      ? requireEnum(body.status, PROJECT_STATUSES, "status")
      : "planning";
    const priority = body.priority
      ? requireEnum(body.priority, PRIORITIES, "priority")
      : "medium";
    const targetDate = requireString(body.targetDate, "targetDate", 4, 40);
    const ownerName = optionalString(body.ownerName, "Unassigned", 120);
    const progress =
      body.progress !== undefined
        ? requireNumberInRange(body.progress, "progress", 0, 100)
        : status === "completed"
          ? 100
          : 0;

    const externalId =
      typeof body.id === "string" && body.id.trim()
        ? body.id.trim()
        : makeExternalId("proj");

    const created = await ProjectModel.create({
      externalId,
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      name,
      description,
      overview,
      documentation,
      status,
      priority,
      progress,
      owner: {
        name: ownerName,
        initials: getInitials(ownerName),
        role: "Product Lead",
      },
      targetDate,
    });

    await recordActivity({
      actor,
      projectId: created.externalId,
      projectName: created.name,
      type: "project_created",
      title: "Created project",
      detail: `Initialized "${created.name}" in ${created.status.replace("_", " ")} status.`,
      actorName: ownerName,
    });

    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

const updateProjectHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const project = await ProjectModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!project) {
      throw new HttpError(404, "Project not found.");
    }

    const body = req.body as Record<string, unknown>;
    if (body.name !== undefined) {
      project.name = requireString(body.name, "name", 3, 200);
    }
    if (body.description !== undefined) {
      project.description = requireString(
        body.description,
        "description",
        5,
        2000
      );
    }
    if (body.overview !== undefined) {
      project.overview = optionalString(body.overview, "");
    }
    if (body.documentation !== undefined) {
      project.documentation = optionalString(body.documentation, "");
    }
    if (body.status !== undefined) {
      project.status = requireEnum(body.status, PROJECT_STATUSES, "status");
    }
    if (body.priority !== undefined) {
      project.priority = requireEnum(body.priority, PRIORITIES, "priority");
    }
    if (body.progress !== undefined) {
      project.progress = requireNumberInRange(body.progress, "progress", 0, 100);
    }
    if (body.targetDate !== undefined) {
      project.targetDate = requireString(body.targetDate, "targetDate", 4, 40);
    }
    if (body.ownerName !== undefined) {
      const ownerName = optionalString(body.ownerName, "Unassigned", 120);
      project.owner = {
        name: ownerName,
        initials: getInitials(ownerName),
        role: project.owner?.role || "Product Lead",
      };
    }

    await project.save();
    await recordActivity({
      actor,
      projectId: project.externalId,
      projectName: project.name,
      type: "project_updated",
      title: "Updated project",
      detail: `Updated details for "${project.name}".`,
      actorName: project.owner?.name,
    });
    res.json({ item: project.toJSON() });
  } catch (err) {
    next(err);
  }
};

projectsRouter.patch("/:id", updateProjectHandler);
projectsRouter.put("/:id", updateProjectHandler);

projectsRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const project = await ProjectModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!project) {
      throw new HttpError(404, "Project not found.");
    }

    await Promise.all([
      TaskModel.deleteMany({
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
        projectId: project.externalId,
      }),
      MilestoneModel.deleteMany({
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
        projectId: project.externalId,
      }),
      FeatureModel.deleteMany({
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
        projectId: project.externalId,
      }),
      RoadmapItemModel.deleteMany({
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
        projectId: project.externalId,
      }),
      ReleaseModel.updateMany(
        { ownerId: actor.userId, workspaceId: actor.workspaceId },
        { $pull: { projectIds: project.externalId, projectRefs: project._id } }
      ),
      CompetitorModel.updateMany(
        { ownerId: actor.userId, workspaceId: actor.workspaceId },
        { $pull: { projectIds: project.externalId, projectRefs: project._id } }
      ),
      project.deleteOne(),
    ]);

    await recordActivity({
      actor,
      type: "project_updated",
      title: "Removed project",
      detail: `Deleted "${project.name}" and its associated items.`,
      actorName: project.owner?.name,
    });

    res.json({ deleted: true, id: project.externalId });
  } catch (err) {
    next(err);
  }
});
