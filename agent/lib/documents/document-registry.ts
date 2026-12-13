import { z } from "zod";

export const registeredDocumentSchema = z.object({
  documentId: z.string().regex(/^[a-f0-9]{64}$/),

  fileName: z.string().min(1),

  kind: z.enum(["pdf", "image"]),

  sizeBytes: z.number().int().positive(),

  totalPages: z.number().int().positive(),

  processedPages: z.array(
    z.number().int().positive()
  ),

  registeredAt: z.iso.datetime(),
}).superRefine((document, ctx) => {
  if (
    document.processedPages.some(
      page => page > document.totalPages
    )
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["processedPages"],
      message: "Processed page exceeds document length.",
    });
  }

  if (
    document.kind === "image" &&
    document.totalPages !== 1
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["totalPages"],
      message: "An image must have exactly one page.",
    });
  }
});

export const documentRegistrySchema = z.object({
  version: z.literal(1),
  documents: z.array(registeredDocumentSchema),
});

export type RegisteredDocument =
  z.infer<typeof registeredDocumentSchema>;

export type DocumentRegistry =
  z.infer<typeof documentRegistrySchema>;

export function createEmptyDocumentRegistry():
  DocumentRegistry {
  return {
    version: 1,
    documents: [],
  };
}

export function registerDocument(
  registry: DocumentRegistry,
  input: Omit<RegisteredDocument, "registeredAt">,
): DocumentRegistry {
  const document = registeredDocumentSchema.parse({
    ...input,
    processedPages: [
      ...new Set(input.processedPages),
    ].sort((a, b) => a - b),
    registeredAt: new Date().toISOString(),
  });

  const existing = registry.documents.find(
    item => item.documentId === document.documentId
  );

  if (existing) {
    if (
      existing.kind !== document.kind ||
      existing.totalPages !== document.totalPages ||
      existing.sizeBytes !== document.sizeBytes
    ) {
      throw new Error(
        "Conflicting metadata for existing document."
      );
    }

    return {
      ...registry,
      documents: registry.documents.map(item =>
        item.documentId === document.documentId
          ? {
              ...item,
              processedPages: [
                ...new Set([
                  ...item.processedPages,
                  ...document.processedPages,
                ]),
              ].sort((a, b) => a - b),
            }
          : item
      ),
    };
  }

  if (registry.documents.length >= 200) {
    throw new Error(
      "Session document registry limit exceeded."
    );
  }

  return {
    ...registry,
    documents: [
      ...registry.documents,
      document,
    ],
  };
}

export function findRegisteredDocument(
  registry: DocumentRegistry,
  documentId: string,
): RegisteredDocument | undefined {
  return registry.documents.find(
    document => document.documentId === documentId
  );
}