import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const copilotMessageSchema = new Schema(
  {
    id: { type: String, required: true },
    role: { type: String, required: true, enum: ["user", "assistant"] },
    content: { type: String, required: true },
    timestamp: { type: String, required: true },
    isMockOutput: { type: Boolean, default: false },
    projectContextName: { type: String },
  },
  { _id: false }
);

const conversationSchema = new Schema(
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
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 200 },
    messages: { type: [copilotMessageSchema], default: [] },
  },
  baseSchemaOptions
);

conversationSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
conversationSchema.index({ ownerId: 1, workspaceId: 1, updatedAt: -1 });

export type ConversationDoc = InferSchemaType<typeof conversationSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ConversationModel = mongoose.model("Conversation", conversationSchema);
