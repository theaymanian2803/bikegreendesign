import { useState } from "react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LANDING_IMAGE_OPTIONS } from "@/lib/landing";
import { uploadMedia } from "@/lib/media.functions";
import { prepareImageUpload } from "@/lib/media-client";

export function ImageField({
  label = "Image",
  value,
  onChange,
  placeholder = "/menu/hero-bike-snow.jpg",
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [uploading, setUploading] = useState(false);

  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Images must be smaller than 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const image = await prepareImageUpload(file);
      const result = await uploadMedia({ data: image });
      onChange(result.url);
      toast.success("Image uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the image");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      <div className="flex flex-wrap gap-2">
        <Input
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-[220px] flex-1"
        />
        <select
          value=""
          onChange={(event) => {
            if (event.target.value) onChange(event.target.value);
          }}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm text-ink outline-none focus:border-primary"
          aria-label={`Choose ${label.toLowerCase()}`}
        >
          <option value="">Pick asset...</option>
          {LANDING_IMAGE_OPTIONS.filter((option) => option.value).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-primary">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          disabled={uploading}
          onChange={(event) => {
            void upload(event.currentTarget.files?.[0]);
            event.currentTarget.value = "";
          }}
          className="max-w-[240px] text-xs"
        />
        {uploading ? "Uploading..." : "Upload an image (max 5 MB)"}
      </label>
      {value ? (
        <img
          src={value}
          alt=""
          className="mt-2 h-24 w-full max-w-[240px] rounded border border-border object-cover"
        />
      ) : null}
    </div>
  );
}
