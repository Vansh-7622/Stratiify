import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const documentSchema = new Schema(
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
    projectRef: {
      type: Schema.Types.ObjectId,
      ref: "Project",
      default: null,
    },
    kind: {
      type: String,
      required: true,
      enum: ["prd", "strategy", "project_doc"],
      index: true,
    },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 240 },
    inputs: { type: Schema.Types.Mixed, default: {} },
    content: { type: Schema.Types.Mixed, required: true },
    isMockOutput: { type: Boolean, default: true },
  },
  baseSchemaOptions
);

documentSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
documentSchema.index({ ownerId: 1, workspaceId: 1, kind: 1, updatedAt: -1 });

export type DocumentDoc = InferSchemaType<typeof documentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const DocumentModel = mongoose.model("Document", documentSchema);
