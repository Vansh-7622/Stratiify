import axios, { type AxiosError, type AxiosRequestConfig } from "axios";

const DEFAULT_API_BASE_URL = "http://localhost:5001/api";

export const API_BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL
).replace(/\/+$/, "");

export class ApiClientError extends Error {
  readonly status: number | null;
  readonly code: string;
  readonly isNetworkError: boolean;

  constructor(
    message: string,
    options?: {
      status?: number | null;
      code?: string;
      isNetworkError?: boolean;
    }
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = options?.status ?? null;
    this.code = options?.code ?? "API_ERROR";
    this.isNetworkError = options?.isNetworkError ?? false;
  }
}

interface BackendErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
  };
}

export const apiHttp = axios.create({
  baseURL: API_BASE_URL,
  timeout: 25000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiHttp.interceptors.response.use(
  (response) => response,
  (err: unknown) => {
    if (axios.isAxiosError(err)) {
      const axiosErr = err as AxiosError<BackendErrorEnvelope>;
      if (!axiosErr.response) {
        return Promise.reject(
          new ApiClientError(
            `Unable to reach STRATIIFY API (${API_BASE_URL}). Verify the Express backend is running and MongoDB is connected.`,
            {
              status: null,
              code: axiosErr.code || "NETWORK_UNAVAILABLE",
              isNetworkError: true,
            }
          )
        );
      }

      const status = axiosErr.response.status;
      const backendError = axiosErr.response.data?.error;
      const message =
        backendError?.message ||
        `API request failed with status ${status}.`;

      return Promise.reject(
        new ApiClientError(message, {
          status,
          code: backendError?.code || `HTTP_${status}`,
          isNetworkError: false,
        })
      );
    }

    return Promise.reject(
      err instanceof Error
        ? new ApiClientError(err.message)
        : new ApiClientError("Unexpected API client error.")
    );
  }
);

export interface ApiRequestOptions {
  workspaceId?: string;
  params?: Record<string, string | number | boolean | undefined>;
  dedupeKey?: string;
}

const inFlightMutations = new Map<string, Promise<unknown>>();

function buildConfig(options?: ApiRequestOptions): AxiosRequestConfig {
  const headers: Record<string, string> = {};
  if (options?.workspaceId?.trim()) {
    headers["x-workspace-id"] = options.workspaceId.trim();
  }
  return {
    headers,
    params: options?.params,
  };
}

export function assertValidId(id: string, label = "ID"): string {
  const trimmed = typeof id === "string" ? id.trim() : "";
  if (!trimmed) {
    throw new ApiClientError(`${label} is required.`, {
      status: 400,
      code: "CLIENT_VALIDATION_ERROR",
    });
  }
  return trimmed;
}

export function assertMinText(
  value: string,
  label: string,
  minLength = 1
): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (trimmed.length < minLength) {
    throw new ApiClientError(
      `${label} must be at least ${minLength} character(s).`,
      {
        status: 400,
        code: "CLIENT_VALIDATION_ERROR",
      }
    );
  }
  return trimmed;
}

export async function apiGet<T>(
  url: string,
  options?: ApiRequestOptions
): Promise<T> {
  const res = await apiHttp.get<T>(url, buildConfig(options));
  return res.data;
}

export async function apiPost<T>(
  url: string,
  body?: unknown,
  options?: ApiRequestOptions
): Promise<T> {
  const execute = async () => {
    const res = await apiHttp.post<T>(url, body, buildConfig(options));
    return res.data;
  };

  if (!options?.dedupeKey) {
    return execute();
  }

  const existing = inFlightMutations.get(options.dedupeKey);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = execute().finally(() => {
    inFlightMutations.delete(options.dedupeKey!);
  });
  inFlightMutations.set(options.dedupeKey, promise);
  return promise;
}

export async function apiPut<T>(
  url: string,
  body?: unknown,
  options?: ApiRequestOptions
): Promise<T> {
  const res = await apiHttp.put<T>(url, body, buildConfig(options));
  return res.data;
}

export async function apiPatch<T>(
  url: string,
  body?: unknown,
  options?: ApiRequestOptions
): Promise<T> {
  const res = await apiHttp.patch<T>(url, body, buildConfig(options));
  return res.data;
}

export async function apiDelete<T>(
  url: string,
  options?: ApiRequestOptions
): Promise<T> {
  const res = await apiHttp.delete<T>(url, buildConfig(options));
  return res.data;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function fetchAllPaginated<T>(
  url: string,
  options?: ApiRequestOptions
): Promise<T[]> {
  const firstPage = await apiGet<PaginatedResponse<T>>(url, {
    ...options,
    params: {
      ...options?.params,
      page: 1,
      limit: 100,
    },
  });

  const collected = [...(firstPage.items ?? [])];
  const totalPages = firstPage.pagination?.totalPages ?? 1;

  for (let page = 2; page <= totalPages; page++) {
    const nextPage = await apiGet<PaginatedResponse<T>>(url, {
      ...options,
      params: {
        ...options?.params,
        page,
        limit: 100,
      },
    });
    collected.push(...(nextPage.items ?? []));
  }

  return collected;
}
