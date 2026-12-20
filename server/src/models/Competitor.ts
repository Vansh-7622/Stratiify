import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const swotSchema = new Schema(
  {
    strengths: { type: String, default: "" },
    weaknesses: { type: String, default: "" },
    opportunities: { type: String, default: "" },
    threats: { type: String, default: "" },
  },
  { _id: false }
);

const competitorSchema = new Schema(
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
    projectIds: { type: [String], default: [], index: true },
    projectRefs: {
      type: [{ type: Schema.Types.ObjectId, ref: "Project" }],
      default: [],
    },
    companyName: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
    website: { type: String, default: "", trim: true },
    productDescription: { type: String, required: true, trim: true },
    pricingNotes: { type: String, default: "", trim: true },
    targetAudience: { type: String, default: "", trim: true },
    strengths: { type: String, default: "", trim: true },
    weaknesses: { type: String, default: "", trim: true },
    featureMatrix: {
      type: Map,
      of: {
        type: String,
        enum: ["full", "partial", "none", "unknown"],
      },
      default: {},
    },
    swot: { type: swotSchema, default: () => ({}) },
    sourceType: {
      type: String,
      required: true,
      enum: ["manual_entry", "sample_template", "verified_research"],
      default: "manual_entry",
    },
    researchNotes: { type: String, default: "", trim: true },
  },
  baseSchemaOptions
);

competitorSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
competitorSchema.index({ ownerId: 1, workspaceId: 1, sourceType: 1 });

export type CompetitorDoc = InferSchemaType<typeof competitorSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CompetitorModel = mongoose.model("Competitor", competitorSchema);
