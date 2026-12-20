import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import {
  errorHandler,
  HttpError,
  notFoundHandler,
} from "./middleware/errorHandler.js";
import { attachWorkspaceActor } from "./middleware/workspaceContext.js";
import { activitiesRouter } from "./routes/activities.js";
import { analyticsRouter } from "./routes/analytics.js";
import { competitorsRouter } from "./routes/competitors.js";
import { conversationsRouter } from "./routes/conversations.js";
import { documentsRouter } from "./routes/documents.js";
import { featuresRouter } from "./routes/features.js";
import { healthRouter } from "./routes/health.js";
import { milestonesRouter } from "./routes/milestones.js";
import { migrationRouter } from "./routes/migration.js";
import { projectsRouter } from "./routes/projects.js";
import { releasesRouter } from "./routes/releases.js";
import { researchRouter } from "./routes/research.js";
import { roadmapRouter } from "./routes/roadmap.js";
import { tasksRouter } from "./routes/tasks.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(
          new HttpError(403, `Origin "${origin}" is not allowed by CORS policy.`)
        );
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "x-workspace-id", "x-user-id", "x-actor-id"],
    })
  );

  app.use(express.json({ limit: "4mb" }));

  // Public health check
  app.use("/api", healthRouter);

  // Workspace-scoped & owner-isolated API routes
  app.use("/api/projects", attachWorkspaceActor, projectsRouter);
  app.use("/api/tasks", attachWorkspaceActor, tasksRouter);
  app.use("/api/milestones", attachWorkspaceActor, milestonesRouter);
  app.use("/api/features", attachWorkspaceActor, featuresRouter);
  app.use("/api/roadmap-items", attachWorkspaceActor, roadmapRouter);
  app.use("/api/releases", attachWorkspaceActor, releasesRouter);
  app.use("/api/competitors", attachWorkspaceActor, competitorsRouter);
  app.use("/api/activities", attachWorkspaceActor, activitiesRouter);
  app.use("/api/documents", attachWorkspaceActor, documentsRouter);
  app.use("/api/research", attachWorkspaceActor, researchRouter);
  app.use("/api/conversations", attachWorkspaceActor, conversationsRouter);
  app.use("/api/analytics", attachWorkspaceActor, analyticsRouter);
  app.use("/api/migration", attachWorkspaceActor, migrationRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
