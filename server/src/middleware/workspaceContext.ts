import type { NextFunction, Request, Response } from "express";
import type mongoose from "mongoose";
import type { OwnershipStatus } from "../models/helpers.js";
import { UserModel } from "../models/User.js";
import { ensureDatabaseConnected } from "../services/database.js";
import { HttpError } from "./errorHandler.js";

export interface ActorContext {
  userId: mongoose.Types.ObjectId;
  externalUserId: string;
  ownershipStatus: OwnershipStatus;
  workspaceId: string;
}

declare global {
  namespace Express {
    interface Request {
      actor?: ActorContext;
    }
  }
}

export const PREAUTH_OWNER_EXTERNAL_ID = "preauth-workspace-owner";

export async function ensureDefaultWorkspaceOwner() {
  const existing = await UserModel.findOne({
    externalId: PREAUTH_OWNER_EXTERNAL_ID,
  });
  if (existing) return existing;

  return UserModel.create({
    externalId: PREAUTH_OWNER_EXTERNAL_ID,
    name: "Unclaimed Pre-Auth Workspace",
    email: "preauth@stratiify.local",
    initials: "PA",
    role: "Pre-Auth System",
    workspaceIds: ["core-platform", "enterprise-mobile", "growth-onboarding"],
    defaultWorkspaceId: "core-platform",
    ownershipStatus: "unverified_preauth",
    isVerified: false,
  });
}

/**
 * Preparatory ownership & workspace scoping middleware.
 * Routes all unauthenticated pre-auth traffic through `preauth-workspace-owner`
 * with `ownershipStatus: "unverified_preauth"` until Phase 6 auth is implemented.
 */
export async function attachWorkspaceActor(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const dbStatus = await ensureDatabaseConnected();
    if (!dbStatus.connected) {
      throw new HttpError(
        503,
        dbStatus.error ||
          "MongoDB Atlas is not connected. Verify your public IP is whitelisted in Atlas Network Access."
      );
    }

    const requestedActorId = req.header("x-actor-id")?.trim();
    const workspaceId =
      req.header("x-workspace-id")?.trim() ||
      (typeof req.query.workspaceId === "string"
        ? req.query.workspaceId.trim()
        : "") ||
      "core-platform";

    const user = requestedActorId
      ? await UserModel.findOne({ externalId: requestedActorId })
      : await ensureDefaultWorkspaceOwner();

    if (!user) {
      throw new HttpError(403, "Unauthorized workspace actor.");
    }

    req.actor = {
      userId: user._id,
      externalUserId: user.externalId,
      ownershipStatus:
        user.ownershipStatus === "verified" ? "verified" : "unverified_preauth",
      workspaceId,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function getActor(req: Request): ActorContext {
  if (!req.actor) {
    throw new HttpError(401, "Missing workspace actor context.");
  }
  return req.actor;
}
