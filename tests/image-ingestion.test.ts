
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

import {
  ingestImage,
  calculateImageMetrics,
  assessImageQuality,
  MAX_IMAGE_BYTES,
} from "../agent/lib/documents/image-ingestion.ts";

import {
  createTestImage,
} from "./image-fixture.ts";

test("Rejects empty images", async () => {
  await assert.rejects(() =>
    ingestImage("empty.png", new Uint8Array())
  );
});

test("Rejects oversized images", async () => {
  await assert.rejects(() =>
    ingestImage(
      "large.png",
      new Uint8Array(MAX_IMAGE_BYTES + 1)
    )
  );
});

test("Rejects invalid image bytes", async () => {
  await assert.rejects(() =>
    ingestImage(
      "invalid.png",
      Buffer.from("Not an image")
    )
  );
});

test("Rejects unsupported image formats", async () => {
  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" ' +
    'width="100" height="100"></svg>'
  );

  await assert.rejects(() =>
    ingestImage("unsupported.svg", svg)
  );
});

test("Rejects invalid grayscale dimensions", () => {
  assert.throws(() =>
    calculateImageMetrics(
      new Uint8Array(4),
      10,
      10
    )
  );
});

test("Measures constant image brightness", () => {
  const pixels = new Uint8Array(100).fill(120);

  const result = calculateImageMetrics(
    pixels,
    10,
    10
  );

  assert.equal(result.brightness, 120);
  assert.equal(result.contrast, 0);
  assert.equal(result.laplacianVariance, 0);
});

test("Flags low-resolution images", () => {
  const result = assessImageQuality({
    width: 300,
    height: 400,
    brightness: 180,
    contrast: 60,
    laplacianVariance: 200,
  });

  assert.ok(
    result.flags.includes("low_resolution")
  );
});

test("Flags potentially dark images", () => {
  const result = assessImageQuality({
    width: 800,
    height: 1000,
    brightness: 30,
    contrast: 50,
    laplacianVariance: 200,
  });

  assert.ok(
    result.flags.includes("potentially_too_dark")
  );
});

test("Flags potentially overexposed images", () => {
  const result = assessImageQuality({
    width: 800,
    height: 1000,
    brightness: 250,
    contrast: 10,
    laplacianVariance: 100,
  });

  assert.ok(
    result.flags.includes(
      "potentially_overexposed"
    )
  );
});

test("Flags low-contrast images", () => {
  const result = assessImageQuality({
    width: 800,
    height: 1000,
    brightness: 180,
    contrast: 10,
    laplacianVariance: 200,
  });

  assert.ok(
    result.flags.includes("low_contrast")
  );
});

test("Flags potential blur", () => {
  const result = assessImageQuality({
    width: 800,
    height: 1000,
    brightness: 180,
    contrast: 50,
    laplacianVariance: 20,
  });

  assert.ok(
    result.flags.includes(
      "potential_blur_or_sparse_content"
    )
  );
});

test("Does not infer readability from quality", () => {
  const result = assessImageQuality({
    width: 800,
    height: 1000,
    brightness: 180,
    contrast: 50,
    laplacianVariance: 500,
  });

  assert.equal(
    result.readabilityStatus,
    "not_yet_assessed"
  );

  assert.equal(
    result.requiresVisualReview,
    true
  );
});

test("Extracts original image dimensions", async () => {
  const bytes = await createTestImage();

  const result = await ingestImage(
    "notes.png",
    bytes
  );

  assert.equal(result.width, 800);
  assert.equal(result.height, 1000);
  assert.equal(result.originalFormat, "png");
});

test("Sharp images score above blurred images", async () => {
  const clear = await ingestImage(
    "clear.png",
    await createTestImage()
  );

  const blurred = await ingestImage(
    "blurred.png",
    await createTestImage({ blurred: true })
  );

  assert.ok(
    clear.metrics.laplacianVariance >
    blurred.metrics.laplacianVariance
  );
});

test("Blank pages are flagged without claiming blur", async () => {
  const result = await ingestImage(
    "blank.png",
    await createTestImage({ blank: true })
  );

  assert.ok(
    result.quality.flags.includes(
      "potential_blur_or_sparse_content"
    )
  );

  assert.equal(
    result.quality.readabilityStatus,
    "not_yet_assessed"
  );
});

test("Detects dark synthetic images", async () => {
  const result = await ingestImage(
    "dark.png",
    await createTestImage({ dark: true })
  );

  assert.ok(
    result.quality.flags.includes(
      "potentially_too_dark"
    )
  );
});

test("Produces a valid JPEG preview", async () => {
  const result = await ingestImage(
    "notes.png",
    await createTestImage()
  );

  const metadata = await sharp(
    result.preview
  ).metadata();

  assert.equal(metadata.format, "jpeg");

  assert.equal(
    result.previewMimeType,
    "image/jpeg"
  );

  assert.ok(
    result.previewSizeBytes <= 3 * 1024 * 1024
  );
});

test("Limits preview dimensions", async () => {
  const result = await ingestImage(
    "large.png",
    await createTestImage({
      width: 2400,
      height: 3200,
    })
  );

  const metadata = await sharp(
    result.preview
  ).metadata();

  assert.ok(metadata.width! <= 1800);
  assert.ok(metadata.height! <= 1800);
});

test("Generates consistent image fingerprints", async () => {
  const bytes = await createTestImage();

  const first = await ingestImage(
    "first.png",
    bytes
  );

  const second = await ingestImage(
    "renamed.png",
    bytes
  );

  assert.equal(
    first.documentId,
    second.documentId
  );

  assert.equal(first.documentId.length, 64);
});

test("Preserves original image bytes", async () => {
  const bytes = await createTestImage();
  const original = Buffer.from(bytes);

  await ingestImage("notes.png", bytes);

  assert.deepEqual(bytes, original);
});

test("Accepts JPEG images", async () => {
  const bytes = await sharp(
    await createTestImage()
  ).jpeg().toBuffer();

  const result = await ingestImage(
    "notes.jpg",
    bytes
  );

  assert.equal(result.originalFormat, "jpeg");
});

test("Accepts WebP images", async () => {
  const bytes = await sharp(
    await createTestImage()
  ).webp().toBuffer();

  const result = await ingestImage(
    "notes.webp",
    bytes
  );

  assert.equal(result.originalFormat, "webp");
});
