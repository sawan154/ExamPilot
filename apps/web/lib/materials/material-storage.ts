import * as cloud from "./cloud-materials";
﻿import type {
  MaterialRecord,
  MaterialCategory,
} from "./material-types";

const DATABASE_NAME = "exam-pilot-materials";
const DATABASE_VERSION = 1;
const STORE_NAME = "documents";

export interface StoredMaterial extends MaterialRecord {
  documentId: string;
  originalFile: Blob;
  originalFileName: string;
  originalMimeType: string;
  originalLastModified: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(
        new Error("IndexedDB is unavailable."),
      );
      return;
    }

    const request = indexedDB.open(
      DATABASE_NAME,
      DATABASE_VERSION,
    );

    request.onupgradeneeded = () => {
      const database = request.result;

      if (
        !database.objectStoreNames.contains(
          STORE_NAME,
        )
      ) {
        database.createObjectStore(
          STORE_NAME,
          {
            keyPath: "documentId",
          },
        );
      }
    };

    request.onsuccess = () => {
      const database = request.result;

      database.onversionchange = () => {
        database.close();
      };

      resolve(database);
    };

    request.onerror = () =>
      reject(
        request.error ??
          new Error("Database could not be opened."),
      );

    request.onblocked = () =>
      reject(
        new Error(
          "Database upgrade blocked by another tab.",
        ),
      );
  });
}

function waitForTransaction(
  transaction: IDBTransaction,
): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();

    transaction.onerror = () =>
      reject(
        transaction.error ??
          new Error("Database transaction failed."),
      );

    transaction.onabort = () =>
      reject(
        transaction.error ??
          new Error("Database transaction aborted."),
      );
  });
}

export async function listStoredMaterials(ids?: string[], limit = Infinity):
  Promise<StoredMaterial[]> {
  const owner = cloud.materialOwner();
  if (owner) return cloud.originals(owner, ids, limit);

  const database = await openDatabase();

  try {
    const records = await new Promise<StoredMaterial[]>(
      (resolve, reject) => {
        const transaction =
          database.transaction(
            STORE_NAME,
            "readonly",
          );

        const request = transaction
          .objectStore(STORE_NAME)
          .getAll();

        request.onsuccess = () =>
          resolve(
            request.result as StoredMaterial[],
          );

        request.onerror = () =>
          reject(request.error);

        transaction.onabort = () =>
          reject(transaction.error);
      },
    );

    return records.sort(
      (a, b) =>
        Date.parse(a.addedAt) -
        Date.parse(b.addedAt),
    );
  } finally {
    database.close();
  }
}

export async function saveStoredMaterial(
  record: MaterialRecord,
  file: File,
): Promise<void> {
  if (cloud.materialOwner()) throw Error("Use the private upload flow.");
  const database = await openDatabase();

  try {
    const transaction =
      database.transaction(
        STORE_NAME,
        "readwrite",
      );

    const completion =
      waitForTransaction(transaction);

    const stored: StoredMaterial = {
      ...record,

      documentId:
        record.inspection.document.documentId,

      originalFile: file,

      originalFileName: file.name,

      originalMimeType: file.type,

      originalLastModified: file.lastModified,
    };

    transaction
      .objectStore(STORE_NAME)
      .add(stored);

    await completion;

  } finally {
    database.close();
  }
}

export async function deleteStoredMaterial(
  documentId: string,
): Promise<void> {
  const owner = cloud.materialOwner();
  if (owner) return cloud.remove(owner, documentId);
  const database = await openDatabase();

  try {
    const transaction =
      database.transaction(
        STORE_NAME,
        "readwrite",
      );

    const completion =
      waitForTransaction(transaction);

    transaction
      .objectStore(STORE_NAME)
      .delete(documentId);

    await completion;

  } finally {
    database.close();
  }
}

export async function updateStoredCategory(
  documentId: string,
  category: MaterialCategory,
): Promise<void> {
  const owner = cloud.materialOwner();
  if (owner) return cloud.categorize(owner, documentId, category);
  const database = await openDatabase();

  try {
    const transaction =
      database.transaction(
        STORE_NAME,
        "readwrite",
      );

    const completion =
      waitForTransaction(transaction);

    const store =
      transaction.objectStore(STORE_NAME);

    const request = store.get(documentId);

    request.onsuccess = () => {
      const record =
        request.result as StoredMaterial | undefined;

      if (!record) {
        transaction.abort();
        return;
      }

      store.put({
        ...record,
        category,
      });
    };

    await completion;

  } finally {
    database.close();
  }
}

export async function getOriginalMaterial(
  documentId: string,
): Promise<File | null> {
  const owner = cloud.materialOwner();
  if (owner) {
    const [row] = await cloud.originals(owner, [documentId]);
    return row ? new File([row.originalFile],row.originalFileName,
      {type:row.originalMimeType,lastModified:row.originalLastModified}) : null;
  }
  const database = await openDatabase();

  try {
    const record =
      await new Promise<StoredMaterial | undefined>(
        (resolve, reject) => {
          const transaction =
            database.transaction(
              STORE_NAME,
              "readonly",
            );

          const request = transaction
            .objectStore(STORE_NAME)
            .get(documentId);

          request.onsuccess = () =>
            resolve(request.result);

          request.onerror = () =>
            reject(request.error);

          transaction.onabort = () =>
            reject(transaction.error);
        },
      );

    if (!record) return null;

    return new File(
      [record.originalFile],
      record.originalFileName,
      {
        type: record.originalMimeType,
        lastModified:
          record.originalLastModified,
      },
    );

  } finally {
    database.close();
  }
}

export async function materialReports(): Promise<MaterialRecord[]> {
  const owner = cloud.materialOwner();
  return owner ? cloud.reports(owner) : listStoredMaterials();
}

export async function inspectAndSave(file: File, category: MaterialCategory, known: Set<string>) {
  const owner = cloud.materialOwner();
  if (owner) return cloud.upload(owner,file,category,known);
  const inspection = await cloud.inspectGuest(file);
  if (known.has(inspection.document.documentId)) throw Error("Duplicate content skipped.");
  const record = { inspection, category, addedAt:new Date().toISOString() };
  await saveStoredMaterial(record,file);
  return record;
}
