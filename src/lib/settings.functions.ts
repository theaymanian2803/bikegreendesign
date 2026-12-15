import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireAuth } from "@/integrations/turso/auth";
import {
  defaultStoreSettings,
  defaultMegaMenuSettings,
  normalizeSetting,
  storeSettingsFromRows,
  type HeaderAppearance,
  type MegaMenuSettings,
  type StoreSettings,
} from "@/lib/store-settings";

export {
  defaultStoreSettings,
  defaultMegaMenuSettings,
  normalizeSetting,
} from "@/lib/store-settings";
export type { HeaderAppearance, MegaMenuSettings, StoreSettings } from "@/lib/store-settings";

const turso = () => import("@/integrations/turso/client");

async function loadSettings(): Promise<StoreSettings> {
  const { getTurso } = await turso();
  const result = await getTurso().execute("SELECT key, value FROM settings");
  return storeSettingsFromRows(result.rows.map((row) => [String(row.key), String(row.value)]));
}

async function assertAdmin(userId: number): Promise<void> {
  const { assertAdminAccess } = await import("@/integrations/turso/admin-guard.server");
  await assertAdminAccess(userId);
}

/** Public settings deliberately select known storefront fields only. */
export const getSettings = createServerFn({ method: "GET" }).handler(
  async (): Promise<StoreSettings> => loadSettings(),
);

export const getAdminSettings = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<StoreSettings> => {
    await assertAdmin(context.userId);
    return loadSettings();
  });

export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) =>
    z
      .object({
        freeShippingThresholdCents: z.number().int().min(0).max(100000000),
        flatShippingCents: z.number().int().min(0).max(100000000),
        storeEmail: z.string().trim().email("Enter a valid email address").max(255),
        storePhone: z.string().trim().min(1, "Phone is required").max(60),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { getTurso } = await turso();
    const now = new Date().toISOString();
    const entries: [string, string][] = [
      ["free_shipping_threshold_cents", String(data.freeShippingThresholdCents)],
      ["flat_shipping_cents", String(data.flatShippingCents)],
      ["store_email", data.storeEmail],
      ["store_phone", data.storePhone],
    ];
    const statements = entries.map(([key, value]) => ({
      sql: "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
      args: [key, value, now],
    }));
    await getTurso().batch(statements, "write");
    return { ok: true };
  });

export const saveMediaStorage = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({ mode: z.enum(["auto", "r2", "database"]) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { getTurso } = await turso();
    await getTurso().execute({
      sql: "INSERT INTO settings (key, value, updated_at) VALUES ('store_media', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
      args: [data.mode, new Date().toISOString()],
    });
    return { mode: data.mode };
  });

const headerAppearanceSchema = z.object({
  background: z.string().max(7),
  navText: z.string().max(7),
  activeLink: z.string().max(7),
  icon: z.string().max(7),
  logo: z.string().max(7),
  announcementBackground: z.string().max(7),
  announcementText: z.string().max(7),
  megaPanelBackground: z.string().max(7),
  megaPanelText: z.string().max(7),
  navFont: z.enum(["DM Sans", "Space Grotesk"]),
  navSize: z.number().min(10).max(18),
  navTracking: z.number().min(0).max(0.2),
  uppercase: z.boolean(),
  logoSize: z.number().min(16).max(36),
  iconSize: z.number().min(16).max(28),
  sticky: z.boolean(),
});

export const saveHeaderAppearance = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => headerAppearanceSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ headerAppearance: HeaderAppearance }> => {
    await assertAdmin(context.userId);
    const { getTurso } = await turso();
    const headerAppearance = normalizeSetting("store_header", data);
    await getTurso().execute({
      sql: "INSERT INTO settings (key, value, updated_at) VALUES ('store_header', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
      args: [JSON.stringify(headerAppearance), new Date().toISOString()],
    });
    return { headerAppearance };
  });

const megaMenuSettingsSchema = z.object({ panelWidth: z.enum(["fit", "full"]) });

export const saveMegaMenuSettings = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => megaMenuSettingsSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ megaMenu: MegaMenuSettings }> => {
    await assertAdmin(context.userId);
    const { getTurso } = await turso();
    const megaMenu = normalizeSetting("store_megamenu", data);
    await getTurso().execute({
      sql: "INSERT INTO settings (key, value, updated_at) VALUES ('store_megamenu', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
      args: [JSON.stringify(megaMenu), new Date().toISOString()],
    });
    return { megaMenu };
  });

/** Chooses which homepage renders. Defaults to the designed homepage. */
export const setHomeSource = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({ homeSource: z.enum(["static", "cms"]) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { getTurso } = await turso();
    await getTurso().execute({
      sql: "INSERT INTO settings (key, value, updated_at) VALUES ('home_source', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
      args: [data.homeSource, new Date().toISOString()],
    });
    return { ok: true };
  });

export const setDemoMode = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { writeDemoMode } = await import("@/integrations/turso/license.server");
    await writeDemoMode(data.enabled);
    return { ok: true };
  });
