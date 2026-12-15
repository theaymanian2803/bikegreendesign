import { useEffect, useState } from "react";
import { Cloud, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAdminSettings, saveMediaStorage } from "@/lib/settings.functions";
import {
  getR2StorageStatus,
  removeR2StorageCredentials,
  saveR2StorageCredentials,
} from "@/lib/media.functions";
import type { R2Status } from "@/integrations/turso/media.server";
import { useAdminWriteGuard } from "@/hooks/use-admin-write-guard";

type R2Form = {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicDomain: string;
  prefix: string;
};
const EMPTY_FORM: R2Form = {
  accountId: "",
  bucket: "",
  accessKeyId: "",
  secretAccessKey: "",
  publicDomain: "",
  prefix: "",
};

export function R2StorageSettings() {
  const [status, setStatus] = useState<R2Status | null>(null);
  const [form, setForm] = useState<R2Form>(EMPTY_FORM);
  const [mode, setMode] = useState<"auto" | "r2" | "database">("auto");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { requireWrite } = useAdminWriteGuard();

  async function refresh() {
    const [r2, settings] = await Promise.all([getR2StorageStatus(), getAdminSettings()]);
    setStatus(r2);
    setMode(settings.mediaStorage);
    setForm((current) => ({
      ...current,
      accountId: r2.accountId,
      bucket: r2.bucket,
      publicDomain: r2.publicDomain,
      prefix: r2.prefix,
      accessKeyId: "",
      secretAccessKey: "",
    }));
  }

  useEffect(() => {
    refresh()
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Could not load storage settings"),
      )
      .finally(() => setLoading(false));
  }, []);

  function patch<K extends keyof R2Form>(key: K, value: R2Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function saveCredentials() {
    if (!requireWrite()) return;
    setSaving(true);
    try {
      const next = await saveR2StorageCredentials({ data: form });
      setStatus(next);
      setForm((current) => ({ ...current, accessKeyId: "", secretAccessKey: "" }));
      toast.success("R2 credentials tested and saved");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "R2 test failed; saved credentials were not changed",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeCredentials() {
    if (!requireWrite()) return;
    if (
      !window.confirm(
        "Remove admin-managed R2 credentials and fall back to environment credentials?",
      )
    )
      return;
    setSaving(true);
    try {
      const next = await removeR2StorageCredentials();
      setStatus(next);
      setForm((current) => ({
        ...current,
        accountId: next.accountId,
        bucket: next.bucket,
        publicDomain: next.publicDomain,
        prefix: next.prefix,
        accessKeyId: "",
        secretAccessKey: "",
      }));
      toast.success(
        next.configured
          ? "Admin credentials removed; environment configuration is active"
          : "Admin credentials removed",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove admin credentials");
    } finally {
      setSaving(false);
    }
  }

  async function saveMode() {
    if (!requireWrite()) return;
    setSaving(true);
    try {
      await saveMediaStorage({ data: { mode } });
      toast.success("Image storage mode saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save image storage mode");
    } finally {
      setSaving(false);
    }
  }

  if (loading)
    return <p className="font-sans text-sm text-muted-foreground">Loading image storage…</p>;

  return (
    <section className="mt-6 rounded-lg border border-border p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <Cloud className="size-5 text-primary" />
            Image storage
          </h2>
          <p className="mt-1 max-w-2xl font-sans text-xs text-muted-foreground">
            Add buyer-owned R2 credentials here. They are stored server-side and never returned to
            the browser. Blank key fields keep the stored credentials.
          </p>
        </div>
        <span className="rounded border border-border px-3 py-1.5 text-xs font-bold uppercase text-ink">
          {status?.configured
            ? status.source === "admin"
              ? "Admin credentials active"
              : "Environment fallback active"
            : "Database storage active"}
        </span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label
            htmlFor="r2-account"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Account ID
          </Label>
          <Input
            id="r2-account"
            value={form.accountId}
            onChange={(event) => patch("accountId", event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="r2-bucket"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Bucket name
          </Label>
          <Input
            id="r2-bucket"
            value={form.bucket}
            onChange={(event) => patch("bucket", event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="r2-domain"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Public domain
          </Label>
          <Input
            id="r2-domain"
            type="url"
            placeholder="https://media.example.com"
            value={form.publicDomain}
            onChange={(event) => patch("publicDomain", event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="r2-prefix"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Project prefix
          </Label>
          <Input
            id="r2-prefix"
            placeholder="pathway-bike-shop"
            value={form.prefix}
            onChange={(event) => patch("prefix", event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="r2-key" className="text-xs uppercase tracking-wide text-muted-foreground">
            Access key ID
          </Label>
          <Input
            id="r2-key"
            autoComplete="off"
            placeholder={status?.hasAccessKey ? "Saved; leave blank to keep" : "Paste access key"}
            value={form.accessKeyId}
            onChange={(event) => patch("accessKeyId", event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="r2-secret"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Secret access key
          </Label>
          <Input
            id="r2-secret"
            type="password"
            autoComplete="new-password"
            placeholder={status?.hasSecret ? "Saved; leave blank to keep" : "Paste secret key"}
            value={form.secretAccessKey}
            onChange={(event) => patch("secretAccessKey", event.target.value)}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <Button onClick={() => void saveCredentials()} disabled={saving}>
          <Save className="mr-2 size-4" />
          {saving ? "Testing…" : "Save & test"}
        </Button>
        {status?.source === "admin" ? (
          <Button variant="outline" disabled={saving} onClick={() => void removeCredentials()}>
            <Trash2 className="mr-2 size-4" />
            Remove admin credentials
          </Button>
        ) : null}
        <p className="text-xs text-muted-foreground">
          The candidate credentials must list the bucket before they replace a working
          configuration.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-3 border-t border-border pt-5">
        <div className="min-w-[220px] space-y-1.5">
          <Label
            htmlFor="media-mode"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Storage mode
          </Label>
          <select
            id="media-mode"
            value={mode}
            onChange={(event) => setMode(event.target.value as typeof mode)}
            className="form-control h-9 w-full px-3 text-sm"
          >
            <option value="auto">Automatic (R2 when configured, database otherwise)</option>
            <option value="r2">R2 only</option>
            <option value="database">Database only</option>
          </select>
        </div>
        <Button variant="outline" disabled={saving} onClick={() => void saveMode()}>
          Save mode
        </Button>
      </div>
    </section>
  );
}
