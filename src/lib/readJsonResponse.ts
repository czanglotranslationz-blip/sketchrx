/**
 * Safely parse a fetch Response body as JSON.
 * Avoids opaque "Unexpected end of JSON input" when the body is empty or truncated.
 */
export async function readJsonResponse<T extends Record<string, unknown>>(
  res: Response,
): Promise<T> {
  const text = await res.text();

  if (!text.trim()) {
    throw new Error(
      res.ok
        ? "Server returned an empty response. Try again — generation may have timed out."
        : `Request failed (HTTP ${res.status}) with an empty response.`,
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    const preview = text.slice(0, 120).replace(/\s+/g, " ");
    throw new Error(
      `Invalid response from server (HTTP ${res.status}). ${preview ? `Started with: ${preview}…` : ""}`,
    );
  }
}
