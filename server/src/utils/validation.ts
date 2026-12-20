import type { Request } from "express";
import { HttpError } from "../middleware/errorHandler.js";

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(query: Request["query"]): PaginationParams {
  const rawPage = Number.parseInt(String(query.page ?? "1"), 10);
  const rawLimit = Number.parseInt(String(query.limit ?? "25"), 10);

  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
  const limit =
    Number.isNaN(rawLimit) || rawLimit < 1 ? 25 : Math.min(100, rawLimit);

  return { page, limit, skip: (page - 1) * limit };
}

export function requireString(
  value: unknown,
  field: string,
  minLength = 1,
  maxLength = 5000
): string {
  if (typeof value !== "string") {
    throw new HttpError(400, `${field} must be a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    throw new HttpError(
      400,
      `${field} must be at least ${minLength} character(s).`
    );
  }
  if (trimmed.length > maxLength) {
    throw new HttpError(
      400,
      `${field} must not exceed ${maxLength} characters.`
    );
  }
  return trimmed;
}

export function optionalString(
  value: unknown,
  fallback = "",
  maxLength = 20000
): string {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") {
    throw new HttpError(400, "Expected string field.");
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `Field exceeds ${maxLength} character limit.`);
  }
  return trimmed;
}

export function requireEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string
): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new HttpError(
      400,
      `${field} must be one of: ${allowed.join(", ")}.`
    );
  }
  return value as T;
}

export function requireNumberInRange(
  value: unknown,
  field: string,
  min: number,
  max: number
): number {
  const num = Number(value);
  if (Number.isNaN(num) || num < min || num > max) {
    throw new HttpError(
      400,
      `${field} must be a number between ${min} and ${max}.`
    );
  }
  return num;
}

export function optionalStringArray(value: unknown, field: string): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
    throw new HttpError(400, `${field} must be an array of strings.`);
  }
  return Array.from(new Set(value.map((v) => v.trim()).filter(Boolean)));
}
