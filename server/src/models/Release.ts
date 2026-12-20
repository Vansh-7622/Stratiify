import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const releaseSchema = new Schema(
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
    version: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
    description: { type: String, default: "", trim: true },
    status: {
      type: String,
      required: true,
      enum: ["planned", "in_progress", "ready", "released"],
      default: "planned",
    },
    plannedDate: { type: String, required: true, trim: true },
    projectIds: { type: [String], default: [], index: true },
    projectRefs: {
      type: [{ type: Schema.Types.ObjectId, ref: "Project" }],
      default: [],
    },
    milestoneIds: { type: [String], default: [] },
    releaseNotes: { type: String, default: "" },
  },
  baseSchemaOptions
);

releaseSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
releaseSchema.index({ ownerId: 1, workspaceId: 1, plannedDate: 1 });

export type ReleaseDoc = InferSchemaType<typeof releaseSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ReleaseModel = mongoose.model("Release", releaseSchema);
