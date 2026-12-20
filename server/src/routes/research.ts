import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import {
  ProjectModel,
  ResearchDocumentModel,
  makeExternalId,
} from "../models/index.js";
import { parsePagination, requireString } from "../utils/validation.js";

export const researchRouter = Router();

researchRouter.get("/", async (req, res, next) => {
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

    const [items, total] = await Promise.all([
      ResearchDocumentModel.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      ResearchDocumentModel.countDocuments(filter),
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

researchRouter.post("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const body = req.body as Record<string, unknown>;
    const title = requireString(body.title, "title", 2, 240);
    if (!body.content || typeof body.content !== "object") {
      throw new HttpError(400, "content object is required.");
    }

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

    const created = await ResearchDocumentModel.create({
      externalId:
        typeof body.id === "string" && body.id.trim()
          ? body.id.trim()
          : makeExternalId("res"),
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      projectId,
      projectRef,
      title,
      inputs:
        body.inputs && typeof body.inputs === "object" ? body.inputs : {},
      content: body.content,
      isMockOutput:
        typeof body.isMockOutput === "boolean" ? body.isMockOutput : true,
    });

    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

const updateResearchHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const doc = await ResearchDocumentModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!doc) {
      throw new HttpError(404, "Research document not found.");
    }

    const body = req.body as Record<string, unknown>;
    if (body.title !== undefined) {
      doc.title = requireString(body.title, "title", 2, 240);
    }
    if (body.projectId !== undefined) {
      if (!body.projectId) {
        doc.projectId = null;
        doc.projectRef = null;
      } else if (typeof body.projectId === "string") {
        const project = await ProjectModel.findOne({
          externalId: body.projectId.trim(),
          ownerId: actor.userId,
          workspaceId: actor.workspaceId,
        });
        if (!project) throw new HttpError(404, "Referenced project not found.");
        doc.projectId = project.externalId;
        doc.projectRef = project._id;
      }
    }
    if (body.inputs !== undefined && typeof body.inputs === "object") {
      doc.inputs = body.inputs;
    }
    if (body.content !== undefined && typeof body.content === "object") {
      doc.content = body.content;
    }

    await doc.save();
    res.json({ item: doc.toJSON() });
  } catch (err) {
    next(err);
  }
};

researchRouter.patch("/:id", updateResearchHandler);
researchRouter.put("/:id", updateResearchHandler);

researchRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const doc = await ResearchDocumentModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!doc) {
      throw new HttpError(404, "Research document not found.");
    }
    await doc.deleteOne();
    res.json({ deleted: true, id: doc.externalId });
  } catch (err) {
    next(err);
  }
});
