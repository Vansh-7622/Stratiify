import { Router, type RequestHandler } from "express";
import { HttpError } from "../middleware/errorHandler.js";
import { getActor } from "../middleware/workspaceContext.js";
import {
  CompetitorModel,
  ProjectModel,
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

const SOURCE_TYPES = [
  "manual_entry",
  "sample_template",
  "verified_research",
] as const;

export const competitorsRouter = Router();

competitorsRouter.get("/", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const { page, limit, skip } = parsePagination(req.query);
    const filter: Record<string, unknown> = {
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    };

    if (
      typeof req.query.sourceType === "string" &&
      req.query.sourceType !== "all"
    ) {
      filter.sourceType = requireEnum(
        req.query.sourceType,
        SOURCE_TYPES,
        "sourceType"
      );
    }

    const [items, total] = await Promise.all([
      CompetitorModel.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      CompetitorModel.countDocuments(filter),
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

competitorsRouter.post("/", async (req, res, next) => {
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

    const swotObj = (body.swot ?? {}) as Record<string, unknown>;

    const created = await CompetitorModel.create({
      externalId:
        typeof body.id === "string" && body.id.trim()
          ? body.id.trim()
          : makeExternalId("comp"),
      workspaceId: actor.workspaceId,
      ownerId: actor.userId,
      ownershipStatus: actor.ownershipStatus,
      projectIds: projects.map((p) => p.externalId),
      projectRefs: projects.map((p) => p._id),
      companyName: requireString(body.companyName, "companyName", 2, 160),
      website: optionalString(body.website, "", 300),
      productDescription: requireString(
        body.productDescription,
        "productDescription",
        5,
        2000
      ),
      pricingNotes: optionalString(body.pricingNotes, ""),
      targetAudience: optionalString(body.targetAudience, ""),
      strengths: optionalString(body.strengths, ""),
      weaknesses: optionalString(body.weaknesses, ""),
      featureMatrix:
        body.featureMatrix && typeof body.featureMatrix === "object"
          ? body.featureMatrix
          : {},
      swot: {
        strengths: optionalString(swotObj.strengths, ""),
        weaknesses: optionalString(swotObj.weaknesses, ""),
        opportunities: optionalString(swotObj.opportunities, ""),
        threats: optionalString(swotObj.threats, ""),
      },
      sourceType: body.sourceType
        ? requireEnum(body.sourceType, SOURCE_TYPES, "sourceType")
        : "manual_entry",
      researchNotes: optionalString(body.researchNotes, ""),
    });

    await recordActivity({
      actor,
      projectId: projects[0]?.externalId ?? null,
      type: "competitor_updated",
      title: "Added competitor profile",
      detail: created.companyName,
    });

    res.status(201).json({ item: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

const updateCompetitorHandler: RequestHandler = async (req, res, next) => {
  try {
    const actor = getActor(req);
    const comp = await CompetitorModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!comp) {
      throw new HttpError(404, "Competitor profile not found.");
    }

    const body = req.body as Record<string, unknown>;
    if (body.companyName !== undefined) {
      comp.companyName = requireString(body.companyName, "companyName", 2, 160);
    }
    if (body.website !== undefined) {
      comp.website = optionalString(body.website, "", 300);
    }
    if (body.productDescription !== undefined) {
      comp.productDescription = requireString(
        body.productDescription,
        "productDescription",
        5,
        2000
      );
    }
    if (body.pricingNotes !== undefined) {
      comp.pricingNotes = optionalString(body.pricingNotes, "");
    }
    if (body.targetAudience !== undefined) {
      comp.targetAudience = optionalString(body.targetAudience, "");
    }
    if (body.strengths !== undefined) {
      comp.strengths = optionalString(body.strengths, "");
    }
    if (body.weaknesses !== undefined) {
      comp.weaknesses = optionalString(body.weaknesses, "");
    }
    if (body.sourceType !== undefined) {
      comp.sourceType = requireEnum(
        body.sourceType,
        SOURCE_TYPES,
        "sourceType"
      );
    }
    if (body.researchNotes !== undefined) {
      comp.researchNotes = optionalString(body.researchNotes, "");
    }
    if (body.featureMatrix !== undefined && typeof body.featureMatrix === "object" && body.featureMatrix !== null) {
      comp.set("featureMatrix", body.featureMatrix);
    }
    if (body.swot !== undefined && typeof body.swot === "object" && body.swot !== null) {
      const swotObj = body.swot as Record<string, unknown>;
      comp.swot = {
        strengths: optionalString(swotObj.strengths, comp.swot?.strengths ?? ""),
        weaknesses: optionalString(swotObj.weaknesses, comp.swot?.weaknesses ?? ""),
        opportunities: optionalString(
          swotObj.opportunities,
          comp.swot?.opportunities ?? ""
        ),
        threats: optionalString(swotObj.threats, comp.swot?.threats ?? ""),
      };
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
      comp.projectIds = projects.map((p) => p.externalId);
      comp.projectRefs = projects.map((p) => p._id);
    }

    await comp.save();
    await recordActivity({
      actor,
      projectId: comp.projectIds[0] ?? null,
      type: "competitor_updated",
      title: "Updated competitor profile",
      detail: comp.companyName,
    });
    res.json({ item: comp.toJSON() });
  } catch (err) {
    next(err);
  }
};

competitorsRouter.patch("/:id", updateCompetitorHandler);
competitorsRouter.put("/:id", updateCompetitorHandler);

competitorsRouter.delete("/:id", async (req, res, next) => {
  try {
    const actor = getActor(req);
    const comp = await CompetitorModel.findOne({
      externalId: req.params.id,
      ownerId: actor.userId,
      workspaceId: actor.workspaceId,
    });
    if (!comp) {
      throw new HttpError(404, "Competitor profile not found.");
    }
    await comp.deleteOne();
    res.json({ deleted: true, id: comp.externalId });
  } catch (err) {
    next(err);
  }
});
