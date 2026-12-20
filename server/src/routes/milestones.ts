import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import { MilestoneModel, ProjectModel, makeExternalId } from "../models/index.js";
import { recordActivity } from "../utils/activityLogger.js";
import {
  optionalString,
  requireEnum,
  requireString,
} from "../utils/validation.js";

const MILESTONE_STATUSES = ["upcoming", "in_progress", "completed"] as const;

export const milestonesRouter = Router();

milestonesRouter.get("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const filter: Record<string, unknown> = {
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    };
    if (typeof req.query.projectId === "string" && req.query.projectId.trim()) {
      filter.projectId = req.query.projectId.trim();
    }
    const items = await MilestoneModel.find(filter).sort({ targetDate: 1 });
    res.json({ items: items.map((doc) => doc.toJSON()) });
  } catch (err) {
    next(err);
  }
});

milestonesRouter.post("/", async (req, res, next) => {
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

    const title = requireString(body.title, "title", 3, 200);
    const targetDate = requireString(body.targetDate, "targetDate", 4, 40);
    const status = body.status
      ? requireEnum(body.status, MILESTONE_STATUSES, "status")
      : "upcoming";
    const owner = optionalString(body.owner, "Unassigned", 120);
    const externalId =
      typeof body.id === "string" && body.id.trim()
        ? body.id.trim()
        : makeExternalId("ms");

    const created = await MilestoneModel.create({
      externalId,
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      projectId: project.externalId,
      projectRef: project._id,
      title,
      targetDate,
      status,
      owner,
    });

    await recordActivity({
      actor,
      projectId: project.externalId,
      projectName: project.name,
      type: "project_updated",
      title: "Added milestone",
      detail: created.title,
      actorName: created.owner,
    });

    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

const updateMilestoneHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const ms = await MilestoneModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!ms) {
      throw new HttpError(404, "Milestone not found.");
    }

    const previousStatus = ms.status;
    const body = req.body as Record<string, unknown>;
    if (body.title !== undefined) {
      ms.title = requireString(body.title, "title", 3, 200);
    }
    if (body.targetDate !== undefined) {
      ms.targetDate = requireString(body.targetDate, "targetDate", 4, 40);
    }
    if (body.status !== undefined) {
      ms.status = requireEnum(body.status, MILESTONE_STATUSES, "status");
    }
    if (body.owner !== undefined) {
      ms.owner = optionalString(body.owner, ms.owner, 120);
    }

    await ms.save();
    if (previousStatus !== "completed" && ms.status === "completed") {
      const project = await ProjectModel.findOne({
        externalId: ms.projectId,
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
      })
        .select("name")
        .lean();
      await recordActivity({
        actor,
        projectId: ms.projectId,
        projectName: project?.name,
        type: "milestone_completed",
        title: "Completed milestone",
        detail: ms.title,
        actorName: ms.owner,
      });
    }
    res.json({ item: ms.toJSON() });
  } catch (err) {
    next(err);
  }
};

milestonesRouter.patch("/:id", updateMilestoneHandler);
milestonesRouter.put("/:id", updateMilestoneHandler);

milestonesRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const ms = await MilestoneModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!ms) {
      throw new HttpError(404, "Milestone not found.");
    }
    await ms.deleteOne();
    res.json({ deleted: true, id: ms.externalId });
  } catch (err) {
    next(err);
  }
});
