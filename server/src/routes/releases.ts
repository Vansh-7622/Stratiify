import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import {
  FeatureModel,
  ProjectModel,
  ReleaseModel,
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

const RELEASE_STATUSES = [
  "planned",
  "in_progress",
  "ready",
  "released",
] as const;

export const releasesRouter = Router();

releasesRouter.get("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const { page, limit, skip } = parsePagination(req.query);
    const filter: Record<string, unknown> = {
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    };

    if (typeof req.query.status === "string" && req.query.status !== "all") {
      filter.status = requireEnum(req.query.status, RELEASE_STATUSES, "status");
    }

    const [items, total] = await Promise.all([
      ReleaseModel.find(filter).sort({ plannedDate: 1 }).skip(skip).limit(limit),
      ReleaseModel.countDocuments(filter),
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

releasesRouter.post("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const body = req.body as Record<string, unknown>;

    const projectIds = optionalStringArray(body.projectIds, "projectIds");
    const projects =
      projectIds.length > 0
        ? await ProjectModel.find({
            externalId: { $in: projectIds },
            ownerId: actor.userId,
            workspaceId: actor.workspaceId,
          }).select("_id externalId")
        : [];

    const validProjectIds = projects.map((p) => p.externalId);
    const projectRefs = projects.map((p) => p._id);

    const created = await ReleaseModel.create({
      externalId:
        typeof body.id === "string" && body.id.trim()
          ? body.id.trim()
          : makeExternalId("rel"),
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      version: requireString(body.version, "version", 2, 40),
      name: requireString(body.name, "name", 3, 160),
      description: optionalString(body.description, ""),
      status: body.status
        ? requireEnum(body.status, RELEASE_STATUSES, "status")
        : "planned",
      plannedDate: requireString(body.plannedDate, "plannedDate", 4, 40),
      projectIds: validProjectIds,
      projectRefs,
      milestoneIds: optionalStringArray(body.milestoneIds, "milestoneIds"),
      releaseNotes: optionalString(body.releaseNotes, ""),
    });

    const featureIds = optionalStringArray(body.featureIds, "featureIds");
    if (featureIds.length > 0) {
      await FeatureModel.updateMany(
        {
          externalId: { $in: featureIds },
          ownerId: actor.userId,
          workspaceId: actor.workspaceId,
        },
        { $set: { releaseId: created.externalId, releaseRef: created._id } }
      );
    }

    await recordActivity({
      actor,
      projectId: projects[0]?.externalId ?? null,
      type: "release_updated",
      title: "Created release",
      detail: `${created.version} — ${created.name}`,
    });

    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

const updateReleaseHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const release = await ReleaseModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!release) {
      throw new HttpError(404, "Release not found.");
    }

    const body = req.body as Record<string, unknown>;
    if (body.version !== undefined) {
      release.version = requireString(body.version, "version", 2, 40);
    }
    if (body.name !== undefined) {
      release.name = requireString(body.name, "name", 3, 160);
    }
    if (body.description !== undefined) {
      release.description = optionalString(body.description, "");
    }
    if (body.status !== undefined) {
      release.status = requireEnum(body.status, RELEASE_STATUSES, "status");
    }
    if (body.plannedDate !== undefined) {
      release.plannedDate = requireString(body.plannedDate, "plannedDate", 4, 40);
    }
    if (body.milestoneIds !== undefined) {
      release.milestoneIds = optionalStringArray(
        body.milestoneIds,
        "milestoneIds"
      );
    }
    if (body.releaseNotes !== undefined) {
      release.releaseNotes = optionalString(body.releaseNotes, "");
    }
    if (body.projectIds !== undefined) {
      const requested = optionalStringArray(body.projectIds, "projectIds");
      const projects =
        requested.length > 0
          ? await ProjectModel.find({
              externalId: { $in: requested },
              ownerId: actor.userId,
              workspaceId: actor.workspaceId,
            }).select("_id externalId")
          : [];
      release.projectIds = projects.map((p) => p.externalId);
      release.projectRefs = projects.map((p) => p._id);
    }

    await release.save();

    if (body.featureIds !== undefined) {
      const featureIds = optionalStringArray(body.featureIds, "featureIds");
      await FeatureModel.updateMany(
        {
          ownerId: actor.userId,
          workspaceId: actor.workspaceId,
          releaseId: release.externalId,
          externalId: { $nin: featureIds },
        },
        { $set: { releaseId: null, releaseRef: null } }
      );
      if (featureIds.length > 0) {
        await FeatureModel.updateMany(
          {
            ownerId: actor.userId,
            workspaceId: actor.workspaceId,
            externalId: { $in: featureIds },
          },
          { $set: { releaseId: release.externalId, releaseRef: release._id } }
        );
      }
    }

    await recordActivity({
      actor,
      projectId: release.projectIds[0] ?? null,
      type: "release_updated",
      title: "Updated release",
      detail: `${release.version} — ${release.name}`,
    });

    res.json({ item: release.toJSON() });
  } catch (err) {
    next(err);
  }
};

releasesRouter.patch("/:id", updateReleaseHandler);
releasesRouter.put("/:id", updateReleaseHandler);

releasesRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const release = await ReleaseModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!release) {
      throw new HttpError(404, "Release not found.");
    }

    await Promise.all([
      FeatureModel.updateMany(
        {
          ownerId: actor.userId,
          workspaceId: actor.workspaceId,
          releaseId: release.externalId,
        },
        { $set: { releaseId: null, releaseRef: null } }
      ),
      release.deleteOne(),
    ]);
    res.json({ deleted: true, id: release.externalId });
  } catch (err) {
    next(err);
  }
});
