export type MediaStorageMode = "auto" | "r2" | "database";
export type MediaBackend = "r2" | "database";

export function resolveMediaStorage(mode: MediaStorageMode, r2Configured: boolean): MediaBackend {
  if (mode === "r2") {
    if (!r2Configured)
      throw new Error(
        "R2 credentials are missing. Add them in Admin > Settings or choose Automatic/Database storage.",
      );
    return "r2";
  }
  if (mode === "auto" && r2Configured) return "r2";
  return "database";
}

export function isR2ObjectId(id: string): boolean {
  return id.startsWith("r2:");
}
