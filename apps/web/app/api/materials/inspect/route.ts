import { NextResponse } from "next/server";

import {
  ingestPdf,
  MAX_PDF_BYTES,
} from "../../../../../../agent/lib/documents/pdf-ingestion";

import {
  ingestImage,
  MAX_IMAGE_BYTES,
} from "../../../../../../agent/lib/documents/image-ingestion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST_BYTES =
  MAX_PDF_BYTES + 1024 * 1024;

const MAX_TEXT_PER_PAGE = 6000;

const supportedImages = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
]);

function fail(
  message: string,
  status = 400,
) {
  return NextResponse.json(
    {
      ok: false,
      error: message,
    },
    { status },
  );
}

export async function POST(request: Request) {
  try {
    const contentType =
      request.headers.get("content-type") ?? "";

    if (
      !contentType.includes("multipart/form-data")
    ) {
      return fail(
        "Expected a multipart file upload.",
        415,
      );
    }

    const contentLength = Number(
      request.headers.get("content-length"),
    );

    if (contentLength > MAX_REQUEST_BYTES) {
      return fail(
        "Upload exceeds the request-size limit.",
        413,
      );
    }

    const form = await request.formData();

    const uploadedFiles = form.getAll("file");

    if (
      uploadedFiles.length !== 1 ||
      !(uploadedFiles[0] instanceof File)
    ) {
      return fail(
        "Upload exactly one file per request.",
      );
    }

    const file = uploadedFiles[0];

    if (file.size === 0) {
      return fail("The uploaded file is empty.");
    }

    const fileName = file.name
      .replace(/\\/g, "/")
      .split("/")
      .pop() ?? "unnamed";

    const extension =
      fileName.split(".").pop()?.toLowerCase() ?? "";

    const isPdf = extension === "pdf";

    const isImage =
      supportedImages.has(extension);

    if (!isPdf && !isImage) {
      return fail(
        "Only PDF, JPEG, PNG and WebP files are supported.",
        415,
      );
    }

    const maximumSize = isPdf
      ? MAX_PDF_BYTES
      : MAX_IMAGE_BYTES;

    if (file.size > maximumSize) {
      return fail(
        `File exceeds the ${maximumSize / 1024 / 1024} MiB limit.`,
        413,
      );
    }

    const bytes = new Uint8Array(
      await file.arrayBuffer(),
    );

    if (isPdf) {
      const document = await ingestPdf(
        fileName,
        bytes,
      );

      const pages = document.pages.map(
        (page) => ({
          ...page,

          text: page.text.slice(
            0,
            MAX_TEXT_PER_PAGE,
          ),

          textTruncated:
            page.text.length >
            MAX_TEXT_PER_PAGE,
        }),
      );

      return NextResponse.json({
        ok: true,

        kind: "pdf",

        document: {
          ...document,
          pages,
        },

        metadata: {
          processingMode: "local",
          aiUsed: false,
          inspectedAt: new Date().toISOString(),
          academicAnalysisComplete: false,
          evidencePersisted: false,
        },
      });
    }

    const image = await ingestImage(
      fileName,
      bytes,
    );

    const {
      preview,
      ...document
    } = image;

    return NextResponse.json({
      ok: true,

      kind: "image",

      document,

      previewDataUrl:
        `data:${image.previewMimeType};base64,` +
        preview.toString("base64"),

      metadata: {
        processingMode: "local",
        aiUsed: false,
        inspectedAt: new Date().toISOString(),
        academicAnalysisComplete: false,
        evidencePersisted: false,
      },
    });

  } catch (cause) {
    console.error(
      "Material inspection failed:",
      cause,
    );

    return fail(
      "Unable to inspect the file. It may be corrupted, encrypted or unsupported.",
      422,
    );
  }
}
