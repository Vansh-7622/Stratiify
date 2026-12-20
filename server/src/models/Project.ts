import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const projectOwnerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    initials: { type: String, required: true, trim: true, maxlength: 4 },
    role: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const projectSchema = new Schema(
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
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    description: { type: String, required: true, trim: true, minlength: 5, maxlength: 2000 },
    overview: { type: String, default: "", trim: true },
    documentation: { type: String, default: "" },
    status: {
      type: String,
      required: true,
      enum: ["planning", "in_progress", "in_review", "completed", "on_hold"],
      default: "planning",
    },
    priority: {
      type: String,
      required: true,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },
    progress: { type: Number, required: true, min: 0, max: 100, default: 0 },
    owner: { type: projectOwnerSchema, required: true },
    targetDate: { type: String, required: true, trim: true },
  },
  baseSchemaOptions
);

projectSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
projectSchema.index({ ownerId: 1, workspaceId: 1, updatedAt: -1 });
projectSchema.index({ ownerId: 1, workspaceId: 1, status: 1 });

export type ProjectDoc = InferSchemaType<typeof projectSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ProjectModel = mongoose.model("Project", projectSchema);
