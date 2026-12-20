import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const milestoneSchema = new Schema(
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
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    targetDate: { type: String, required: true, trim: true },
    status: {
      type: String,
      required: true,
      enum: ["upcoming", "in_progress", "completed"],
      default: "upcoming",
    },
    owner: { type: String, required: true, trim: true, default: "Unassigned" },
  },
  baseSchemaOptions
);

milestoneSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
milestoneSchema.index({ ownerId: 1, workspaceId: 1, projectId: 1 });

export type MilestoneDoc = InferSchemaType<typeof milestoneSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const MilestoneModel = mongoose.model("Milestone", milestoneSchema);
