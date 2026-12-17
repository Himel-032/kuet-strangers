function extractHostnameFromHostHeader(rawHost: string | null): string | null {
  if (!rawHost) {
    return null;
  }

  const firstHost = rawHost.split(",")[0]?.trim();
  if (!firstHost) {
    return null;
  }

  try {
    return new URL(`http://${firstHost}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Verifies same-origin requests whenever an `Origin` header is present.
 * Compares hostnames so localhost, Vercel preview URLs, and custom domains all work seamlessly.
 * Never reads, stores, or logs client IP headers.
 */
export function isSameOriginRequest(req: Request): boolean {
  const originHeader = req.headers.get("origin");
  if (!originHeader) {
    return true;
  }

  let originHostname: string;
  try {
    originHostname = new URL(originHeader).hostname.toLowerCase();
  } catch {
    return false;
  }

  const allowedHostnames = new Set<string>();

  const forwardedHostname = extractHostnameFromHostHeader(
    req.headers.get("x-forwarded-host")
  );
  if (forwardedHostname) {
    allowedHostnames.add(forwardedHostname);
  }

  const hostHostname = extractHostnameFromHostHeader(req.headers.get("host"));
  if (hostHostname) {
    allowedHostnames.add(hostHostname);
  }

  try {
    const requestUrlHostname = new URL(req.url).hostname.toLowerCase();
    if (requestUrlHostname) {
      allowedHostnames.add(requestUrlHostname);
    }
  } catch {
    // Ignore malformed req.url fallback
  }

  return allowedHostnames.has(originHostname);
}
