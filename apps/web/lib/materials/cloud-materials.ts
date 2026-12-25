import { createBrowserClient } from "@supabase/ssr";
import { currentWorkspace } from "../exam-pilot/profile-workspace";
import { materialCategories, type MaterialCategory, type MaterialInspection, type MaterialRecord } from "./material-types";
import type { StoredMaterial } from "./material-storage";

const bucket = "exam-pilot-materials";
const table = "material_reports";
const formats: Record<string,string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
};
export const materialOwner = () => currentWorkspace().owner;
function verify(owner: string) {
  if (owner !== materialOwner()) throw Error("Account changed. Refresh Materials.");
}
async function connect(owner: string) {
  verify(owner);
  const db = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const {data,error} = await db.auth.getSession();
  if (error || !data.session || data.session.user.id !== owner) throw Error("Sign in again to access materials.");
  return { db, files: db.storage.from(bucket), token: data.session.access_token };
}
type Row = {
  document_id: string; object_key: string; file_name: string; mime_type: string;
  size_bytes: number; modified: number; added_at: string; category: MaterialCategory; inspection: MaterialInspection;
};
async function rows(owner: string, ids?: string[]) {
  const {db} = await connect(owner);
  let query = db.from(table).select("*").eq("user_id", owner).order("added_at");
  if (ids) query = query.in("document_id",ids);
  const {data,error} = await query;
  verify(owner);
  if (error || !data) throw Error("Cannot load private reports. Check your connection and database setup.");
  const result = data as Row[];
  for (const row of result) {
    if (!row.inspection?.ok || row.document_id !== row.inspection.document?.documentId ||
        !materialCategories.includes(row.category) || !/^[a-f0-9-]{36}\.(pdf|jpe?g|webp|png)$/.test(row.object_key))
      throw Error("Invalid material report.");
  }
  return result;
}
export async function reports(owner: string): Promise<MaterialRecord[]> {
  return (await rows(owner)).map(r => ({inspection:r.inspection, category:r.category, addedAt:r.added_at}));
}
export async function originals(owner:string, ids?:string[], limit=Infinity):Promise<StoredMaterial[]> {
  const list = await rows(owner,ids);
  if (list.reduce((n,r)=>n+r.size_bytes,0)>limit) throw Error("Selection exceeds the analysis size limit.");
  const {files} = await connect(owner);
  const result: StoredMaterial[] = [];
  for (const row of list) {
    const {data,error} = await files.download(owner+"/"+row.object_key);
    verify(owner);
    if (error || !data || data.size !== row.size_bytes) throw Error("Could not download the original. Refresh Materials.");
    result.push({
      documentId: row.document_id, inspection: row.inspection, category: row.category, addedAt: row.added_at,
      originalFile: data, originalFileName: row.file_name, originalMimeType: row.mime_type, originalLastModified: row.modified,
    });
  }
  return result;
}
export async function categorize(owner:string, id:string, category:MaterialCategory) {
  const {db}=await connect(owner);
  const {error}=await db.from(table).update({category}).eq("user_id",owner).eq("document_id",id).select("document_id").single();
  if(error)throw Error("Category change failed. Refresh Materials.");
  verify(owner);
}
export async function remove(owner:string,id:string) {
  const [row]=await rows(owner,[id]);
  if (!row) return;
  const {db,files}=await connect(owner);
  const removed=await files.remove([owner+"/"+row.object_key]);
  if (removed.error) throw Error("Could not remove the private file. Retry deletion.");
  const {error}=await db.from(table).delete().eq("user_id",owner).eq("object_key",row.object_key);
  if (error) throw Error("File removed. Retry deletion to clear its report.");
  verify(owner);
}
async function inspect(options: RequestInit): Promise<MaterialInspection> {
  const response = await fetch("/api/materials/inspect",{...options,method:"POST"});
  if (response.status === 413) throw Error("The upload exceeds the server limit. Sign in or use a smaller file.");
  const data=await response.json();
  if(!response.ok || data.ok!==true || !data.document?.documentId) throw Error(data.error || "Inspection failed.");
  return data;
}
export async function inspectGuest(file:File) {
  const form=new FormData();
  form.append("file",file);
  return inspect({body:form});
}
export async function upload(owner:string,file:File,category:MaterialCategory,known:Set<string>):Promise<MaterialRecord> {
  const ext=file.name.split(".").pop()?.toLowerCase() ?? "";
  if(!Object.hasOwn(formats,ext))throw Error("Unsupported file type.");
  const mime=formats[ext];
  const objectKey=crypto.randomUUID()+"."+ext;
  const path=owner+"/"+objectKey;
  const {db,files,token}=await connect(owner);
  const sent=await files.upload(path,file.slice(0,file.size,mime),{contentType:mime,upsert:false,cacheControl:"0"});
  if(sent.error)throw Error("Private upload failed. Check file size, storage and connection.");
  let uncertain=false;
  try {
    verify(owner);
    const inspection=await inspect({
      headers:{"Content-Type":"application/json", Authorization:"Bearer "+token},
      body:JSON.stringify({objectKey,fileName:file.name}),
    });
    const id=inspection.document.documentId;
    if(known.has(id))throw Error("Duplicate content skipped.");
    verify(owner);
    const addedAt=new Date().toISOString();
    uncertain=true;
    const {error}=await db.from(table).insert({
      user_id:owner, document_id:id, object_key:objectKey, file_name:file.name, mime_type:mime,
      size_bytes:file.size, modified:file.lastModified, category, inspection, added_at:addedAt,
    });
    if(error) {
      uncertain=!error.code || !/^[0-9A-Z]{5}$/.test(error.code);
      if(error.code==="23505")throw Error("Duplicate content skipped.");
      throw Error("Report save failed. Refresh Materials.");
    }
    verify(owner);
    return {inspection,category,addedAt};
  } catch (cause) {
    if(uncertain) {
      const check=await db.from(table).select("document_id").eq("user_id",owner).eq("object_key",objectKey).maybeSingle();
      if(check.error || check.data) throw Error("Upload status uncertain. Refresh Materials before retrying.");
    }
    const cleanup=await files.remove([path]);
    if(cleanup.error)throw Error("Upload interrupted. A private file may require cleanup.");
    throw cause;
  }
}
