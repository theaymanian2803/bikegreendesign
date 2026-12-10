import { compactVerify, importJWK } from "jose";

export type GrantMode = "forever" | "managed";

export type GrantPayload = {
  key: string;
  product: string;
  domain: string;
  mode: GrantMode;
  iat: number;
  exp?: number;
};

export const LICENSE_FALLBACK = {
  serverUrl: "https://petpaw-license.sberechou.workers.dev",
  publicKey: '{"crv":"Ed25519","kty":"OKP","x":"q2tMoDat1ek3FhSY-mBJp9FTwRQbwNSS-n8fC32REiI"}',
  product: "pathway-cycle-supply-three123",
} as const;

export function isLicenseConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env["LICENSE_SERVER_URL"]?.trim() && env["LICENSE_PUBLIC_KEY"]?.trim());
}

/** Lowercases, strips scheme/path/port/trailing dot so bindings compare exactly. */
export function normalizeHost(input: string): string {
  let value = String(input ?? "")
    .trim()
    .toLowerCase();
  try {
    if (value.includes("://")) value = new URL(value).host;
  } catch {
    // treat as a bare host
  }
  return value.split("/")[0].replace(/:\d+$/, "").replace(/\.$/, "");
}

/** Verifies the signature/domain and allows expired grants a bounded grace period. */
export async function verifyGrant(
  token: string,
  host: string,
  publicJwk: string,
  graceDays = 14,
  now = Date.now(),
): Promise<
  | { ok: true; payload: GrantPayload; graceDaysLeft?: number }
  | { ok: false; reason: "domain" | "expired" | "bad_signature" }
> {
  try {
    const key = await importJWK(JSON.parse(publicJwk), "EdDSA");
    const { payload: encodedPayload } = await compactVerify(token, key, { algorithms: ["EdDSA"] });
    const grant = JSON.parse(new TextDecoder().decode(encodedPayload)) as GrantPayload;
    if (typeof grant.domain !== "string" || normalizeHost(grant.domain) !== normalizeHost(host)) {
      return { ok: false, reason: "domain" };
    }
    if (grant.exp !== undefined) {
      if (!Number.isFinite(grant.exp)) return { ok: false, reason: "bad_signature" };
      const remaining = grant.exp * 1000 + Math.max(0, graceDays) * 24 * 60 * 60 * 1000 - now;
      if (remaining <= 0) return { ok: false, reason: "expired" };
      if (grant.exp * 1000 <= now) {
        return {
          ok: true,
          payload: grant,
          graceDaysLeft: Math.ceil(remaining / (24 * 60 * 60 * 1000)),
        };
      }
    }
    return { ok: true, payload: grant };
  } catch {
    return { ok: false, reason: "bad_signature" };
  }
}
