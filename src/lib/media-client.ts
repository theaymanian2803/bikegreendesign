function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.onload = () => {
      if (typeof reader.result !== "string")
        reject(new Error("Could not read the selected image."));
      else resolve(reader.result);
    };
    reader.readAsDataURL(blob);
  });
}

function extensionFor(type: string): string {
  if (type === "image/webp") return ".webp";
  if (type === "image/jpeg") return ".jpg";
  if (type === "image/png") return ".png";
  if (type === "image/avif") return ".avif";
  if (type === "image/gif") return ".gif";
  return ".img";
}

export async function prepareImageUpload(
  file: File,
): Promise<{ filename: string; contentType: string; dataUrl: string }> {
  if (file.type === "image/gif")
    return { filename: file.name, contentType: file.type, dataUrl: await blobToDataUrl(file) };
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image optimization is unavailable.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    let blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82),
    );
    if (!blob || !blob.type)
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.82),
      );
    if (!blob) throw new Error("Image optimization is unavailable.");
    const type =
      blob.type === "image/webp"
        ? "image/webp"
        : blob.type === "image/jpeg"
          ? "image/jpeg"
          : "image/png";
    const stem = file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9._-]/g, "-");
    return {
      filename: stem + extensionFor(type),
      contentType: type,
      dataUrl: await blobToDataUrl(blob),
    };
  } catch {
    return { filename: file.name, contentType: file.type, dataUrl: await blobToDataUrl(file) };
  }
}
