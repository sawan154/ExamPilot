import { defineState } from "eve/context";

import {
  createEmptyDocumentRegistry,
  registerDocument,
  type DocumentRegistry,
  type RegisteredDocument,
} from "./document-registry.ts";

export const documentState =
  defineState<DocumentRegistry>(
    "exam-pilot.documents.v1",
    () => createEmptyDocumentRegistry(),
  );

export function rememberDocument(
  document: Omit<
    RegisteredDocument,
    "registeredAt"
  >,
): void {
  documentState.update(current =>
    registerDocument(current, document)
  );
}