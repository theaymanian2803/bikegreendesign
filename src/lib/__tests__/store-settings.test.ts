import { describe, expect, it } from "vitest";

import {
  defaultHeaderAppearance,
  defaultMegaMenuSettings,
  defaultStoreSettings,
  normalizeSetting,
  storeSettingsFromRows,
} from "@/lib/store-settings";

describe("normalizeSetting", () => {
  it("keeps new header defaults additive for existing stores", () => {
    expect(normalizeSetting("store_header", undefined)).toEqual(defaultHeaderAppearance);
    expect(normalizeSetting("store_megamenu", undefined)).toEqual(defaultMegaMenuSettings);
    expect(defaultStoreSettings.mediaStorage).toBe("auto");
  });

  it("drops unsafe colours and clamps appearance controls", () => {
    expect(
      normalizeSetting(
        "store_header",
        JSON.stringify({
          background: "red",
          activeLink: "#abc",
          navSize: 99,
          navTracking: -1,
          logoSize: 8,
          iconSize: 100,
          navFont: "Comic Sans",
          panelWidth: "invalid",
          sticky: true,
          uppercase: false,
        }),
      ),
    ).toMatchObject({
      background: "",
      activeLink: "#abc",
      navSize: 18,
      navTracking: 0,
      logoSize: 16,
      iconSize: 28,
      navFont: "DM Sans",
      sticky: true,
      uppercase: false,
    });
  });

  it("keeps mega menu defaults separate from header appearance resets", () => {
    expect(normalizeSetting("store_megamenu", JSON.stringify({ panelWidth: "fit" }))).toEqual({
      panelWidth: "fit",
    });
    expect(normalizeSetting("store_megamenu", JSON.stringify({ panelWidth: "broken" }))).toEqual(
      defaultMegaMenuSettings,
    );
  });

  it("does not expose the private R2 settings row in public settings", () => {
    const settings = storeSettingsFromRows([
      [
        "store_r2",
        JSON.stringify({ accessKeyId: "private-id", secretAccessKey: "private-secret" }),
      ],
      ["store_media", "r2"],
    ]);
    expect(settings.mediaStorage).toBe("r2");
    expect(JSON.stringify(settings)).not.toContain("private-secret");
    expect(JSON.stringify(settings)).not.toContain("private-id");
  });
});
