import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { deleteMedia, getMediaLibrary, uploadMedia } from "@/lib/media.functions";
import { prepareImageUpload } from "@/lib/media-client";
import { useAdminWriteGuard } from "@/hooks/use-admin-write-guard";
import type { MediaEntry, R2Status } from "@/integrations/turso/media.server";

export const Route = createFileRoute("/_authenticated/admin/media")({
  head: () => ({
    meta: [{ title: "Media Library - Pathway Admin" }, { name: "robots", content: "noindex" }],
  }),
  component: MediaPage,
});

function MediaPage() {
  const [entries, setEntries] = useState<MediaEntry[]>([]);
  const [r2, setR2] = useState<R2Status | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const { requireWrite } = useAdminWriteGuard();

  async function refresh() {
    try {
      const result = await getMediaLibrary();
      setEntries(result.entries);
      setR2(result.r2);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load media");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function upload(file?: File) {
    if (!file) return;
    if (!requireWrite()) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Images must be smaller than 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const image = await prepareImageUpload(file);
      await uploadMedia({ data: image });
      toast.success("Image uploaded");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the image");
    } finally {
      setUploading(false);
    }
  }

  async function remove(entry: MediaEntry) {
    if (!requireWrite()) return;
    if (!window.confirm("Delete " + entry.filename + " from " + entry.source + " storage?")) return;
    try {
      await deleteMedia({ data: { id: entry.id } });
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      toast.success("Image deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the image");
    }
  }

  return (
    <main className="py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="section-label">Admin</p>
          <h1 className="font-display text-3xl font-bold text-ink">Media library</h1>
          <p className="mt-1 max-w-2xl font-sans text-sm text-muted-foreground">
            Uploads use R2 when available in Automatic mode; otherwise they stay in the database.
            Every image is tagged with its storage source.
          </p>
        </div>
        <label className="btn-brand inline-flex cursor-pointer items-center gap-2">
          <ImagePlus className="size-4" />
          {uploading ? "Uploading..." : "Upload image"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            disabled={uploading}
            onChange={(event) => {
              void upload(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
            className="sr-only"
          />
        </label>
      </header>

      <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
        <div className="text-sm text-ink">
          R2: <strong>{r2?.configured ? "configured" : "not configured"}</strong>
          {r2?.configured ? (
            <span className="ml-2 text-xs text-muted-foreground">
              {r2.source} / {r2.bucket} / {r2.prefix}
            </span>
          ) : null}
        </div>
        <Link
          to="/admin/settings"
          className="text-xs font-bold uppercase tracking-wide text-primary"
        >
          Image storage settings
        </Link>
      </section>

      {loading ? (
        <p className="py-12 text-sm text-muted-foreground">Loading media...</p>
      ) : entries.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {entries.map((entry) => (
            <article
              key={entry.id}
              className="overflow-hidden rounded-lg border border-border bg-card"
            >
              <a
                href={entry.url}
                target="_blank"
                rel="noreferrer"
                className="block aspect-square bg-surface"
              >
                <img
                  src={entry.url}
                  alt={entry.filename}
                  loading="lazy"
                  className="size-full object-cover"
                />
              </a>
              <div className="space-y-2 p-3">
                <p className="truncate text-sm font-semibold text-ink" title={entry.filename}>
                  {entry.filename}
                </p>
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="rounded border border-border px-2 py-1 font-bold uppercase text-ink">
                    {entry.source}
                  </span>
                  <span>{Math.max(1, Math.round(entry.size / 1024))} KB</span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary"
                  >
                    <ExternalLink className="size-3" />
                    Open image
                  </a>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={"Delete " + entry.filename}
                    onClick={() => void remove(entry)}
                  >
                    <Trash2 className="size-4 text-primary" />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-lg border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
          No uploaded images yet. Add one here or upload from an image field.
        </div>
      )}
    </main>
  );
}
