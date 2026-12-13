
import { createHash } from "node:crypto";

import {
  extractText,
  getDocumentProxy,
  inspectPages,
} from "unpdf";

export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const MAX_PDF_PAGES = 100;

export type PageClassification =
  | "digital_text"
  | "scanned"
  | "mixed"
  | "insufficient_text";

export type DocumentPage = {
  pageNumber: number;
  text: string;
  characterCount: number;
  visibleTextLength: number;
  invisibleTextLength: number;
  imageCount: number;
  imageCoverage: number;
  classification: PageClassification;
  requiresVisualReview: boolean;
  sourceReference: string;
};

export function classifyPage(
  visibleTextLength: number,
  imageCoverage: number
): PageClassification {
  if (
    visibleTextLength < 20 &&
    imageCoverage >= 0.8
  ) {
    return "scanned";
  }

  if (
    visibleTextLength >= 20 &&
    imageCoverage >= 0.3
  ) {
    return "mixed";
  }

  if (visibleTextLength >= 20) {
    return "digital_text";
  }

  return "insufficient_text";
}

export function validatePdf(
  bytes: Uint8Array
): void {
  if (bytes.length === 0) {
    throw new Error("The PDF file is empty.");
  }

  if (bytes.length > MAX_PDF_BYTES) {
    throw new Error(
      "PDF exceeds the 20 MiB file-size limit."
    );
  }

  const header = new TextDecoder().decode(
    bytes.subarray(0, 1024)
  );

  if (!header.includes("%PDF-")) {
    throw new Error(
      "The supplied file is not a valid PDF."
    );
  }
}

export async function ingestPdf(
  fileName: string,
  bytes: Uint8Array
) {
  validatePdf(bytes);

  const documentId = createHash("sha256")
    .update(bytes)
    .digest("hex");

  const warnings: string[] = [];

  // PDF.js may take ownership of its input bytes.
  const pdf = await getDocumentProxy(
    Uint8Array.from(bytes),
    {
      maxImageSize: 16_777_216,
      verbosity: 0,
    }
  );

  try {
    const totalPages = pdf.numPages;

    const processedPageCount = Math.min(
      totalPages,
      MAX_PDF_PAGES
    );

    if (totalPages > MAX_PDF_PAGES) {
      warnings.push(
        `Only the first ${MAX_PDF_PAGES} of ` +
        `${totalPages} pages were processed.`
      );
    }

    const pages: DocumentPage[] = [];

    // Sequential processing reduces peak memory
    // usage on lower-memory computers.
    for (
      let pageNumber = 1;
      pageNumber <= processedPageCount;
      pageNumber++
    ) {
      const extracted = await extractText(
        pdf,
        {
          mergePages: false,
          pages: [pageNumber],
        }
      );

      const inspection = await inspectPages(
        pdf,
        {
          pages: [pageNumber],
        }
      );

      const rawText = Array.isArray(extracted.text)
        ? extracted.text[0] ?? ""
        : extracted.text;

      const text = rawText.trim();

      const metrics = inspection.pages[0];

      if (!metrics) {
        throw new Error(
          `Unable to inspect page ${pageNumber}.`
        );
      }

      const visibleTextLength = Math.max(
        0,
        metrics.textLength -
          metrics.invisibleTextLength
      );

      const classification = classifyPage(
        visibleTextLength,
        metrics.imageCoverage
      );

      const requiresVisualReview =
        classification !== "digital_text" ||
        metrics.imageCount > 0;

      pages.push({
        pageNumber,
        text,
        characterCount: text.length,
        visibleTextLength,

        invisibleTextLength:
          metrics.invisibleTextLength,

        imageCount: metrics.imageCount,

        imageCoverage:
          metrics.imageCoverage,

        classification,
        requiresVisualReview,

        sourceReference:
          `${fileName}, page ${pageNumber}`,
      });

      const page = await pdf.getPage(pageNumber);
      page.cleanup();
    }

    const scannedPages = pages
      .filter(p => p.classification === "scanned")
      .map(p => p.pageNumber);

    const mixedPages = pages
      .filter(p => p.classification === "mixed")
      .map(p => p.pageNumber);

    const insufficientTextPages = pages
      .filter(
        p => p.classification === "insufficient_text"
      )
      .map(p => p.pageNumber);

    const visualReviewPages = pages
      .filter(p => p.requiresVisualReview)
      .map(p => p.pageNumber);

    if (scannedPages.length > 0) {
      warnings.push(
        `${scannedPages.length} page(s) appear ` +
        "to be scanned and require visual review."
      );
    }

    if (mixedPages.length > 0) {
      warnings.push(
        `${mixedPages.length} page(s) contain ` +
        "both text and substantial image content."
      );
    }

    if (insufficientTextPages.length > 0) {
      warnings.push(
        `${insufficientTextPages.length} page(s) ` +
        "contain insufficient visible text."
      );
    }

    if (visualReviewPages.length > 0) {
      warnings.push(
        "Text extraction may omit diagrams, " +
        "equations, tables and handwritten content."
      );
    }

    return {
      documentId,
      fileName,
      mimeType: "application/pdf",
      sizeBytes: bytes.length,

      totalPages,
      processedPageCount,

      unprocessedPageCount:
        totalPages - processedPageCount,

      fullyProcessed:
        processedPageCount === totalPages,

      totalCharacters: pages.reduce(
        (sum, page) =>
          sum + page.characterCount,
        0
      ),

      digitalTextPageCount: pages.filter(
        p => p.classification === "digital_text"
      ).length,

      scannedPages,
      mixedPages,
      insufficientTextPages,
      visualReviewPages,

      pages,
      warnings,

      extractionMethod: "unpdf-local",

      limitations: [
        "Page classifications are heuristics.",
        "Extracted text may contain errors.",
        "Visual content has not been interpreted.",
        "Document authenticity has not been verified.",
        "Extraction does not establish factual accuracy.",
      ],
    };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
