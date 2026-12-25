import { readFileSync,existsSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import assert from "node:assert/strict";
const sibling = new URL("eve.ts",import.meta.url);
const path=existsSync(sibling)?sibling:new URL("../agent/channels/eve.ts",import.meta.url);
const source=readFileSync(path,"utf8").replace(/^import .*$/gm,"").replace("export default eveChannel","return eveChannel");
const js=stripTypeScriptTypes(source.replace("return eveChannel","const result = eveChannel"));
const app="http://127.0.0.1:3000";
const env={EXAM_PILOT_APP_ORIGIN:app,NEXT_PUBLIC_SUPABASE_URL:"https://example.invalid",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test",UPSTASH_REDIS_REST_URL:"local",UPSTASH_REDIS_REST_TOKEN:"test"};
const counts=new Map();
let down=false;
const Redis={fromEnv:()=>({async eval(_, [id]){
 if(down)throw Error("offline");
 const n=(counts.get(id)??0)+1;counts.set(id,n);return n;
}})};
const mock=(_url,_key,options)=>({
 auth:{
 async getSession(){return {data:{session:{access_token:options.cookies.getAll()[0].value}}}},
 async getUser(token){
   if(token==="bad")return {error:Error(),data:{user:null}};
   return {data:{user:{id:token,is_anonymous:token==="guest",email_confirmed_at:token==="pending"?null:"confirmed"}}};
 }
 }
});
const channel=Function("process","eveChannel","withAuthChallenges","createServerClient","Redis",js+";return result")({env},x=>x,x=>x,mock,Redis);
const check=(user,origin=app,method="POST")=>channel.auth[0](new Request(app+"/eve/v1/session",{method,headers:{origin,cookie:user?"sb-project-auth-token.0="+user:"",authorization:"Bearer retired-shared-token"}}));
assert.equal(channel.auth.length,1);
for(const id of [null,"guest","pending","bad"])assert.equal(await check(id),null);
assert.equal(await check("A","https://other.invalid"),null);
for(let i=0;i<30;i++)assert.equal((await check("A")).principalId,"A");
assert.equal(await check("A"),null);
assert.equal((await check("B")).principalId,"B");
assert.equal((await check("A",app,"GET")).principalId,"A");
assert.equal(await channel.sessionAccess(),false);
down=true;assert.equal(await check("B"),null);
console.log("PASS: simulated authentication, user separation, origin guard, quota, and Redis failure. Live Eve membership still requires two accounts.");
