import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { baseSchemaOptions, ownershipStatusField } from "./helpers.js";

const userSchema = new Schema(
  {
    externalId: { type: String, required: true, trim: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      index: true,
    },
    initials: { type: String, required: true, trim: true, maxlength: 4 },
    role: { type: String, required: true, trim: true, default: "Pre-Auth System" },
    workspaceIds: { type: [String], default: ["core-platform"] },
    defaultWorkspaceId: { type: String, required: true, default: "core-platform" },
    ownershipStatus: ownershipStatusField,
    isVerified: { type: Boolean, required: true, default: false },
  },
  baseSchemaOptions
);

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const UserModel = mongoose.model("User", userSchema);
