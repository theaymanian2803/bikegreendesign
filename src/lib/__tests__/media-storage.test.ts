import { describe, expect, it } from "vitest";

import { isR2ObjectId, resolveMediaStorage } from "@/lib/media-storage";

describe("media storage resolution", () => {
  it("prefers R2 in automatic mode when credentials are available", () => {
    expect(resolveMediaStorage("auto", true)).toBe("r2");
    expect(resolveMediaStorage("auto", false)).toBe("database");
  });

  it("keeps explicit database mode in the database", () => {
    expect(resolveMediaStorage("database", true)).toBe("database");
  });

  it("fails clearly for R2-only mode without credentials", () => {
    expect(() => resolveMediaStorage("r2", false)).toThrow(/credentials are missing/i);
  });

  it("routes delete IDs by their storage prefix", () => {
    expect(isR2ObjectId("r2:catalog/image.webp")).toBe(true);
    expect(isR2ObjectId("db_a1b2")).toBe(false);
  });
});
