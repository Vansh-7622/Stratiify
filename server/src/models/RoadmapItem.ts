import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const roadmapItemSchema = new Schema(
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
    projectId: { type: String, required: true, trim: true, index: true },
    projectRef: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    featureId: { type: String, default: null, trim: true, index: true },
    featureRef: {
      type: Schema.Types.ObjectId,
      ref: "Feature",
      default: null,
    },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    description: { type: String, default: "", trim: true },
    horizon: {
      type: String,
      required: true,
      enum: ["now", "next", "later"],
      default: "now",
    },
    status: {
      type: String,
      required: true,
      enum: ["planned", "in_progress", "at_risk", "completed"],
      default: "planned",
    },
    priority: {
      type: String,
      required: true,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },
    startDate: { type: String, required: true, trim: true },
    targetDate: { type: String, required: true, trim: true },
    dependsOnIds: { type: [String], default: [] },
    order: { type: Number, required: true, default: 0, min: 0 },
  },
  baseSchemaOptions
);

roadmapItemSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
roadmapItemSchema.index({ ownerId: 1, workspaceId: 1, horizon: 1, order: 1 });
roadmapItemSchema.index({ ownerId: 1, workspaceId: 1, projectId: 1 });

export type RoadmapItemDoc = InferSchemaType<typeof roadmapItemSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const RoadmapItemModel = mongoose.model("RoadmapItem", roadmapItemSchema);
