export interface InspectionMetadata {
  processingMode: "local";
  aiUsed: false;
  inspectedAt: string;
  academicAnalysisComplete: false;
  evidencePersisted: false;
}

export interface PdfPage {
  pageNumber: number;
  text: string;
  characterCount: number;
  classification: string;
  requiresVisualReview: boolean;
  sourceReference: string;
  textTruncated: boolean;
}

export interface PdfInspection {
  ok: true;
  kind: "pdf";

  document: {
    documentId: string;
    fileName: string;
    sizeBytes: number;
    totalPages: number;
    processedPageCount: number;
    unprocessedPageCount: number;
    fullyProcessed: boolean;
    totalCharacters: number;
    digitalTextPageCount: number;
    scannedPages: number[];
    mixedPages: number[];
    insufficientTextPages: number[];
    visualReviewPages: number[];
    pages: PdfPage[];
    warnings: string[];
    limitations: string[];
  };

  metadata: InspectionMetadata;
}

export interface ImageInspection {
  ok: true;
  kind: "image";

  document: {
    documentId: string;
    fileName: string;
    originalFormat: string;
    originalSizeBytes: number;
    width: number;
    height: number;

    metrics: {
      brightness: number;
      contrast: number;
      laplacianVariance: number;
    };

    quality: {
      flags: string[];
      qualityStatus: string;
      readabilityStatus: string;
      requiresVisualReview: boolean;
    };

    limitations: string[];
  };

  previewDataUrl: string;

  metadata: InspectionMetadata;
}

export type MaterialInspection =
  | PdfInspection
  | ImageInspection;

export type MaterialCategory =
  | "Official syllabus"
  | "Past examination paper"
  | "Teacher material"
  | "Student notes"
  | "Other";

export interface MaterialRecord {
  inspection: MaterialInspection;
  category: MaterialCategory;
  addedAt: string;
}

export const materialCategories: MaterialCategory[] = [
  "Official syllabus",
  "Past examination paper",
  "Teacher material",
  "Student notes",
  "Other",
];
