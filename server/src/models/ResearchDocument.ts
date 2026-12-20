import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const researchDocumentSchema = new Schema(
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
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 240 },
    inputs: { type: Schema.Types.Mixed, default: {} },
    content: { type: Schema.Types.Mixed, required: true },
    isMockOutput: { type: Boolean, default: true },
  },
  baseSchemaOptions
);

researchDocumentSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
researchDocumentSchema.index({ ownerId: 1, workspaceId: 1, updatedAt: -1 });

export type ResearchDocumentDoc = InferSchemaType<typeof researchDocumentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ResearchDocumentModel = mongoose.model(
  "ResearchDocument",
  researchDocumentSchema
);
