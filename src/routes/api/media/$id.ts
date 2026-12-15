import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/media/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const { getDatabaseMedia } = await import("@/integrations/turso/media.server");
          const media = await getDatabaseMedia(params.id);
          if (!media) return new Response("Not found", { status: 404 });
          return new Response(
            media.bytes.buffer.slice(
              media.bytes.byteOffset,
              media.bytes.byteOffset + media.bytes.byteLength,
            ) as ArrayBuffer,
            {
              headers: {
                "content-type": media.contentType,
                "content-length": String(media.bytes.byteLength),
                "cache-control": "public, max-age=31536000, immutable",
                "x-content-type-options": "nosniff",
              },
            },
          );
        } catch {
          return new Response("Media unavailable", { status: 503 });
        }
      },
    },
  },
});
