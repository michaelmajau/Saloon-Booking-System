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

// Share concurrent reads only. Never persist responses or reuse them after completion.
const reads = new Map<string, Promise<unknown>>();
let generation = 0;
let identity: string | undefined;
export function resetRequests() {
  generation++;
  reads.clear();
}
supabase.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT" || (event !== "INITIAL_SESSION" && identity !== session?.user.id)) resetRequests();
  identity = session?.user.id;
});

function observe<T>(request: Promise<T>, signal?: AbortSignal | null) {
  if (!signal) return request;
  return new Promise<T>((resolve, reject) => {
    const cancel = () => reject(signal.reason);
    signal.addEventListener("abort", cancel, { once: true });
    request.then(resolve, reject).finally(() => signal.removeEventListener("abort", cancel));
    if (signal.aborted) cancel();
  });
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const team = /^\/(admin|staff)\//.test(path);
  const businessId = sessionStorage.getItem("businessId");
  const slug = sessionStorage.getItem("bookingSlug");
  const version = generation;
  const { data: { session } } = await supabase.auth.getSession();
  options.signal?.throwIfAborted();
  if (version !== generation) throw new DOMException("Session changed", "AbortError");
  const read = !options.method || options.method === "GET";
  const share = read && !options.headers && !options.body;
  const key = JSON.stringify([session?.user.id, businessId, slug, path]);
  const existing = share && reads.get(key);
  if (existing) return observe(existing as Promise<T>, options.signal);
  const stale = () => version !== generation ||
    (team && businessId !== sessionStorage.getItem("businessId")) ||
    (!team && slug !== sessionStorage.getItem("bookingSlug"));
  const timeout = AbortSignal.timeout(35000);
  const request = async () => {
    const response = await fetch(apiBase + path, {
      ...options,
      cache: "no-store",
      signal: !share && options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: "Bearer " + session.access_token } : {}),
        ...(options.headers ?? {}),
        ...(team && businessId ? { "X-Business-Id": businessId } : {}),
        ...(!team && slug && !path.startsWith("/public/") ? { "X-Business-Slug": slug } : {}),
      },
    });
    const body = await response.json().catch(() => null);
    if (stale()) throw new DOMException("Workspace changed", "AbortError");
    if (!response.ok) {
      if (team && (response.status === 401 || response.status === 403))
        window.dispatchEvent(new Event("business-denied"));
      throw new ApiError(body?.error ?? body?.message ?? "Request failed", response.status);
    }
    if (!read) reads.clear();
    if (read && body === null) throw new ApiError("Invalid server response", 502);
    return body as T;
  };
  const pending = request().catch(error => {
    if (timeout.aborted) throw new ApiError("The server took too long to respond. Please try again.", 408);
    throw error;
  }).finally(() => {
    if (reads.get(key) === pending) reads.delete(key);
  });
  if (share) reads.set(key, pending);
  return observe(pending, options.signal);
}

export const kes = (amount: unknown) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(Number(amount ?? 0));
