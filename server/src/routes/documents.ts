import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import {
  DocumentModel,
  ProjectModel,
  makeExternalId,
} from "../models/index.js";
import {
  parsePagination,
  requireEnum,
  requireString,
} from "../utils/validation.js";

const DOC_KINDS = ["prd", "strategy", "project_doc"] as const;

export const documentsRouter = Router();

documentsRouter.get("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const { page, limit, skip } = parsePagination(req.query);
    const filter: Record<string, unknown> = {
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    };

    if (typeof req.query.kind === "string" && req.query.kind !== "all") {
      filter.kind = requireEnum(req.query.kind, DOC_KINDS, "kind");
    }
    if (typeof req.query.projectId === "string" && req.query.projectId.trim()) {
      filter.projectId = req.query.projectId.trim();
    }

    const [items, total] = await Promise.all([
      DocumentModel.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      DocumentModel.countDocuments(filter),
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

documentsRouter.post("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const body = req.body as Record<string, unknown>;
    const kind = body.kind
      ? requireEnum(body.kind, DOC_KINDS, "kind")
      : "prd";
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

    const created = await DocumentModel.create({
      externalId:
        typeof body.id === "string" && body.id.trim()
          ? body.id.trim()
          : makeExternalId(kind),
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      projectId,
      projectRef,
      kind,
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

const updateDocumentHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const doc = await DocumentModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!doc) {
      throw new HttpError(404, "Document not found.");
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

documentsRouter.patch("/:id", updateDocumentHandler);
documentsRouter.put("/:id", updateDocumentHandler);

documentsRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const doc = await DocumentModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!doc) {
      throw new HttpError(404, "Document not found.");
    }
    await doc.deleteOne();
    res.json({ deleted: true, id: doc.externalId });
  } catch (err) {
    next(err);
  }
});
