// RUMMYTUMMY: public registration/recovery, with server-side authorization and rate limits.
// No external email is sent; synthetic addresses use the reserved .invalid TLD.
const ORIGIN="https://menes800.github.io";
const URL=Deno.env.get("SUPABASE_URL");
const ADMIN=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const PUBLIC="sb_publishable_z4yBL3SvxHLCb3MNibB0jA_qalLdgzh";
const CORS={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"apikey, content-type, authorization, x-client-info","Cache-Control":"no-store","Content-Type":"application/json"};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:CORS});
const username=x=>typeof x==="string"?x.trim().toLowerCase():"";
const alias=u=>u+"@accounts.rummytummy.invalid";
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,"0")).join("");
const code=x=>typeof x==="string"?x.replace(/[\s-]/g,"").toLowerCase():"";
const sha=async x=>hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(x)));
const passValid=p=>typeof p==="string"&&p.length>=12&&new TextEncoder().encode(p).length<=72;
async function admin(path,method="GET",body,prefer){
 const headers={apikey:ADMIN,Authorization:"Bearer "+ADMIN,"Content-Type":"application/json"};
 if(prefer)headers.Prefer=prefer;
 const res=await fetch(URL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 const raw=await res.text();let data=null;try{data=raw?JSON.parse(raw):null}catch{}
 return {ok:res.ok,status:res.status,data};
}
async function rate(action){const r=await admin("/rest/v1/rpc/rummy_auth_rate","POST",{p_action:action});if(!r.ok)throw Error("rate");return r.data===true}
const mapping="/rest/v1/rummy_username_accounts";
const validId=x=>typeof x==="string"&&/^[0-9a-f-]{36}$/i.test(x);
Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 if(origin&&origin!==ORIGIN)return reply(403,{message:"Ugyldig forespørsel."});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:CORS});
 if(req.method!=="POST")return reply(405,{message:"Bruk POST."});
 if(req.headers.get("apikey")!==PUBLIC)return reply(403,{message:"Ugyldig forespørsel."});
 if(!URL||!ADMIN)return reply(503,{message:"Kontotjenesten er utilgjengelig. Spill som gjest."});
 try{
  if(Number(req.headers.get("content-length")||0)>4096)return reply(413,{message:"For stor forespørsel."});
  const raw=await req.text();if(raw.length>4096)return reply(413,{message:"For stor forespørsel."});
  let b;try{b=JSON.parse(raw)}catch{return reply(400,{message:"Ugyldig forespørsel."})}
  const u=username(b?.username),p=b?.password,c=code(b?.recoveryCode),op=b?.action;
  if(!/^[a-z0-9_]{3,24}$/.test(u)||!passValid(p)||!/^[0-9a-f]{32}$/.test(c)||!["signup","recover"].includes(op))return reply(400,{message:"Bruk 3–24 tegn (a–z, 0–9, _), passord på minst 12 tegn og gyldig gjenopprettingskode."});
  if(op==="signup"){
   if(!await rate("signup_hour")||!await rate("signup_day"))return reply(429,{message:"Registreringsgrensen er nådd. Prøv senere eller spill gratis som gjest."});
   const digest=await sha(c);
   const found=await admin(mapping+"?username=eq."+encodeURIComponent(u)+"&select=user_id");
   if(!found.ok)throw Error("lookup");
   if(found.data?.length)return reply(409,{message:"Brukernavnet er opptatt. Velg et annet, eller logg inn."});
   const created=await admin("/auth/v1/admin/users","POST",{email:alias(u),password:p,email_confirm:true,app_metadata:{rummy_username_account:true}});
   if(!created.ok)return reply(created.status===429?429:409,{message:"Kunne ikke opprette kontoen. Velg et annet brukernavn eller prøv senere."});
   const uid=created.data?.id||created.data?.user?.id;
   if(!validId(uid))throw Error("invalid user response");
   const inserted=await admin(mapping,"POST",{username:u,user_id:uid,recovery_hash:digest},"return=minimal");
   if(!inserted.ok){
    // Remove only the user created by this request; never delete an existing account.
    await admin("/auth/v1/admin/users/"+uid,"DELETE");
    throw Error("mapping");
   }
   return reply(201,{ok:true,username:u});
  }
  if(!await rate("recover_hour"))return reply(429,{message:"Gjenopprettingsgrensen er nådd. Prøv senere."});
  const digest=await sha(c),found=await admin(mapping+"?username=eq."+encodeURIComponent(u)+"&recovery_hash=eq."+digest+"&select=user_id");
  if(!found.ok)throw Error("lookup");
  const uid=found.data?.[0]?.user_id;
  if(!validId(uid))return reply(400,{message:"Brukernavn eller gjenopprettingskode er feil."});
  const existing=await admin("/auth/v1/admin/users/"+uid);
  const user=existing.data?.user||existing.data;
  if(!existing.ok||user?.email!==alias(u)||user?.app_metadata?.rummy_username_account!==true)return reply(400,{message:"Brukernavn eller gjenopprettingskode er feil."});
  const updated=await admin("/auth/v1/admin/users/"+uid,"PUT",{password:p});
  if(!updated.ok)return reply(400,{message:"Passordet kunne ikke endres. Prøv et annet passord eller prøv senere."});
  return reply(200,{ok:true});
 }catch{return reply(503,{message:"Kontotjenesten er midlertidig utilgjengelig. Lokale spilldata beholdes."})}
});
