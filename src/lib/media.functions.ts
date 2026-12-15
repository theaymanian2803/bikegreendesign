import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireAuth } from "@/integrations/turso/auth";
import type { R2Config } from "@/integrations/turso/media.server";

const r2InputSchema = z.object({
  accountId: z.string().trim().min(1).max(100),
  bucket: z.string().trim().min(1).max(100),
  accessKeyId: z.string().trim().max(200),
  secretAccessKey: z.string().trim().max(300),
  publicDomain: z.string().trim().url().max(500),
  prefix: z.string().trim().min(1).max(200),
});

export const getMediaLibrary = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { listMedia } = await import("@/integrations/turso/media.server");
    return listMedia(context.userId);
  });

export const uploadMedia = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) =>
    z
      .object({
        filename: z.string().trim().min(1).max(255),
        contentType: z.string().min(1).max(100),
        dataUrl: z.string().min(1).max(7_500_000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { uploadMedia: upload } = await import("@/integrations/turso/media.server");
    return upload(context.userId, data);
  });

export const deleteMedia = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => z.object({ id: z.string().min(1).max(1000) }).parse(input))
  .handler(async ({ data, context }) => {
    const { deleteMedia: remove } = await import("@/integrations/turso/media.server");
    return remove(context.userId, data.id);
  });

export const getR2StorageStatus = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { getR2Status } = await import("@/integrations/turso/media.server");
    return getR2Status(context.userId);
  });

export const saveR2StorageCredentials = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input) => r2InputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { saveTestedR2Config } = await import("@/integrations/turso/media.server");
    return saveTestedR2Config(context.userId, data as R2Config);
  });

export const removeR2StorageCredentials = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { removeAdminR2Config } = await import("@/integrations/turso/media.server");
    return removeAdminR2Config(context.userId);
  });
