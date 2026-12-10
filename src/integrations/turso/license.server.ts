import { getRequestHost } from "@tanstack/react-start/server";

import {
  isLicenseConfigured,
  LICENSE_FALLBACK,
  normalizeHost,
  verifyGrant,
  type GrantMode,
} from "@/lib/license-token";
import { getTurso } from "./client";

export { LICENSE_FALLBACK, normalizeHost, verifyGrant } from "@/lib/license-token";
export type { GrantMode, GrantPayload } from "@/lib/license-token";

export type LicenseState = {
  licensed: boolean;
  domain: string;
  mode?: GrantMode | "disabled";

  reason?: "missing" | "domain" | "expired" | "bad_signature";
  message: string;
  graceDaysLeft?: number;
  demoMode: boolean;
};

const CACHE_TTL_MS = 15_000;
let grantCache: { value: string | null; at: number } | null = null;
let demoCache: { value: boolean; at: number } | null = null;

export function licenseConfig() {
  return {
    serverUrl: (process.env["LICENSE_SERVER_URL"] || LICENSE_FALLBACK.serverUrl).replace(/\/$/, ""),
    publicKey: process.env["LICENSE_PUBLIC_KEY"] || LICENSE_FALLBACK.publicKey,
    product: process.env["LICENSE_PRODUCT"] || LICENSE_FALLBACK.product,
  };
}

export async function readGrant(): Promise<string | null> {
  if (grantCache && Date.now() - grantCache.at < CACHE_TTL_MS) return grantCache.value;
  try {
    const result = await getTurso().execute({
      sql: "SELECT value FROM settings WHERE key = 'license_grant'",
      args: [],
    });
    const value = result.rows.length ? String(result.rows[0].value ?? "") || null : null;
    grantCache = { value, at: Date.now() };
    return value;
  } catch {
    return null;
  }
}

export async function writeGrant(token: string): Promise<void> {
  await getTurso().execute({
    sql: "INSERT INTO settings (key, value, updated_at) VALUES ('license_grant', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    args: [token, new Date().toISOString()],
  });
  grantCache = { value: token, at: Date.now() };
}

export async function clearGrant(): Promise<void> {
  await getTurso().execute({
    sql: "DELETE FROM settings WHERE key = 'license_grant'",
    args: [],
  });
  grantCache = { value: null, at: Date.now() };
}

export async function readDemoMode(): Promise<boolean> {
  if (demoCache && Date.now() - demoCache.at < CACHE_TTL_MS) return demoCache.value;
  try {
    const result = await getTurso().execute({
      sql: "SELECT value FROM settings WHERE key = 'demo_mode'",
      args: [],
    });
    const raw = result.rows.length ? String(result.rows[0].value ?? "") : "";
    const value = raw === "" ? true : raw === "1";
    demoCache = { value, at: Date.now() };
    return value;
  } catch {
    return true;
  }
}

export async function writeDemoMode(enabled: boolean): Promise<void> {
  await getTurso().execute({
    sql: "INSERT INTO settings (key, value, updated_at) VALUES ('demo_mode', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    args: [enabled ? "1" : "0", new Date().toISOString()],
  });
  demoCache = { value: enabled, at: Date.now() };
}

function messageFor(reason: LicenseState["reason"], graceDaysLeft?: number): string {
  if (graceDaysLeft !== undefined) {
    return (
      "License grace period: " +
      graceDaysLeft +
      " day" +
      (graceDaysLeft === 1 ? "" : "s") +
      " remain. Renew to keep editing and checkout available."
    );
  }
  switch (reason) {
    case "missing":
      return "Demo store: activate your license to unlock editing and checkout.";
    case "domain":
      return "This license belongs to another domain. Activate it for this domain to unlock editing and checkout.";
    case "expired":
      return "This license has expired. Renew it to unlock editing and checkout.";
    case "bad_signature":
      return "This license is not valid for this store. Activate a valid license to unlock editing and checkout.";
    default:
      return "";
  }
}

export async function currentLicense(): Promise<LicenseState> {
  const domain = normalizeHost(getRequestHost());
  if (process.env["LICENSE_DISABLED"] === "1" || !isLicenseConfigured(process.env)) {
    return { licensed: true, domain, mode: "disabled", message: "", demoMode: false };
  }

  const demoMode = await readDemoMode();
  const configuredGraceDays = Number(process.env["LICENSE_GRACE_DAYS"] ?? 14);
  const graceDays = Number.isFinite(configuredGraceDays)
    ? Math.min(365, Math.max(0, configuredGraceDays))
    : 14;
  const token = await readGrant();
  if (!token) {
    const reason = "missing" as const;
    return { licensed: false, domain, reason, message: messageFor(reason), demoMode };
  }

  const result = await verifyGrant(token, domain, licenseConfig().publicKey, graceDays);
  if (!result.ok) {
    return {
      licensed: false,
      domain,
      reason: result.reason,
      message: messageFor(result.reason),
      demoMode,
    };
  }

  const graceDaysLeft = result.graceDaysLeft;
  return {
    licensed: true,
    domain,
    mode: result.payload.mode,

    message: messageFor(undefined, graceDaysLeft),
    graceDaysLeft,
    demoMode,
  };
}

export async function assertCheckoutOpen(): Promise<void> {
  const state = await currentLicense();
  if (!state.licensed) throw new Error("This is a demo store, so checkout is closed.");
}

export async function assertLicensedRequest(): Promise<void> {
  const state = await currentLicense();
  if (!state.licensed) throw new Error(state.message);
}
