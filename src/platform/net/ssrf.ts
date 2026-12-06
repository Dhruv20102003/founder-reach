import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { ValidationError } from "@/platform/errors";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
]);

function ipv4ToInt(ip: string): number {
  return ip
    .split(".")
    .map((octet) => Number(octet))
    .reduce((acc, octet) => ((acc << 8) | octet) >>> 0, 0);
}

function inCidr4(ipInt: number, base: string, maskBits: number): boolean {
  const baseInt = ipv4ToInt(base);
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  const version = isIP(clean);
  if (version === 4) {
    const num = ipv4ToInt(clean);
    return (
      inCidr4(num, "0.0.0.0", 8) ||
      inCidr4(num, "10.0.0.0", 8) ||
      inCidr4(num, "100.64.0.0", 10) ||
      inCidr4(num, "127.0.0.0", 8) ||
      inCidr4(num, "169.254.0.0", 16) ||
      inCidr4(num, "172.16.0.0", 12) ||
      inCidr4(num, "192.0.0.0", 24) ||
      inCidr4(num, "192.168.0.0", 16) ||
      inCidr4(num, "198.18.0.0", 15) ||
      inCidr4(num, "224.0.0.0", 4) ||
      inCidr4(num, "240.0.0.0", 4)
    );
  }

  if (version === 6) {
    if (clean === "::" || clean === "::1") return true;
    if (clean.startsWith("::ffff:")) {
      return isPrivateOrReservedIp(clean.slice("::ffff:".length));
    }
    // Unique local (fc00::/7) and link-local (fe80::/10)
    if (
      clean.startsWith("fc") ||
      clean.startsWith("fd") ||
      clean.startsWith("fe8") ||
      clean.startsWith("fe9") ||
      clean.startsWith("fea") ||
      clean.startsWith("feb")
    ) {
      return true;
    }
    return false;
  }

  return true;
}

export async function assertSafePublicHttpUrl(
  rawUrl: string,
  lookupFn: (host: string) => Promise<Array<{ address: string }>> = (host) =>
    lookup(host, { all: true })
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ValidationError("Invalid URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ValidationError("Only http and https URLs are allowed");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new ValidationError("Requests to private or local hostnames are blocked");
  }

  if (isIP(host) !== 0) {
    if (isPrivateOrReservedIp(host)) {
      throw new ValidationError("Requests to private IP addresses are blocked");
    }
    return parsed;
  }

  const resolved = await lookupFn(host);
  if (resolved.length === 0) {
    throw new ValidationError("Hostname could not be resolved");
  }

  for (const record of resolved) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new ValidationError(
        "Requests resolving to private network addresses are blocked"
      );
    }
  }

  return parsed;
}
