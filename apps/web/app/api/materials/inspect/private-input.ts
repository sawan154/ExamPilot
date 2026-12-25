import { createClient } from "@supabase/supabase-js";

export async function privateInput(request: Request): Promise<File | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!url || !key?.startsWith("sb_publishable_") || !token) return null;
  const payload = await request.json();
  const objectKey = payload?.objectKey;
  const fileName = payload?.fileName;
  if (typeof objectKey !== "string" || !/^[a-f0-9-]{36}\.(pdf|jpe?g|webp|png)$/.test(objectKey)
    || typeof fileName !== "string" || fileName.length>512 || /[\/\\\u0000-\u001f]/.test(fileName)
    || !fileName.toLowerCase().endsWith(objectKey.slice(36))) return null;
  const db = createClient(url,key,{
    global: {headers:{Authorization:"Bearer "+token}},
    auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false},
  });
  const {data:{user},error}=await db.auth.getUser(token);
  if(error || !user)return null;
  const object=await db.storage.from("exam-pilot-materials").download(user.id+"/"+objectKey);
  if(object.error || !object.data)return null;
  return new File([object.data],fileName,{type:object.data.type});
}
