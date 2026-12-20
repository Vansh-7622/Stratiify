import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import { ProjectModel, TaskModel, makeExternalId } from "../models/index.js";
import { recordActivity } from "../utils/activityLogger.js";
import {
  optionalString,
  parsePagination,
  requireEnum,
  requireString,
} from "../utils/validation.js";

const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;

async function syncProjectProgress(
  ownerId: unknown,
  workspaceId: string,
  projectId: string
): Promise<void> {
  const tasks = await TaskModel.find({ ownerId, workspaceId, projectId })
    .select("status")
    .lean();
  if (tasks.length === 0) return;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const progress = Math.round((doneCount / tasks.length) * 100);
  await ProjectModel.updateOne(
    { ownerId, workspaceId, externalId: projectId },
    { $set: { progress } }
  );
}

export const tasksRouter = Router();

tasksRouter.get("/", async (req, res, next) => {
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
    if (typeof req.query.status === "string" && req.query.status !== "all") {
      filter.status = requireEnum(req.query.status, TASK_STATUSES, "status");
    }

    const [items, total] = await Promise.all([
      TaskModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit),
      TaskModel.countDocuments(filter),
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

tasksRouter.post("/", async (req, res, next) => {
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

    const title = requireString(body.title, "title", 3, 240);
    const description = optionalString(body.description, "");
    const status = body.status
      ? requireEnum(body.status, TASK_STATUSES, "status")
      : "todo";
    const priority = body.priority
      ? requireEnum(body.priority, PRIORITIES, "priority")
      : "medium";
    const dueDate = requireString(body.dueDate, "dueDate", 4, 40);
    const assignee = optionalString(body.assignee, "Unassigned", 120);
    const externalId =
      typeof body.id === "string" && body.id.trim()
        ? body.id.trim()
        : makeExternalId("task");

    const created = await TaskModel.create({
      externalId,
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      projectId: project.externalId,
      projectRef: project._id,
      title,
      description,
      status,
      priority,
      dueDate,
      assignee,
    });

    await syncProjectProgress(actor.userId, actor.workspaceId, project.externalId);
    await recordActivity({
      actor,
      projectId: project.externalId,
      projectName: project.name,
      type: created.status === "done" ? "task_completed" : "task_created",
      title: created.status === "done" ? "Completed task" : "Created task",
      detail: created.title,
      actorName: created.assignee,
    });
    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

const updateTaskHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const task = await TaskModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!task) {
      throw new HttpError(404, "Task not found.");
    }

    const previousStatus = task.status;
    const body = req.body as Record<string, unknown>;
    if (body.title !== undefined) {
      task.title = requireString(body.title, "title", 3, 240);
    }
    if (body.description !== undefined) {
      task.description = optionalString(body.description, "");
    }
    if (body.status !== undefined) {
      task.status = requireEnum(body.status, TASK_STATUSES, "status");
    }
    if (body.priority !== undefined) {
      task.priority = requireEnum(body.priority, PRIORITIES, "priority");
    }
    if (body.dueDate !== undefined) {
      task.dueDate = requireString(body.dueDate, "dueDate", 4, 40);
    }
    if (body.assignee !== undefined) {
      task.assignee = optionalString(body.assignee, task.assignee, 120);
    }

    await task.save();
    await syncProjectProgress(actor.userId, actor.workspaceId, task.projectId);
    const project = await ProjectModel.findOne({
      externalId: task.projectId,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    })
      .select("name")
      .lean();
    const becameDone = previousStatus !== "done" && task.status === "done";
    await recordActivity({
      actor,
      projectId: task.projectId,
      projectName: project?.name,
      type: becameDone ? "task_completed" : "project_updated",
      title: becameDone ? "Completed task" : "Updated task",
      detail: task.title,
      actorName: task.assignee,
    });
    res.json({ item: task.toJSON() });
  } catch (err) {
    next(err);
  }
};

tasksRouter.patch("/:id", updateTaskHandler);
tasksRouter.put("/:id", updateTaskHandler);

tasksRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const task = await TaskModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!task) {
      throw new HttpError(404, "Task not found.");
    }

    const projectId = task.projectId;
    await task.deleteOne();
    await syncProjectProgress(actor.userId, actor.workspaceId, projectId);
    res.json({ deleted: true, id: task.externalId });
  } catch (err) {
    next(err);
  }
});
