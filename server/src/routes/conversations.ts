import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import {
  ConversationModel,
  ProjectModel,
  makeExternalId,
} from "../models/index.js";
import {
  optionalString,
  parsePagination,
  requireString,
} from "../utils/validation.js";

export const conversationsRouter = Router();

conversationsRouter.get("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    };

    const [items, total] = await Promise.all([
      ConversationModel.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      ConversationModel.countDocuments(filter),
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

conversationsRouter.get("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const conv = await ConversationModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!conv) {
      throw new HttpError(404, "Conversation not found.");
    }
    res.json({ item: conv.toJSON() });
  } catch (err) {
    next(err);
  }
});

conversationsRouter.post("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const body = req.body as Record<string, unknown>;
    const title = optionalString(body.title, "New conversation", 200);

    let projectId: string | null = null;
    let projectRef = null;
    if (typeof body.projectId === "string" && body.projectId.trim()) {
      const project = await ProjectModel.findOne({
        externalId: body.projectId.trim(),
        ownerId: actor.userId,
        workspaceId: actor.workspaceId,
      });
      if (!project) throw new HttpError(404, "Referenced project not found.");
      projectId = project.externalId;
      projectRef = project._id;
    }

    const messages = Array.isArray(body.messages) ? body.messages : [];

    const created = await ConversationModel.create({
      externalId:
        typeof body.id === "string" && body.id.trim()
          ? body.id.trim()
          : makeExternalId("conv"),
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      projectId,
      projectRef,
      title,
      messages,
    });

    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

const updateConversationHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const conv = await ConversationModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!conv) {
      throw new HttpError(404, "Conversation not found.");
    }

    const body = req.body as Record<string, unknown>;
    if (body.title !== undefined) {
      conv.title = requireString(body.title, "title", 1, 200);
    }
    if (body.projectId !== undefined) {
      if (!body.projectId) {
        conv.projectId = null;
        conv.projectRef = null;
      } else if (typeof body.projectId === "string") {
        const project = await ProjectModel.findOne({
          externalId: body.projectId.trim(),
          ownerId: actor.userId,
          workspaceId: actor.workspaceId,
        });
        if (!project) throw new HttpError(404, "Referenced project not found.");
        conv.projectId = project.externalId;
        conv.projectRef = project._id;
      }
    }
    if (body.clear === true) {
      conv.set("messages", []);
    } else if (Array.isArray(body.appendMessages)) {
      for (const msg of body.appendMessages) {
        conv.messages.push(msg);
      }
    } else if (Array.isArray(body.messages)) {
      conv.set("messages", body.messages);
    }

    await conv.save();
    res.json({ item: conv.toJSON() });
  } catch (err) {
    next(err);
  }
};

conversationsRouter.patch("/:id", updateConversationHandler);
conversationsRouter.put("/:id", updateConversationHandler);

conversationsRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const conv = await ConversationModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!conv) {
      throw new HttpError(404, "Conversation not found.");
    }
    await conv.deleteOne();
    res.json({ deleted: true, id: conv.externalId });
  } catch (err) {
    next(err);
  }
});
