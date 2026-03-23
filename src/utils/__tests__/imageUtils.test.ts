import { describe, expect, it } from "vitest";

import {
  blobToFile,
  getImageProcessingOptions,
  validateImageFile,
} from "@/utils/imageUtils";

// Note: createImage, readFileAsDataUrl, and getCroppedImg rely heavily on
// browser DOM APIs (HTMLImageElement, Canvas, FileReader) that jsdom doesn't
// fully implement. We test the pure functions here.

describe("blobToFile", () => {
  it("converts blob to File with correct name and type", () => {
    const blob = new Blob(["test"], { type: "image/jpeg" });
    const file = blobToFile(blob, "photo.png");

    expect(file).toBeInstanceOf(File);
    expect(file.name).toBe("photo.jpeg");
    expect(file.type).toBe("image/jpeg");
  });

  it("uses provided mimeType override", () => {
    const blob = new Blob(["test"], { type: "image/jpeg" });
    const file = blobToFile(blob, "photo.jpg", "image/webp");

    expect(file.name).toBe("photo.webp");
    expect(file.type).toBe("image/webp");
  });

  it("handles file name without extension", () => {
    const blob = new Blob(["test"], { type: "image/png" });
    const file = blobToFile(blob, "noext");

    expect(file.name).toBe("noext.png");
  });

  it("replaces existing extension with correct one", () => {
    const blob = new Blob(["test"], { type: "image/webp" });
    const file = blobToFile(blob, "image.old.jpg");

    expect(file.name).toBe("image.old.webp");
  });
});

describe("getImageProcessingOptions", () => {
  it("returns cover options", () => {
    const opts = getImageProcessingOptions("cover");
    expect(opts.maxWidth).toBe(1920);
    expect(opts.maxHeight).toBe(1080);
    expect(opts.quality).toBe(0.85);
    expect(opts.format).toBe("image/jpeg");
  });

  it("returns screenshot options", () => {
    const opts = getImageProcessingOptions("screenshot");
    expect(opts.maxWidth).toBe(1280);
    expect(opts.maxHeight).toBe(720);
    expect(opts.quality).toBe(0.85);
    expect(opts.format).toBe("image/jpeg");
  });
});

describe("validateImageFile", () => {
  function createMockFile(name: string, size: number, type: string): File {
    const buffer = new ArrayBuffer(size);
    return new File([buffer], name, { type });
  }

  it("accepts valid image file", () => {
    const file = createMockFile("photo.jpg", 1024 * 1024, "image/jpeg");
    const result = validateImageFile(file);
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it("rejects non-image file", () => {
    const file = createMockFile("doc.pdf", 1024, "application/pdf");
    const result = validateImageFile(file);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("image file");
  });

  it("rejects image over 5MB", () => {
    const file = createMockFile("huge.jpg", 6 * 1024 * 1024, "image/jpeg");
    const result = validateImageFile(file);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("5MB");
  });

  it("accepts image at exactly 5MB", () => {
    const file = createMockFile("exact.jpg", 5 * 1024 * 1024, "image/jpeg");
    const result = validateImageFile(file);
    expect(result.valid).toBe(true);
  });

  it("accepts PNG files", () => {
    const file = createMockFile("icon.png", 1024, "image/png");
    expect(validateImageFile(file).valid).toBe(true);
  });

  it("accepts WebP files", () => {
    const file = createMockFile("photo.webp", 1024, "image/webp");
    expect(validateImageFile(file).valid).toBe(true);
  });

  it("rejects text file", () => {
    const file = createMockFile("readme.txt", 100, "text/plain");
    expect(validateImageFile(file).valid).toBe(false);
  });
});
