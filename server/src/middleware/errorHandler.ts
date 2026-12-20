import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { env } from "../config/env.js";

export class HttpError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      statusCode: 404,
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  let statusCode = 500;
  let message = "Internal server error.";

  if (err instanceof HttpError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join("; ");
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid identifier format for "${err.path}".`;
  } else if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  ) {
    statusCode = 409;
    message = "A record with that identifier already exists.";
  } else if (err instanceof Error) {
    const maybeStatus = (err as Error & { status?: unknown }).status;
    statusCode = typeof maybeStatus === "number" ? maybeStatus : 500;
    message = err.message;
  }

  if (statusCode >= 500) {
    console.error(`[server] Error (${statusCode}): ${message}`);
  }

  res.status(statusCode).json({
    error: {
      statusCode,
      message:
        env.nodeEnv === "production" && statusCode >= 500
          ? "Internal server error."
          : message,
    },
  });
}
