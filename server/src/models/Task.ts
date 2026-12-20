import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const taskSchema = new Schema(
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
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 240 },
    description: { type: String, default: "", trim: true },
    status: {
      type: String,
      required: true,
      enum: ["todo", "in_progress", "done"],
      default: "todo",
    },
    priority: {
      type: String,
      required: true,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },
    dueDate: { type: String, required: true, trim: true },
    assignee: { type: String, required: true, trim: true, default: "Unassigned" },
  },
  baseSchemaOptions
);

taskSchema.index({ ownerId: 1, externalId: 1 }, { unique: true });
taskSchema.index({ ownerId: 1, workspaceId: 1, projectId: 1, status: 1 });

export type TaskDoc = InferSchemaType<typeof taskSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const TaskModel = mongoose.model("Task", taskSchema);
