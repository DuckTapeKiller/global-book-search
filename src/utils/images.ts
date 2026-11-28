/** The formats a cover can be saved in (Settings → Notes → Cover file format). */
export type ImageExtension = "jpg" | "png" | "webp";

/** The formats a downloaded cover can arrive in. */
export type ServedImageExtension = ImageExtension | "gif";

export const IMAGE_MIME: Record<ServedImageExtension, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

/** Turns image bytes into another format; null when it cannot. */
export type ImageEncoder = (
  data: ArrayBuffer,
  from: ServedImageExtension,
  to: ImageExtension,
) => Promise<ArrayBuffer | null>;

/** The format image bytes are in, read from their signature. */
export function sniffImageExtension(
  data: ArrayBuffer | undefined,
): ServedImageExtension | null {
  if (!data || data.byteLength < 12) return null;
  const b = new Uint8Array(data, 0, 12);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return "png";
  }
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...Array.from(b.subarray(from, to)));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(0, 4) === "GIF8") return "gif";
  return null;
}

/**
 * The format a downloaded cover is really in: its bytes first, then the
 * server's content type, then the address, and `fallback` when none tells.
 */
export function detectImageExtension(
  data: ArrayBuffer | undefined,
  headers: Record<string, string>,
  url: string,
  fallback: ImageExtension,
): ServedImageExtension {
  const sniffed = sniffImageExtension(data);
  if (sniffed) return sniffed;

  const contentType = (
    headers["content-type"] ||
    headers["Content-Type"] ||
    ""
  ).toLowerCase();
  if (contentType.includes("image/webp")) return "webp";
  if (contentType.includes("image/png")) return "png";
  if (contentType.includes("image/gif")) return "gif";
  if (contentType.includes("image/jpeg") || contentType.includes("image/jpg")) {
    return "jpg";
  }

  const match = (url || "")
    .toLowerCase()
    .match(/\.(jpe?g|png|webp|gif)(?:$|[?#])/);
  if (match?.[1]) {
    return match[1] === "jpeg" || match[1] === "jpg"
      ? "jpg"
      : (match[1] as "png" | "webp" | "gif");
  }

  return fallback;
}

/**
 * Re-encodes an image with the browser's own decoder and a canvas. JPEG has
 * no transparency, so a transparent cover is laid on white first. Returns
 * null when the platform cannot write the format: Safari, and so Obsidian on
 * iPhone and iPad, writes PNG when asked for WebP, which the type check
 * catches.
 */
export const canvasImageEncoder: ImageEncoder = async (data, from, to) => {
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(
      new Blob([data], { type: IMAGE_MIME[from] }),
    );
    const canvas = activeDocument.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    if (to === "jpg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, IMAGE_MIME[to], 0.9);
    });
    if (!blob || blob.type !== IMAGE_MIME[to]) return null;
    return await blob.arrayBuffer();
  } catch (error) {
    console.warn("Global Book Search: could not convert the cover", error);
    return null;
  } finally {
    bitmap?.close();
  }
};

/**
 * The cover's bytes in the format the settings ask for, converted when the
 * source served another one. When the conversion is not possible the cover is
 * kept as it came, under its own extension, so a file never claims a format
 * it is not in.
 */
export async function coverInFormat(
  data: ArrayBuffer,
  served: ServedImageExtension,
  wanted: ImageExtension,
  encode: ImageEncoder = canvasImageEncoder,
): Promise<{ data: ArrayBuffer; extension: ServedImageExtension }> {
  if (served === wanted) return { data, extension: served };
  const converted = await encode(data, served, wanted);
  if (converted && sniffImageExtension(converted) === wanted) {
    return { data: converted, extension: wanted };
  }
  return { data, extension: served };
}
