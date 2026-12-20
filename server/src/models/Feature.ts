import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const riceSchema = new Schema(
  {
    reach: { type: Number, required: true, min: 1 },
    impact: { type: Number, required: true, min: 0.25, max: 3 },
    confidence: { type: Number, required: true, min: 0.1, max: 1 },
    effort: { type: Number, required: true, min: 0.25 },
  },
  { _id: false }
);

const iceSchema = new Schema(
  {
    impact: { type: Number, required: true, min: 1, max: 10 },
    confidence: { type: Number, required: true, min: 1, max: 10 },
    ease: { type: Number, required: true, min: 1, max: 10 },
  },
  { _id: false }
);

const featureSchema = new Schema(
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
    releaseId: { type: String, default: null, trim: true, index: true },
    releaseRef: {
      type: Schema.Types.ObjectId,
      ref: "Release",
      default: null,
    },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    description: { type: String, default: "", trim: true },
    status: {
      type: String,
      required: true,
      enum: ["proposed", "planned", "in_progress", "in_review", "shipped"],
      default: "proposed",
    },
    priority: {
      type: String,
      required: true,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },
    rice: { type: riceSchema, required: true },
    ice: { type: iceSchema, required: true },
  },
  baseSchemaOptions
);

featureSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
featureSchema.index({ ownerId: 1, workspaceId: 1, projectId: 1 });
featureSchema.index({ ownerId: 1, workspaceId: 1, releaseId: 1 });

export type FeatureDoc = InferSchemaType<typeof featureSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const FeatureModel = mongoose.model("Feature", featureSchema);
