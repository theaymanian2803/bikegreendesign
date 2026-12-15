export type HeaderAppearance = {
  background: string;
  navText: string;
  activeLink: string;
  icon: string;
  logo: string;
  announcementBackground: string;
  announcementText: string;
  megaPanelBackground: string;
  megaPanelText: string;
  navFont: "DM Sans" | "Space Grotesk";
  navSize: number;
  navTracking: number;
  uppercase: boolean;
  logoSize: number;
  iconSize: number;
  sticky: boolean;
};

export type MegaMenuSettings = { panelWidth: "fit" | "full" };
export type StoreSettings = {
  freeShippingThresholdCents: number;
  flatShippingCents: number;
  storeEmail: string;
  storePhone: string;
  homeSource: string;
  headerAppearance: HeaderAppearance;
  megaMenu: MegaMenuSettings;
  mediaStorage: "auto" | "r2" | "database";
};

export const defaultHeaderAppearance: HeaderAppearance = {
  background: "",
  navText: "",
  activeLink: "",
  icon: "",
  logo: "",
  announcementBackground: "",
  announcementText: "",
  megaPanelBackground: "",
  megaPanelText: "",
  navFont: "DM Sans",
  navSize: 12,
  navTracking: 0.09,
  uppercase: true,
  logoSize: 21,
  iconSize: 18,
  sticky: false,
};
export const defaultMegaMenuSettings: MegaMenuSettings = { panelWidth: "full" };
export const defaultStoreSettings: StoreSettings = {
  freeShippingThresholdCents: 30000,
  flatShippingCents: 1900,
  storeEmail: "",
  storePhone: "",
  homeSource: "static",
  headerAppearance: defaultHeaderAppearance,
  megaMenu: defaultMegaMenuSettings,
  mediaStorage: "auto",
};

function clamp(value: unknown, fallback: number, min: number, max: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}
function color(value: unknown): string {
  const candidate = typeof value === "string" ? value.trim() : "";
  return /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(candidate) ? candidate : "";
}
function parseObject(value: unknown): Record<string, unknown> {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function normalizeSetting(key: "store_header", value: unknown): HeaderAppearance;
export function normalizeSetting(key: "store_megamenu", value: unknown): MegaMenuSettings;
export function normalizeSetting(key: string, value: unknown): HeaderAppearance | MegaMenuSettings;
export function normalizeSetting(key: string, value: unknown): HeaderAppearance | MegaMenuSettings {
  const parsed = parseObject(value);
  if (key === "store_megamenu") return { panelWidth: parsed.panelWidth === "fit" ? "fit" : "full" };
  if (key !== "store_header") return defaultHeaderAppearance;
  return {
    background: color(parsed.background),
    navText: color(parsed.navText),
    activeLink: color(parsed.activeLink),
    icon: color(parsed.icon),
    logo: color(parsed.logo),
    announcementBackground: color(parsed.announcementBackground),
    announcementText: color(parsed.announcementText),
    megaPanelBackground: color(parsed.megaPanelBackground),
    megaPanelText: color(parsed.megaPanelText),
    navFont: parsed.navFont === "Space Grotesk" ? "Space Grotesk" : "DM Sans",
    navSize: clamp(parsed.navSize, defaultHeaderAppearance.navSize, 10, 18),
    navTracking: clamp(parsed.navTracking, defaultHeaderAppearance.navTracking, 0, 0.2),
    uppercase:
      typeof parsed.uppercase === "boolean" ? parsed.uppercase : defaultHeaderAppearance.uppercase,
    logoSize: clamp(parsed.logoSize, defaultHeaderAppearance.logoSize, 16, 36),
    iconSize: clamp(parsed.iconSize, defaultHeaderAppearance.iconSize, 16, 28),
    sticky: typeof parsed.sticky === "boolean" ? parsed.sticky : defaultHeaderAppearance.sticky,
  };
}

/** Projects only safe public storefront settings; private storage rows are ignored. */
export function storeSettingsFromRows(rows: [string, string][]): StoreSettings {
  const map = new Map(rows);
  const amount = (key: string, fallback: number) => {
    const parsed = Number(map.get(key));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  };
  const mediaMode = map.get("store_media");
  return {
    freeShippingThresholdCents: amount(
      "free_shipping_threshold_cents",
      defaultStoreSettings.freeShippingThresholdCents,
    ),
    flatShippingCents: amount("flat_shipping_cents", defaultStoreSettings.flatShippingCents),
    storeEmail: map.get("store_email") || defaultStoreSettings.storeEmail,
    storePhone: map.get("store_phone") || defaultStoreSettings.storePhone,
    homeSource: map.get("home_source") || defaultStoreSettings.homeSource,
    headerAppearance: normalizeSetting("store_header", map.get("store_header")),
    megaMenu: normalizeSetting("store_megamenu", map.get("store_megamenu")),
    mediaStorage: mediaMode === "r2" || mediaMode === "database" ? mediaMode : "auto",
  };
}
