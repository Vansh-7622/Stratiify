import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const analyticsDatasetSchema = new Schema(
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
    projectId: { type: String, required: true, default: "all", trim: true },
    range: {
      type: String,
      required: true,
      enum: ["7d", "30d", "90d"],
      default: "30d",
    },
    isDemoData: { type: Boolean, required: true, default: true },
    sourceLabel: { type: String, required: true, trim: true },
    summary: { type: Schema.Types.Mixed, required: true },
    trends: { type: [Schema.Types.Mixed], default: [] },
    retentionCohorts: { type: [Schema.Types.Mixed], default: [] },
    featureAdoption: { type: [Schema.Types.Mixed], default: [] },
    conversionFunnel: { type: [Schema.Types.Mixed], default: [] },
  },
  baseSchemaOptions
);

analyticsDatasetSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
analyticsDatasetSchema.index({ ownerId: 1, workspaceId: 1, range: 1, projectId: 1 });

export type AnalyticsDatasetDoc = InferSchemaType<typeof analyticsDatasetSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AnalyticsDatasetModel = mongoose.model(
  "AnalyticsDataset",
  analyticsDatasetSchema
);
