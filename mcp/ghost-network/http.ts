// mcp/ghost-network/http.ts
export const NPPES_BASE_URL = "https://npiregistry.cms.hhs.gov/api/";

/**
 * Fetch with an 8-second AbortSignal.timeout.
 * Returns the parsed JSON body on success.
 * Throws { kind: "timeout" } on TimeoutError, { kind: "fetch", cause } on all other failures.
 */
export async function fetchWithTimeout(url: string): Promise<unknown> {
  const signal = AbortSignal.timeout(8_000);
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) throw { kind: "fetch", cause: res.status };
    return await res.json();
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw { kind: "timeout" };
    }
    // Re-throw our own structured errors as-is
    if (typeof err === "object" && err !== null && "kind" in err) {
      throw err;
    }
    throw { kind: "fetch", cause: err };
  }
}
