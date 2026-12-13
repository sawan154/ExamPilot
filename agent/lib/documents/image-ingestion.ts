
import { createHash } from "node:crypto";
import sharp from "sharp";

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;

const supportedFormats = ["jpeg", "png", "webp"];

export function calculateImageMetrics(
  pixels: Uint8Array,
  width: number,
  height: number
) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 3 ||
    height < 3 ||
    pixels.length !== width * height
  ) {
    throw new Error("Invalid grayscale image data.");
  }

  let sum = 0;
  let squaredSum = 0;

  for (const value of pixels) {
    sum += value;
    squaredSum += value * value;
  }

  const brightness = sum / pixels.length;

  const contrast = Math.sqrt(
    Math.max(
      0,
      squaredSum / pixels.length -
        brightness * brightness
    )
  );

  let laplacianSum = 0;
  let laplacianSquaredSum = 0;
  let count = 0;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;

      const value =
        pixels[i - 1] +
        pixels[i + 1] +
        pixels[i - width] +
        pixels[i + width] -
        4 * pixels[i];

      laplacianSum += value;
      laplacianSquaredSum += value * value;
      count++;
    }
  }

  const laplacianMean = laplacianSum / count;

  const laplacianVariance = Math.max(
    0,
    laplacianSquaredSum / count -
      laplacianMean * laplacianMean
  );

  return {
    brightness: Number(brightness.toFixed(2)),
    contrast: Number(contrast.toFixed(2)),
    laplacianVariance: Number(
      laplacianVariance.toFixed(2)
    ),
  };
}

export function assessImageQuality(input: {
  width: number;
  height: number;
  brightness: number;
  contrast: number;
  laplacianVariance: number;
}) {
  const flags: string[] = [];

  if (Math.min(input.width, input.height) < 600) {
    flags.push("low_resolution");
  }

  if (input.brightness < 50) {
    flags.push("potentially_too_dark");
  }

  if (input.brightness > 245) {
    flags.push("potentially_overexposed");
  }

  if (input.contrast < 20) {
    flags.push("low_contrast");
  }

  if (input.laplacianVariance < 80) {
    flags.push("potential_blur_or_sparse_content");
  }

  return {
    flags,

    qualityStatus:
      flags.length === 0
        ? "no_obvious_quality_issues"
        : "visual_review_recommended",

    readabilityStatus: "not_yet_assessed",

    requiresVisualReview: true,
  };
}

export async function ingestImage(
  fileName: string,
  bytes: Uint8Array
) {
  if (bytes.length === 0) {
    throw new Error("Image file is empty.");
  }

  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new Error(
      "Image exceeds the 15 MiB size limit."
    );
  }

  const source = Buffer.from(bytes);

  const metadata = await sharp(source, {
    limitInputPixels: MAX_IMAGE_PIXELS,
    failOn: "error",
  }).metadata();

  if (
    !metadata.format ||
    !supportedFormats.includes(metadata.format)
  ) {
    throw new Error(
      "Only JPEG, PNG and WebP images are supported."
    );
  }

  if ((metadata.pages ?? 1) > 1) {
    throw new Error(
      "Animated or multi-frame images are not supported."
    );
  }

  if (!metadata.width || !metadata.height) {
    throw new Error(
      "Image dimensions could not be determined."
    );
  }

  const swapDimensions = [5, 6, 7, 8].includes(
    metadata.orientation ?? 1
  );

  const width = swapDimensions
    ? metadata.height
    : metadata.width;

  const height = swapDimensions
    ? metadata.width
    : metadata.height;

  if (width < 3 || height < 3) {
    throw new Error("Image dimensions are too small.");
  }

  const analysis = await sharp(source, {
    limitInputPixels: MAX_IMAGE_PIXELS,
  })
    .rotate()
    .flatten({ background: "#ffffff" })
    .resize({
      width: 1000,
      height: 1000,
      fit: "inside",
      withoutEnlargement: true,
    })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const metrics = calculateImageMetrics(
    analysis.data,
    analysis.info.width,
    analysis.info.height
  );

  const quality = assessImageQuality({
    width,
    height,
    ...metrics,
  });

  const preview = await sharp(source, {
    limitInputPixels: MAX_IMAGE_PIXELS,
  })
    .rotate()
    .flatten({ background: "#ffffff" })
    .resize({
      width: 1800,
      height: 1800,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 })
    .toBuffer();

  if (preview.length > 3 * 1024 * 1024) {
    throw new Error(
      "Processed image exceeds the vision preview limit."
    );
  }

  const documentId = createHash("sha256")
    .update(bytes)
    .digest("hex");

  return {
    documentId,
    fileName,

    sourceReference: fileName,

    originalFormat: metadata.format,
    originalSizeBytes: bytes.length,

    width,
    height,

    orientationCorrected:
      (metadata.orientation ?? 1) !== 1,

    analysisWidth: analysis.info.width,
    analysisHeight: analysis.info.height,

    metrics,
    quality,

    preview,
    previewMimeType: "image/jpeg" as const,
    previewSizeBytes: preview.length,

    limitations: [
      "Quality thresholds are provisional heuristics.",
      "Low sharpness may indicate sparse handwriting.",
      "High sharpness does not guarantee readability.",
      "Image content has not yet been transcribed.",
      "Visual interpretation is required.",
      "Resizing may remove fine academic details.",
    ],
  };
}
