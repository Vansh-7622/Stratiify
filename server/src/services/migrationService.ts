import mongoose from "mongoose";
import { HttpError } from "../middleware/errorHandler.js";
import {
  ActivityModel,
  AnalyticsDatasetModel,
  CompetitorModel,
  ConversationModel,
  DocumentModel,
  FeatureModel,
  MilestoneModel,
  type OwnershipStatus,
  ProjectModel,
  ReleaseModel,
  ResearchDocumentModel,
  RoadmapItemModel,
  TaskModel,
} from "../models/index.js";

export interface BackupCollectionCounts {
  projects: number;
  tasks: number;
  milestones: number;
  features: number;
  roadmapItems: number;
  releases: number;
  competitors: number;
  activities: number;
  conversations: number;
  prds: number;
  strategies: number;
  researches: number;
  analyticsDatasets: number;
}

export interface BackupPayload {
  backupVersion?: number;
  schemaVersion?: number;
  data: {
    workspace: {
      projects?: Array<Record<string, unknown>>;
      tasks?: Array<Record<string, unknown>>;
      milestones?: Array<Record<string, unknown>>;
      features?: Array<Record<string, unknown>>;
      roadmapItems?: Array<Record<string, unknown>>;
      releases?: Array<Record<string, unknown>>;
      competitors?: Array<Record<string, unknown>>;
      activities?: Array<Record<string, unknown>>;
    };
    conversations?: Array<Record<string, unknown>>;
    prds?: Array<Record<string, unknown>>;
    strategies?: Array<Record<string, unknown>>;
    researches?: Array<Record<string, unknown>>;
    analyticsDatasets?: Array<Record<string, unknown>>;
  };
}

export interface MigrationSummary {
  dryRun: boolean;
  ownerExternalId: string;
  ownershipStatus: OwnershipStatus;
  targetDatabase: string;
  incomingCounts: BackupCollectionCounts;
  inserted: BackupCollectionCounts;
  skippedDuplicates: BackupCollectionCounts;
  duplicateIds: string[];
  missingRelationships: string[];
  ownershipMismatches: string[];
  warnings: string[];
  errors: string[];
  durationMs: number;
}

function emptyCounts(): BackupCollectionCounts {
  return {
    projects: 0,
    tasks: 0,
    milestones: 0,
    features: 0,
    roadmapItems: 0,
    releases: 0,
    competitors: 0,
    activities: 0,
    conversations: 0,
    prds: 0,
    strategies: 0,
    researches: 0,
    analyticsDatasets: 0,
  };
}

export function validateBackupPayload(raw: unknown): BackupPayload {
  if (!raw || typeof raw !== "object") {
    throw new HttpError(400, "Backup payload must be a JSON object.");
  }
  const obj = raw as Partial<BackupPayload>;
  if (!obj.data || typeof obj.data !== "object" || !obj.data.workspace) {
    throw new HttpError(
      400,
      "Invalid backup structure: data.workspace is required."
    );
  }
  return obj as BackupPayload;
}

async function getExistingIdSet(
  model: mongoose.Model<any>,
  ownerId: mongoose.Types.ObjectId,
  ids: string[]
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const docs = await model
    .find({ ownerId, externalId: { $in: ids } })
    .select("externalId")
    .lean<Array<{ externalId: string }>>();
  return new Set(docs.map((d) => d.externalId));
}

function extractIds(items: Array<Record<string, unknown>>): string[] {
  return items
    .map((item) => (typeof item.id === "string" ? item.id.trim() : ""))
    .filter(Boolean);
}

export async function previewMigration(params: {
  ownerId: mongoose.Types.ObjectId;
  ownerExternalId: string;
  ownershipStatus: OwnershipStatus;
  payload: BackupPayload;
}): Promise<MigrationSummary> {
  const started = Date.now();
  const { ownerId, ownerExternalId, ownershipStatus, payload } = params;
  const ws = payload.data.workspace;

  const projects = ws.projects ?? [];
  const tasks = ws.tasks ?? [];
  const milestones = ws.milestones ?? [];
  const features = ws.features ?? [];
  const roadmapItems = ws.roadmapItems ?? [];
  const releases = ws.releases ?? [];
  const competitors = ws.competitors ?? [];
  const activities = ws.activities ?? [];
  const conversations = payload.data.conversations ?? [];
  const prds = payload.data.prds ?? [];
  const strategies = payload.data.strategies ?? [];
  const researches = payload.data.researches ?? [];
  const analyticsDatasets = payload.data.analyticsDatasets ?? [];

  const [
    existingProjects,
    existingTasks,
    existingMilestones,
    existingFeatures,
    existingRoadmap,
    existingReleases,
    existingCompetitors,
    existingActivities,
    existingConversations,
    existingPrds,
    existingStrategies,
    existingResearches,
    existingAnalytics,
  ] = await Promise.all([
    getExistingIdSet(ProjectModel, ownerId, extractIds(projects)),
    getExistingIdSet(TaskModel, ownerId, extractIds(tasks)),
    getExistingIdSet(MilestoneModel, ownerId, extractIds(milestones)),
    getExistingIdSet(FeatureModel, ownerId, extractIds(features)),
    getExistingIdSet(RoadmapItemModel, ownerId, extractIds(roadmapItems)),
    getExistingIdSet(ReleaseModel, ownerId, extractIds(releases)),
    getExistingIdSet(CompetitorModel, ownerId, extractIds(competitors)),
    getExistingIdSet(ActivityModel, ownerId, extractIds(activities)),
    getExistingIdSet(ConversationModel, ownerId, extractIds(conversations)),
    getExistingIdSet(DocumentModel, ownerId, extractIds(prds)),
    getExistingIdSet(DocumentModel, ownerId, extractIds(strategies)),
    getExistingIdSet(ResearchDocumentModel, ownerId, extractIds(researches)),
    getExistingIdSet(
      AnalyticsDatasetModel,
      ownerId,
      extractIds(analyticsDatasets)
    ),
  ]);

  const countSplit = (
    items: Array<Record<string, unknown>>,
    existing: Set<string>
  ) => {
    let dup = 0;
    let ins = 0;
    for (const item of items) {
      const id = typeof item.id === "string" ? item.id.trim() : "";
      if (id && existing.has(id)) dup++;
      else ins++;
    }
    return { ins, dup };
  };

  const incomingCounts: BackupCollectionCounts = {
    projects: projects.length,
    tasks: tasks.length,
    milestones: milestones.length,
    features: features.length,
    roadmapItems: roadmapItems.length,
    releases: releases.length,
    competitors: competitors.length,
    activities: activities.length,
    conversations: conversations.length,
    prds: prds.length,
    strategies: strategies.length,
    researches: researches.length,
    analyticsDatasets: analyticsDatasets.length,
  };

  const p = countSplit(projects, existingProjects);
  const t = countSplit(tasks, existingTasks);
  const m = countSplit(milestones, existingMilestones);
  const f = countSplit(features, existingFeatures);
  const r = countSplit(roadmapItems, existingRoadmap);
  const rel = countSplit(releases, existingReleases);
  const c = countSplit(competitors, existingCompetitors);
  const a = countSplit(activities, existingActivities);
  const conv = countSplit(conversations, existingConversations);
  const prd = countSplit(prds, existingPrds);
  const strat = countSplit(strategies, existingStrategies);
  const res = countSplit(researches, existingResearches);
  const ana = countSplit(analyticsDatasets, existingAnalytics);

  const warnings: string[] = [];
  const duplicateIds: string[] = [];
  const missingRelationships: string[] = [];
  const ownershipMismatches: string[] = [];

  if (ownerExternalId === "user-kavya-patel") {
    ownershipMismatches.push(
      'Active actor still uses deprecated hardcoded owner "user-kavya-patel".'
    );
  }

  const checkPayloadDuplicates = (
    label: string,
    items: Array<Record<string, unknown>>
  ) => {
    const seen = new Set<string>();
    for (const item of items) {
      const id = typeof item.id === "string" ? item.id.trim() : "";
      if (!id) continue;
      if (seen.has(id)) {
        duplicateIds.push(`${label}:${id}`);
      }
      seen.add(id);
    }
  };

  checkPayloadDuplicates("project", projects);
  checkPayloadDuplicates("task", tasks);
  checkPayloadDuplicates("milestone", milestones);
  checkPayloadDuplicates("feature", features);
  checkPayloadDuplicates("roadmapItem", roadmapItems);
  checkPayloadDuplicates("release", releases);
  checkPayloadDuplicates("competitor", competitors);
  checkPayloadDuplicates("activity", activities);
  checkPayloadDuplicates("conversation", conversations);
  checkPayloadDuplicates("document", [...prds, ...strategies]);
  checkPayloadDuplicates("research", researches);
  checkPayloadDuplicates("analyticsDataset", analyticsDatasets);

  const incomingProjectIds = new Set(extractIds(projects));
  const incomingReleaseIds = new Set(extractIds(releases));
  const incomingFeatureIds = new Set(extractIds(features));
  const incomingRoadmapIds = new Set(extractIds(roadmapItems));

  const hasProject = (pid: string) =>
    incomingProjectIds.has(pid) || existingProjects.has(pid);

  for (const task of tasks) {
    const pid = String(task.projectId ?? "");
    if (pid && !hasProject(pid)) {
      const msg = `Task "${String(task.id)}" references missing project "${pid}".`;
      missingRelationships.push(msg);
      warnings.push(msg);
    }
  }
  for (const ms of milestones) {
    const pid = String(ms.projectId ?? "");
    if (pid && !hasProject(pid)) {
      const msg = `Milestone "${String(ms.id)}" references missing project "${pid}".`;
      missingRelationships.push(msg);
      warnings.push(msg);
    }
  }
  for (const feat of features) {
    const pid = String(feat.projectId ?? "");
    if (pid && !hasProject(pid)) {
      const msg = `Feature "${String(feat.id)}" references missing project "${pid}".`;
      missingRelationships.push(msg);
      warnings.push(msg);
    }
    const relId = typeof feat.releaseId === "string" ? feat.releaseId : "";
    if (relId && !incomingReleaseIds.has(relId) && !existingReleases.has(relId)) {
      const msg = `Feature "${String(feat.id)}" references missing release "${relId}".`;
      missingRelationships.push(msg);
      warnings.push(msg);
    }
  }
  for (const rm of roadmapItems) {
    const pid = String(rm.projectId ?? "");
    if (pid && !hasProject(pid)) {
      const msg = `RoadmapItem "${String(rm.id)}" references missing project "${pid}".`;
      missingRelationships.push(msg);
      warnings.push(msg);
    }
    const featId = typeof rm.featureId === "string" ? rm.featureId : "";
    if (featId && !incomingFeatureIds.has(featId) && !existingFeatures.has(featId)) {
      const msg = `RoadmapItem "${String(rm.id)}" references missing feature "${featId}".`;
      missingRelationships.push(msg);
      warnings.push(msg);
    }
    const deps = Array.isArray(rm.dependsOnIds) ? rm.dependsOnIds.map(String) : [];
    for (const dep of deps) {
      if (dep && !incomingRoadmapIds.has(dep) && !existingRoadmap.has(dep)) {
        const msg = `RoadmapItem "${String(rm.id)}" references missing dependency "${dep}".`;
        missingRelationships.push(msg);
        warnings.push(msg);
      }
    }
  }
  for (const rel of releases) {
    const pIds = Array.isArray(rel.projectIds) ? rel.projectIds.map(String) : [];
    for (const pid of pIds) {
      if (pid && !hasProject(pid)) {
        const msg = `Release "${String(rel.id)}" references missing project "${pid}".`;
        missingRelationships.push(msg);
        warnings.push(msg);
      }
    }
  }
  for (const comp of competitors) {
    const pIds = Array.isArray(comp.projectIds) ? comp.projectIds.map(String) : [];
    for (const pid of pIds) {
      if (pid && !hasProject(pid)) {
        const msg = `Competitor "${String(comp.id)}" references missing project "${pid}".`;
        missingRelationships.push(msg);
        warnings.push(msg);
      }
    }
  }
  for (const docGroup of [
    { label: "Conversation", items: conversations },
    { label: "PRD", items: prds },
    { label: "Strategy", items: strategies },
    { label: "Research", items: researches },
  ]) {
    for (const item of docGroup.items) {
      const pid = typeof item.projectId === "string" ? item.projectId : "";
      if (pid && !hasProject(pid)) {
        const msg = `${docGroup.label} "${String(item.id)}" references missing project "${pid}".`;
        missingRelationships.push(msg);
        warnings.push(msg);
      }
    }
  }

  const allIncomingCollections: Array<[string, Array<Record<string, unknown>>]> = [
    ["project", projects],
    ["task", tasks],
    ["milestone", milestones],
    ["feature", features],
    ["roadmapItem", roadmapItems],
    ["release", releases],
    ["competitor", competitors],
    ["activity", activities],
    ["conversation", conversations],
    ["prd", prds],
    ["strategy", strategies],
    ["research", researches],
    ["analyticsDataset", analyticsDatasets],
  ];
  for (const [label, items] of allIncomingCollections) {
    for (const item of items) {
      const id = String(item.id ?? "<unknown>");
      if (
        typeof item.ownerExternalId === "string" &&
        item.ownerExternalId.trim() !== "" &&
        item.ownerExternalId !== ownerExternalId
      ) {
        ownershipMismatches.push(
          `${label} "${id}" has mismatched ownerExternalId "${item.ownerExternalId}" (expected "${ownerExternalId}").`
        );
      }
      if (
        typeof item.ownershipStatus === "string" &&
        item.ownershipStatus.trim() !== "" &&
        item.ownershipStatus !== ownershipStatus
      ) {
        ownershipMismatches.push(
          `${label} "${id}" has mismatched ownershipStatus "${item.ownershipStatus}" (expected "${ownershipStatus}").`
        );
      }
    }
  }

  return {
    dryRun: true,
    ownerExternalId,
    ownershipStatus,
    targetDatabase: mongoose.connection.name || "stratiify",
    incomingCounts,
    inserted: {
      projects: p.ins,
      tasks: t.ins,
      milestones: m.ins,
      features: f.ins,
      roadmapItems: r.ins,
      releases: rel.ins,
      competitors: c.ins,
      activities: a.ins,
      conversations: conv.ins,
      prds: prd.ins,
      strategies: strat.ins,
      researches: res.ins,
      analyticsDatasets: ana.ins,
    },
    skippedDuplicates: {
      projects: p.dup,
      tasks: t.dup,
      milestones: m.dup,
      features: f.dup,
      roadmapItems: r.dup,
      releases: rel.dup,
      competitors: c.dup,
      activities: a.dup,
      conversations: conv.dup,
      prds: prd.dup,
      strategies: strat.dup,
      researches: res.dup,
      analyticsDatasets: ana.dup,
    },
    duplicateIds,
    missingRelationships,
    ownershipMismatches,
    warnings,
    errors: [],
    durationMs: Date.now() - started,
  };
}

export async function executeMigration(params: {
  ownerId: mongoose.Types.ObjectId;
  ownerExternalId: string;
  ownershipStatus: OwnershipStatus;
  payload: BackupPayload;
}): Promise<MigrationSummary> {
  const started = Date.now();
  const { ownerId, ownerExternalId, ownershipStatus, payload } = params;
  const ws = payload.data.workspace;

  const projects = ws.projects ?? [];
  const tasks = ws.tasks ?? [];
  const milestones = ws.milestones ?? [];
  const features = ws.features ?? [];
  const roadmapItems = ws.roadmapItems ?? [];
  const releases = ws.releases ?? [];
  const competitors = ws.competitors ?? [];
  const activities = ws.activities ?? [];
  const conversations = payload.data.conversations ?? [];
  const prds = payload.data.prds ?? [];
  const strategies = payload.data.strategies ?? [];
  const researches = payload.data.researches ?? [];
  const analyticsDatasets = payload.data.analyticsDatasets ?? [];

  const inserted = emptyCounts();
  const skippedDuplicates = emptyCounts();
  const warnings: string[] = [];
  const errors: string[] = [];

  // Map externalId -> MongoDB ObjectId for relational linking
  const projectRefMap = new Map<string, mongoose.Types.ObjectId>();
  const releaseRefMap = new Map<string, mongoose.Types.ObjectId>();
  const featureRefMap = new Map<string, mongoose.Types.ObjectId>();

  // Preload any existing project/release/feature ObjectIds for retry safety
  const [existingProjs, existingRels, existingFeats] = await Promise.all([
    ProjectModel.find({ ownerId }).select("_id externalId").lean(),
    ReleaseModel.find({ ownerId }).select("_id externalId").lean(),
    FeatureModel.find({ ownerId }).select("_id externalId").lean(),
  ]);
  existingProjs.forEach((p) => projectRefMap.set(p.externalId, p._id));
  existingRels.forEach((r) => releaseRefMap.set(r.externalId, r._id));
  existingFeats.forEach((f) => featureRefMap.set(f.externalId, f._id));

  // 1. Projects
  for (const proj of projects) {
    const extId = String(proj.id ?? "").trim();
    if (!extId) continue;
    if (projectRefMap.has(extId)) {
      skippedDuplicates.projects++;
      continue;
    }
    try {
      const created = await ProjectModel.create({
        externalId: extId,
        workspaceId: String(proj.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        name: proj.name,
        description: proj.description,
        overview: proj.overview ?? "",
        documentation: proj.documentation ?? "",
        status: proj.status ?? "planning",
        priority: proj.priority ?? "medium",
        progress: Number(proj.progress ?? 0),
        owner: proj.owner ?? {
          name: "Unassigned",
          initials: "UN",
          role: "Product Owner",
        },
        targetDate: String(proj.targetDate ?? "2027-01-15"),
      });
      projectRefMap.set(extId, created._id);
      inserted.projects++;
    } catch (err) {
      errors.push(
        `Project ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 2. Releases (need projectRefs)
  for (const rel of releases) {
    const extId = String(rel.id ?? "").trim();
    if (!extId) continue;
    if (releaseRefMap.has(extId)) {
      skippedDuplicates.releases++;
      continue;
    }
    try {
      const projectIds = Array.isArray(rel.projectIds)
        ? rel.projectIds.map(String)
        : [];
      const projectRefs = projectIds
        .map((id) => projectRefMap.get(id))
        .filter((id): id is mongoose.Types.ObjectId => Boolean(id));

      const created = await ReleaseModel.create({
        externalId: extId,
        workspaceId: String(rel.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        version: rel.version,
        name: rel.name,
        description: rel.description ?? "",
        status: rel.status ?? "planned",
        plannedDate: String(rel.plannedDate ?? "2027-01-20"),
        projectIds,
        projectRefs,
        milestoneIds: Array.isArray(rel.milestoneIds) ? rel.milestoneIds : [],
        releaseNotes: rel.releaseNotes ?? "",
      });
      releaseRefMap.set(extId, created._id);
      inserted.releases++;
    } catch (err) {
      errors.push(
        `Release ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 3. Features (need projectRef + optional releaseRef)
  for (const feat of features) {
    const extId = String(feat.id ?? "").trim();
    if (!extId) continue;
    if (featureRefMap.has(extId)) {
      skippedDuplicates.features++;
      continue;
    }
    const projId = String(feat.projectId ?? "");
    const projectRef = projectRefMap.get(projId);
    if (!projectRef) {
      warnings.push(`Skipped feature ${extId}: missing parent project ${projId}.`);
      continue;
    }
    const relId = typeof feat.releaseId === "string" ? feat.releaseId : null;
    try {
      const created = await FeatureModel.create({
        externalId: extId,
        workspaceId: String(feat.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: projId,
        projectRef,
        releaseId: relId,
        releaseRef: relId ? releaseRefMap.get(relId) ?? null : null,
        title: feat.title,
        description: feat.description ?? "",
        status: feat.status ?? "proposed",
        priority: feat.priority ?? "medium",
        rice: feat.rice,
        ice: feat.ice,
      });
      featureRefMap.set(extId, created._id);
      inserted.features++;
    } catch (err) {
      errors.push(
        `Feature ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 4. Tasks
  const existingTaskIds = await getExistingIdSet(
    TaskModel,
    ownerId,
    extractIds(tasks)
  );
  for (const task of tasks) {
    const extId = String(task.id ?? "").trim();
    if (!extId) continue;
    if (existingTaskIds.has(extId)) {
      skippedDuplicates.tasks++;
      continue;
    }
    const projId = String(task.projectId ?? "");
    const projectRef = projectRefMap.get(projId);
    if (!projectRef) {
      warnings.push(`Skipped task ${extId}: missing parent project ${projId}.`);
      continue;
    }
    try {
      await TaskModel.create({
        externalId: extId,
        workspaceId: String(task.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: projId,
        projectRef,
        title: task.title,
        description: task.description ?? "",
        status: task.status ?? "todo",
        priority: task.priority ?? "medium",
        dueDate: String(task.dueDate ?? "2026-12-20"),
        assignee: task.assignee ?? "Unassigned",
      });
      inserted.tasks++;
    } catch (err) {
      errors.push(
        `Task ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 5. Milestones
  const existingMsIds = await getExistingIdSet(
    MilestoneModel,
    ownerId,
    extractIds(milestones)
  );
  for (const ms of milestones) {
    const extId = String(ms.id ?? "").trim();
    if (!extId) continue;
    if (existingMsIds.has(extId)) {
      skippedDuplicates.milestones++;
      continue;
    }
    const projId = String(ms.projectId ?? "");
    const projectRef = projectRefMap.get(projId);
    if (!projectRef) {
      warnings.push(`Skipped milestone ${extId}: missing project ${projId}.`);
      continue;
    }
    try {
      await MilestoneModel.create({
        externalId: extId,
        workspaceId: String(ms.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: projId,
        projectRef,
        title: ms.title,
        targetDate: String(ms.targetDate ?? "2026-12-22"),
        status: ms.status ?? "upcoming",
        owner: ms.owner ?? "Unassigned",
      });
      inserted.milestones++;
    } catch (err) {
      errors.push(
        `Milestone ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 6. Roadmap items
  const existingRmIds = await getExistingIdSet(
    RoadmapItemModel,
    ownerId,
    extractIds(roadmapItems)
  );
  for (const rm of roadmapItems) {
    const extId = String(rm.id ?? "").trim();
    if (!extId) continue;
    if (existingRmIds.has(extId)) {
      skippedDuplicates.roadmapItems++;
      continue;
    }
    const projId = String(rm.projectId ?? "");
    const projectRef = projectRefMap.get(projId);
    if (!projectRef) {
      warnings.push(`Skipped roadmap item ${extId}: missing project ${projId}.`);
      continue;
    }
    const featId = typeof rm.featureId === "string" ? rm.featureId : null;
    try {
      await RoadmapItemModel.create({
        externalId: extId,
        workspaceId: String(rm.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: projId,
        projectRef,
        featureId: featId,
        featureRef: featId ? featureRefMap.get(featId) ?? null : null,
        title: rm.title,
        description: rm.description ?? "",
        horizon: rm.horizon ?? "now",
        status: rm.status ?? "planned",
        priority: rm.priority ?? "medium",
        startDate: String(rm.startDate ?? "2026-12-08"),
        targetDate: String(rm.targetDate ?? "2027-01-15"),
        dependsOnIds: Array.isArray(rm.dependsOnIds) ? rm.dependsOnIds : [],
        order: Number(rm.order ?? 0),
      });
      inserted.roadmapItems++;
    } catch (err) {
      errors.push(
        `RoadmapItem ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 7. Competitors
  const existingCompIds = await getExistingIdSet(
    CompetitorModel,
    ownerId,
    extractIds(competitors)
  );
  for (const comp of competitors) {
    const extId = String(comp.id ?? "").trim();
    if (!extId) continue;
    if (existingCompIds.has(extId)) {
      skippedDuplicates.competitors++;
      continue;
    }
    const projectIds = Array.isArray(comp.projectIds)
      ? comp.projectIds.map(String)
      : [];
    const projectRefs = projectIds
      .map((id) => projectRefMap.get(id))
      .filter((id): id is mongoose.Types.ObjectId => Boolean(id));
    try {
      await CompetitorModel.create({
        externalId: extId,
        workspaceId: String(comp.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectIds,
        projectRefs,
        companyName: comp.companyName,
        website: comp.website ?? "",
        productDescription: comp.productDescription,
        pricingNotes: comp.pricingNotes ?? "",
        targetAudience: comp.targetAudience ?? "",
        strengths: comp.strengths ?? "",
        weaknesses: comp.weaknesses ?? "",
        featureMatrix: comp.featureMatrix ?? {},
        swot: comp.swot ?? {},
        sourceType: comp.sourceType ?? "sample_template",
        researchNotes: comp.researchNotes ?? "",
      });
      inserted.competitors++;
    } catch (err) {
      errors.push(
        `Competitor ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 8. Activities
  const existingActIds = await getExistingIdSet(
    ActivityModel,
    ownerId,
    extractIds(activities)
  );
  for (const act of activities) {
    const extId = String(act.id ?? "").trim();
    if (!extId) continue;
    if (existingActIds.has(extId)) {
      skippedDuplicates.activities++;
      continue;
    }
    try {
      await ActivityModel.create({
        externalId: extId,
        workspaceId: String(act.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: typeof act.projectId === "string" ? act.projectId : null,
        projectName:
          typeof act.projectName === "string" ? act.projectName : null,
        type: act.type,
        title: act.title,
        detail: act.detail,
        actor: act.actor,
        timestamp: String(act.timestamp ?? new Date().toISOString()),
      });
      inserted.activities++;
    } catch (err) {
      errors.push(
        `Activity ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 9. Conversations
  const existingConvIds = await getExistingIdSet(
    ConversationModel,
    ownerId,
    extractIds(conversations)
  );
  for (const conv of conversations) {
    const extId = String(conv.id ?? "").trim();
    if (!extId) continue;
    if (existingConvIds.has(extId)) {
      skippedDuplicates.conversations++;
      continue;
    }
    const projId =
      typeof conv.projectId === "string" ? conv.projectId : null;
    try {
      await ConversationModel.create({
        externalId: extId,
        workspaceId: String(conv.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: projId,
        projectRef: projId ? projectRefMap.get(projId) ?? null : null,
        title: conv.title ?? "Conversation",
        messages: Array.isArray(conv.messages) ? conv.messages : [],
      });
      inserted.conversations++;
    } catch (err) {
      errors.push(
        `Conversation ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 10. PRDs & Strategy Documents
  const existingDocIds = await getExistingIdSet(DocumentModel, ownerId, [
    ...extractIds(prds),
    ...extractIds(strategies),
  ]);

  for (const prd of prds) {
    const extId = String(prd.id ?? "").trim();
    if (!extId) continue;
    if (existingDocIds.has(extId)) {
      skippedDuplicates.prds++;
      continue;
    }
    const projId = typeof prd.projectId === "string" ? prd.projectId : null;
    try {
      await DocumentModel.create({
        externalId: extId,
        workspaceId: String(prd.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: projId,
        projectRef: projId ? projectRefMap.get(projId) ?? null : null,
        kind: "prd",
        title: prd.title,
        inputs: prd.inputs ?? {},
        content: prd.content ?? {},
        isMockOutput: prd.isMockOutput !== false,
      });
      inserted.prds++;
    } catch (err) {
      errors.push(
        `PRD ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  for (const strat of strategies) {
    const extId = String(strat.id ?? "").trim();
    if (!extId) continue;
    if (existingDocIds.has(extId)) {
      skippedDuplicates.strategies++;
      continue;
    }
    const projId =
      typeof strat.projectId === "string" ? strat.projectId : null;
    try {
      await DocumentModel.create({
        externalId: extId,
        workspaceId: String(strat.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: projId,
        projectRef: projId ? projectRefMap.get(projId) ?? null : null,
        kind: "strategy",
        title: strat.title,
        inputs: strat.inputs ?? {},
        content: strat.content ?? {},
        isMockOutput: strat.isMockOutput !== false,
      });
      inserted.strategies++;
    } catch (err) {
      errors.push(
        `Strategy ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 11. Research Documents
  const existingResIds = await getExistingIdSet(
    ResearchDocumentModel,
    ownerId,
    extractIds(researches)
  );
  for (const res of researches) {
    const extId = String(res.id ?? "").trim();
    if (!extId) continue;
    if (existingResIds.has(extId)) {
      skippedDuplicates.researches++;
      continue;
    }
    const projId = typeof res.projectId === "string" ? res.projectId : null;
    try {
      await ResearchDocumentModel.create({
        externalId: extId,
        workspaceId: String(res.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: projId,
        projectRef: projId ? projectRefMap.get(projId) ?? null : null,
        title: res.title,
        inputs: res.inputs ?? {},
        content: res.content ?? {},
        isMockOutput: res.isMockOutput !== false,
      });
      inserted.researches++;
    } catch (err) {
      errors.push(
        `Research ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  // 12. Analytics Datasets
  const existingAnaIds = await getExistingIdSet(
    AnalyticsDatasetModel,
    ownerId,
    extractIds(analyticsDatasets)
  );
  for (const ana of analyticsDatasets) {
    const extId = String(ana.id ?? "").trim();
    if (!extId) continue;
    if (existingAnaIds.has(extId)) {
      skippedDuplicates.analyticsDatasets++;
      continue;
    }
    try {
      await AnalyticsDatasetModel.create({
        externalId: extId,
        workspaceId: String(ana.workspaceId ?? "core-platform"),
        ownerId,
        ownershipStatus,
        projectId: String(ana.projectId ?? "all"),
        range: ana.range ?? "30d",
        isDemoData: ana.isDemoData !== false,
        sourceLabel:
          ana.sourceLabel ?? "DEMO DATA (Simulated Sample Dataset)",
        summary: ana.summary ?? {},
        trends: Array.isArray(ana.trends) ? ana.trends : [],
        retentionCohorts: Array.isArray(ana.retentionCohorts)
          ? ana.retentionCohorts
          : [],
        featureAdoption: Array.isArray(ana.featureAdoption)
          ? ana.featureAdoption
          : [],
        conversionFunnel: Array.isArray(ana.conversionFunnel)
          ? ana.conversionFunnel
          : [],
      });
      inserted.analyticsDatasets++;
    } catch (err) {
      errors.push(
        `Analytics ${extId}: ${err instanceof Error ? err.message : "Failed"}`
      );
    }
  }

  return {
    dryRun: false,
    ownerExternalId,
    ownershipStatus,
    targetDatabase: mongoose.connection.name || "stratiify",
    incomingCounts: {
      projects: projects.length,
      tasks: tasks.length,
      milestones: milestones.length,
      features: features.length,
      roadmapItems: roadmapItems.length,
      releases: releases.length,
      competitors: competitors.length,
      activities: activities.length,
      conversations: conversations.length,
      prds: prds.length,
      strategies: strategies.length,
      researches: researches.length,
      analyticsDatasets: analyticsDatasets.length,
    },
    inserted,
    skippedDuplicates,
    duplicateIds: [],
    missingRelationships: [],
    ownershipMismatches: [],
    warnings,
    errors,
    durationMs: Date.now() - started,
  };
}
