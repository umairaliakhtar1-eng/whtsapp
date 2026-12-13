const TOKEN_KEY = "wa_token";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly issues?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}
export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

interface RequestOptions {
  method?: string;
  body?: unknown;
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const token = getToken();
  const hasPayload = opts.body !== undefined;
  const headers: Record<string, string> = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  if (hasPayload) headers["Content-Type"] = "application/json";

  const res = await fetch(`/api${path}`, {
    method: opts.method ?? "GET",
    headers,
    body: hasPayload ? JSON.stringify(opts.body) : undefined,
  });

  if (res.status === 204) return undefined as T;

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const payload = data as { error?: string; issues?: unknown } | null;
    throw new ApiError(payload?.error ?? res.statusText, res.status, payload?.issues);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

interface ZodIssueLike {
  path?: (string | number)[];
  message?: string;
}

/** Turns an API/Zod error into a readable message with field-level details. */
export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    const issues = Array.isArray(err.issues) ? (err.issues as ZodIssueLike[]) : [];
    const details = issues
      .map((issue) => {
        const field = issue.path?.filter((p): p is string => typeof p === "string").join(".");
        return field ? `${field}: ${issue.message}` : issue.message;
      })
      .filter(Boolean)
      .join("; ");
    return details ? `${err.message} — ${details}` : err.message;
  }
  return err instanceof Error ? err.message : fallback;
}
