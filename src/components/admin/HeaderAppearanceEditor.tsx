import { useEffect, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getAdminSettings,
  saveHeaderAppearance,
  saveMegaMenuSettings,
} from "@/lib/settings.functions";
import {
  defaultHeaderAppearance,
  defaultMegaMenuSettings,
  type HeaderAppearance,
  type MegaMenuSettings,
} from "@/lib/store-settings";
import { useAdminWriteGuard } from "@/hooks/use-admin-write-guard";

const COLOR_FIELDS: { key: keyof HeaderAppearance; label: string }[] = [
  { key: "background", label: "Header background" },
  { key: "navText", label: "Navigation text" },
  { key: "activeLink", label: "Active link" },
  { key: "icon", label: "Icon" },
  { key: "logo", label: "Wordmark" },
  { key: "announcementBackground", label: "Announcement background" },
  { key: "announcementText", label: "Announcement text" },
  { key: "megaPanelBackground", label: "Mega menu background" },
  { key: "megaPanelText", label: "Mega menu text" },
];

export function HeaderAppearanceEditor() {
  const [appearance, setAppearance] = useState<HeaderAppearance>(defaultHeaderAppearance);
  const [megaMenu, setMegaMenu] = useState<MegaMenuSettings>(defaultMegaMenuSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { requireWrite } = useAdminWriteGuard();

  useEffect(() => {
    getAdminSettings()
      .then((settings) => {
        setAppearance(settings.headerAppearance);
        setMegaMenu(settings.megaMenu);
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Could not load header settings"),
      )
      .finally(() => setLoading(false));
  }, []);

  function patch<K extends keyof HeaderAppearance>(key: K, value: HeaderAppearance[K]) {
    setAppearance((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    if (!requireWrite()) return;
    setSaving(true);
    try {
      const result = await saveHeaderAppearance({ data: appearance });
      setAppearance(result.headerAppearance);
      toast.success("Header appearance saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save header appearance");
    } finally {
      setSaving(false);
    }
  }

  async function savePanelWidth() {
    if (!requireWrite()) return;
    setSaving(true);
    try {
      const result = await saveMegaMenuSettings({ data: megaMenu });
      setMegaMenu(result.megaMenu);
      toast.success("Mega menu panel width saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save mega menu settings");
    } finally {
      setSaving(false);
    }
  }

  async function reset() {
    if (
      !window.confirm(
        "Reset header appearance to the shipped defaults? Mega menu content will stay unchanged.",
      )
    )
      return;
    if (!requireWrite()) return;
    setSaving(true);
    try {
      const result = await saveHeaderAppearance({ data: defaultHeaderAppearance });
      setAppearance(result.headerAppearance);
      toast.success("Header appearance reset to defaults");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not reset header appearance");
    } finally {
      setSaving(false);
    }
  }

  if (loading)
    return <p className="font-sans text-sm text-muted-foreground">Loading header appearance?</p>;

  return (
    <section className="rounded-lg border border-border p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">Header appearance</h2>
          <p className="mt-1 max-w-2xl font-sans text-xs text-muted-foreground">
            Blank colours inherit the shop theme. Reset changes appearance only; your menu items and
            cards stay intact.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={saving} onClick={() => void reset()}>
            <RotateCcw className="mr-2 size-4" />
            Reset to defaults
          </Button>
          <Button size="sm" disabled={saving} onClick={() => void save()}>
            <Save className="mr-2 size-4" />
            {saving ? "Saving?" : "Save appearance"}
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {COLOR_FIELDS.map(({ key, label }) => {
          const value = appearance[key] as string;
          return (
            <div key={key} className="space-y-1.5">
              <Label
                htmlFor={"header-" + key}
                className="text-xs uppercase tracking-wide text-muted-foreground"
              >
                {label}
              </Label>
              <div className="flex gap-2">
                <input
                  aria-label={label + " colour picker"}
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#f4f0e6"}
                  onChange={(event) => patch(key, event.target.value as never)}
                  className="h-9 w-12 cursor-pointer border border-border bg-background p-1"
                />
                <Input
                  id={"header-" + key}
                  value={value}
                  placeholder="Inherit theme"
                  maxLength={7}
                  onChange={(event) => patch(key, event.target.value as never)}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label
            htmlFor="header-font"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Navigation font
          </Label>
          <select
            id="header-font"
            value={appearance.navFont}
            onChange={(event) =>
              patch("navFont", event.target.value as HeaderAppearance["navFont"])
            }
            className="form-control h-9 w-full px-3 text-sm"
          >
            <option>DM Sans</option>
            <option>Space Grotesk</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="header-nav-size"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Navigation size
          </Label>
          <Input
            id="header-nav-size"
            type="number"
            min="10"
            max="18"
            value={appearance.navSize}
            onChange={(event) => patch("navSize", Number(event.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="header-tracking"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Letter spacing (em)
          </Label>
          <Input
            id="header-tracking"
            type="number"
            min="0"
            max="0.2"
            step="0.01"
            value={appearance.navTracking}
            onChange={(event) => patch("navTracking", Number(event.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="header-logo-size"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Wordmark size
          </Label>
          <Input
            id="header-logo-size"
            type="number"
            min="16"
            max="36"
            value={appearance.logoSize}
            onChange={(event) => patch("logoSize", Number(event.target.value))}
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="header-icon-size"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Icon size
          </Label>
          <Input
            id="header-icon-size"
            type="number"
            min="16"
            max="28"
            value={appearance.iconSize}
            onChange={(event) => patch("iconSize", Number(event.target.value))}
          />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-3 border-t border-border pt-5">
        <div className="min-w-[220px] space-y-1.5">
          <Label
            htmlFor="header-panel-width"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Mega menu panel width
          </Label>
          <select
            id="header-panel-width"
            value={megaMenu.panelWidth}
            onChange={(event) =>
              setMegaMenu({ panelWidth: event.target.value as MegaMenuSettings["panelWidth"] })
            }
            className="form-control h-9 w-full px-3 text-sm"
          >
            <option value="fit">Fit content</option>
            <option value="full">Full width</option>
          </select>
        </div>
        <Button variant="outline" size="sm" disabled={saving} onClick={() => void savePanelWidth()}>
          Save panel width
        </Button>
      </div>

      <div className="mt-5 flex flex-wrap gap-5 text-sm text-ink">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={appearance.uppercase}
            onChange={(event) => patch("uppercase", event.target.checked)}
          />
          Uppercase navigation
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={appearance.sticky}
            onChange={(event) => patch("sticky", event.target.checked)}
          />
          Sticky header
        </label>
      </div>
    </section>
  );
}
