/** Shared transport for feature-owned API clients; contains no business types. */
export async function featureRequest<T>(
  path: string,
  init?: RequestInit,
  timeout = 12000,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? "/api"}${path}`,
      {
        ...init,
        credentials: init?.credentials ?? "include",
        cache: "no-store",
        signal: init?.signal ?? AbortSignal.timeout(timeout),
        headers: { "Content-Type": "application/json", ...init?.headers },
      },
    );
  } catch {
    throw new Error(
      "Connection interrupted. Retry without changing the submitted details.",
    );
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const error = new Error(
      typeof payload?.detail === "string"
        ? payload.detail
        : "The request could not be completed.",
    );
    throw Object.assign(error, { status: response.status });
  }
  return response.json() as Promise<T>;
}
