import { supabase } from "./supabase";

// Backend URL from environment variables.
// Defaults to localhost:5000 during local development.
const serverUrl = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const apiBase = `${serverUrl}/api`;

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function api<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const team = /^\/(admin|staff)\//.test(path);
  const businessId = sessionStorage.getItem("businessId");
  const slug = sessionStorage.getItem("bookingSlug");
  const { data } = await supabase.auth.getSession();

  const url = `${apiBase}${path}`;

  const response = await fetch(url, {
    ...options,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(data.session
        ? {
            Authorization: `Bearer ${data.session.access_token}`,
          }
        : {}),
      ...(options.headers ?? {}),
      ...(team && businessId ? { "X-Business-Id": businessId } : {}),
      ...(!team && slug && !path.startsWith("/public/") ? { "X-Business-Slug": slug } : {}),
    },
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (team && (response.status === 401 || response.status === 403))
      window.dispatchEvent(new Event("business-denied"));
    throw new ApiError(body.error ?? body.message ?? "Request failed", response.status);
  }

  return body as T;
}

export const kes = (amount: unknown) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(Number(amount ?? 0));
