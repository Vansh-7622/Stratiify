import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const activitySchema = new Schema(
  {
    externalId: { type: String, required: true, trim: true },
    workspaceId: { type: String, required: true, trim: true, index: true },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    ownershipStatus: ownershipStatusField,
    projectId: { type: String, default: null, trim: true, index: true },
    projectName: { type: String, default: null, trim: true },
    type: {
      type: String,
      required: true,
      enum: [
        "project_created",
        "project_updated",
        "task_created",
        "task_completed",
        "milestone_completed",
        "feature_updated",
        "roadmap_updated",
        "release_updated",
        "competitor_updated",
      ],
    },
    title: { type: String, required: true, trim: true },
    detail: { type: String, required: true, trim: true },
    actor: { type: String, required: true, trim: true },
    timestamp: { type: String, required: true },
  },
  baseSchemaOptions
);

activitySchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
activitySchema.index({ ownerId: 1, workspaceId: 1, timestamp: -1 });

export type ActivityDoc = InferSchemaType<typeof activitySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ActivityModel = mongoose.model("Activity", activitySchema);
