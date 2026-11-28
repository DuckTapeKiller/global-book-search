import {
  coverInFormat,
  detectImageExtension,
  ImageEncoder,
  sniffImageExtension,
} from "@utils/images";

const bytes = (...values: number[]): ArrayBuffer => {
  const out = new Uint8Array(16);
  out.set(values);
  return out.buffer;
};
const ascii = (text: string, at = 0, into = new Uint8Array(16)) => {
  for (let i = 0; i < text.length; i++) into[at + i] = text.charCodeAt(i);
  return into;
};

const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const WEBP = (() => {
  const b = ascii("RIFF");
  ascii("WEBP", 8, b);
  return b.buffer;
})();
const GIF = ascii("GIF89a").buffer;

describe("sniffImageExtension", () => {
  it("reads the format from the file's signature", () => {
    expect(sniffImageExtension(JPEG)).toBe("jpg");
    expect(sniffImageExtension(PNG)).toBe("png");
    expect(sniffImageExtension(WEBP)).toBe("webp");
    expect(sniffImageExtension(GIF)).toBe("gif");
  });

  it("knows nothing about other bytes or too few of them", () => {
    expect(sniffImageExtension(bytes(1, 2, 3))).toBeNull();
    expect(sniffImageExtension(new ArrayBuffer(4))).toBeNull();
    expect(sniffImageExtension(undefined)).toBeNull();
  });
});

describe("detectImageExtension", () => {
  it("trusts the bytes over the server's content type and the address", () => {
    expect(
      detectImageExtension(
        JPEG,
        { "content-type": "image/webp" },
        "https://example.org/cover.png",
        "webp",
      ),
    ).toBe("jpg");
  });

  it("falls back to the content type, then the address, then the setting", () => {
    const unknown = bytes(1, 2, 3);
    expect(
      detectImageExtension(unknown, { "Content-Type": "image/png" }, "", "jpg"),
    ).toBe("png");
    expect(
      detectImageExtension(unknown, {}, "https://x.org/a.JPEG?w=500", "png"),
    ).toBe("jpg");
    expect(detectImageExtension(unknown, {}, "https://x.org/a", "webp")).toBe(
      "webp",
    );
  });
});

describe("coverInFormat", () => {
  const encoderReturning = (result: ArrayBuffer | null) =>
    jest.fn<ReturnType<ImageEncoder>, Parameters<ImageEncoder>>(() =>
      Promise.resolve(result),
    );

  it("converts a JPEG cover to the WebP the settings ask for", async () => {
    const encode = encoderReturning(WEBP);
    const cover = await coverInFormat(JPEG, "jpg", "webp", encode);
    expect(encode).toHaveBeenCalledWith(JPEG, "jpg", "webp");
    expect(cover).toEqual({ data: WEBP, extension: "webp" });
  });

  it("leaves a cover alone when it is already in that format", async () => {
    const encode = encoderReturning(PNG);
    const cover = await coverInFormat(WEBP, "webp", "webp", encode);
    expect(encode).not.toHaveBeenCalled();
    expect(cover).toEqual({ data: WEBP, extension: "webp" });
  });

  it("keeps the cover as it came when it cannot be converted", async () => {
    const cover = await coverInFormat(
      JPEG,
      "jpg",
      "webp",
      encoderReturning(null),
    );
    expect(cover).toEqual({ data: JPEG, extension: "jpg" });
  });

  it("never names a file after a format its bytes are not in", async () => {
    // Safari answers a request for WebP with PNG.
    const cover = await coverInFormat(
      JPEG,
      "jpg",
      "webp",
      encoderReturning(PNG),
    );
    expect(cover).toEqual({ data: JPEG, extension: "jpg" });
  });
});
