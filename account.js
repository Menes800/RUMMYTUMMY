/* V13: optional accounts; no network calls for guest play. Public project key only.
   Auth tokens are never included in saves or exported archives. */
(function(root){"use strict";
const URL="https://rtgqblknmgxtrdsfqkbx.supabase.co",KEY="sb_publishable_z4yBL3SvxHLCb3MNibB0jA_qalLdgzh",HOME="https://menes800.github.io/RUMMYTUMMY/";
const activeKey="rummy13.active",uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const read=(key,fallback=null)=>{try{return JSON.parse(root.localStorage.getItem(key))??fallback}catch{return fallback}};
function scope(){const s=read(activeKey);return uuid(s)?s:"guest"}
function localKey(key,id){return uuid(id)?"rummy13.user."+id+"."+key:key}
function dbName(id){return uuid(id)?"RummyTummyArchive-"+id:"RummyTummyArchive"}
function select(id){if(id!=="guest"&&!uuid(id))throw Error("Ugyldig konto");root.localStorage.setItem(activeKey,JSON.stringify(id))}
const tokenKey=id=>localKey("session",id),metaKey=id=>localKey("cloud-meta",id);
function meta(id){const m=read(metaKey(id),{});return {revision:Number.isSafeInteger(m.revision)&&m.revision>0?m.revision:null,dirty:m.dirty!==false,last:typeof m.last==="string"?m.last:null,stamp:typeof m.stamp==="string"?m.stamp:""}}
function writeMeta(id,m){root.localStorage.setItem(metaKey(id),JSON.stringify(m))}
function mark(id){if(uuid(id)){const m=meta(id);writeMeta(id,{...m,dirty:true,stamp:String(Date.now())+"-"+Math.random().toString(36).slice(2)})}}
function decision(m,remote,action="auto"){if(action==="pull")return remote?"pull":"missing";if(!remote)return m.revision===null||action==="push"?"insert":"conflict";if(action==="push")return "update";if(m.revision!==remote.revision)return "conflict";return m.dirty?"update":"clean"}
function errorText(e){return e?.code==="email_address_not_authorized"?"Registrering med denne e-postadressen er ikke tilgjengelig ennå. Bruk gjestemodus gratis.":e?.status===401?"Logg inn på nytt for å synkronisere.":e?.status===429?"For mange forespørsler. Prøv igjen senere.":e?.name==="AbortError"?"Tilkoblingen tok for lang tid. Lokale data beholdes.":String(e?.message||"Tilkobling mislyktes.").slice(0,220)}
async function request(path,{method="GET",body,token,prefer}={}){
 if(!root.navigator?.onLine)throw Error("Offline – lokale data beholdes.");
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
 try{const headers={apikey:KEY,Accept:"application/json"};if(token)headers.Authorization="Bearer "+token;if(body!==undefined)headers["Content-Type"]="application/json";if(prefer)headers.Prefer=prefer;
 const res=await root.fetch(URL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:ctrl.signal,cache:"no-store",credentials:"omit"});const raw=await res.text();let data=null;try{data=raw?JSON.parse(raw):null}catch{}
 if(!res.ok){const e=Error(typeof data?.msg==="string"?data.msg:typeof data?.message==="string"?data.message:typeof data?.error_description==="string"?data.error_description:"Tjenesten svarte "+res.status);e.status=res.status;e.code=data?.error_code||data?.code;throw e}return data;
 }finally{clearTimeout(timer)}
}
function sessionFrom(data){const id=data?.user?.id;if(!uuid(id)||typeof data.access_token!=="string"||typeof data.refresh_token!=="string")throw Error("Innloggingen ga ingen gyldig økt.");return {id,email:String(data.user.email||""),access:data.access_token,refresh:data.refresh_token,expires:Date.now()+Math.max(30,Number(data.expires_in)||3600)*1000}}
function persist(s){root.localStorage.setItem(tokenKey(s.id),JSON.stringify(s));return s}
function normalizeUsername(input){const u=String(input||"").trim().toLowerCase();if(!/^[a-z0-9_]{3,24}$/.test(u))throw Error("Brukernavn må ha 3–24 tegn: a–z, 0–9 eller _.");return u}
function loginAddress(input){const raw=String(input||"").trim();return raw.includes("@")?raw:normalizeUsername(raw)+"@accounts.rummytummy.invalid"}
function recoveryCode(){const bytes=root.crypto.getRandomValues(new Uint8Array(16));return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("").match(/.{4}/g).join("-")}
function validNewPassword(p){return typeof p==="string"&&p.length>=12&&new TextEncoder().encode(p).length<=72}
async function login(identifier,password){const email=loginAddress(identifier);const s=sessionFrom(await request("/auth/v1/token?grant_type=password",{method:"POST",body:{email,password}}));const u=await request("/auth/v1/user",{token:s.access});if(u?.id!==s.id)throw Error("Kunne ikke bekrefte kontoen.");return persist(s)}
async function simpleAccount(action,username,password,code){if(!validNewPassword(password))throw Error("Velg minst 12 tegn og maksimalt 72 UTF-8-byte.");return request("/functions/v1/rummy-simple-accounts",{method:"POST",body:{action,username:normalizeUsername(username),password,recoveryCode:code}})}
async function signup(username,password,code){return simpleAccount("signup",username,password,code)}
async function recover(username,password,code){return simpleAccount("recover",username,password,code)}
async function session(id){if(!uuid(id))throw Error("Logg inn først.");const run=async()=>{const s=read(tokenKey(id));if(!s||s.id!==id||!s.refresh||!s.access)throw Error("Logg inn på nytt. Dine lokale data er beholdt.");if(s.expires>Date.now()+90000)return s;
 const next=sessionFrom(await request("/auth/v1/token?grant_type=refresh_token",{method:"POST",body:{refresh_token:s.refresh}}));if(next.id!==id)throw Error("Kontoen stemmer ikke.");return persist(next)};
 return root.navigator?.locks?root.navigator.locks.request("rummy13-refresh-"+id,run):run()
}
async function logout(id){const s=read(tokenKey(id));let revoked=false;try{if(s?.access&&root.navigator?.onLine){await request("/auth/v1/logout?scope=local",{method:"POST",token:s.access});revoked=true}}catch{}finally{root.localStorage.removeItem(tokenKey(id))}return revoked}
function path(table,id,extra=""){return "/rest/v1/"+table+"?user_id=eq."+encodeURIComponent(id)+extra}
async function remoteSave(s){const rows=await request(path("player_saves",s.id,"&select=settings,career,game,revision,updated_at"),{token:s.access});return rows?.[0]||null}
async function uploadSave(s,data,remote){const body={settings:data["rummy16.settings"],career:data["rummy16.profile"],game:data["rummy16.game"]??null};let rows;
 if(remote){rows=await request(path("player_saves",s.id,"&revision=eq."+remote.revision),{method:"PATCH",body,token:s.access,prefer:"return=representation"})}
 else rows=await request("/rest/v1/player_saves",{method:"POST",body:{user_id:s.id,...body},token:s.access,prefer:"return=representation"});
 if(!Array.isArray(rows)||rows.length!==1||!Number.isSafeInteger(rows[0].revision))throw Error("Skydata ble endret samtidig. Velg på nytt, ingen lagring ble overskrevet.");
 return rows[0];
}
async function profile(s,name,avatar){await request("/rest/v1/player_profiles?on_conflict=user_id",{method:"POST",body:{user_id:s.id,display_name:String(name||"Spiller").trim().slice(0,24)||"Spiller",avatar:String(avatar||"initial").slice(0,100)},token:s.access,prefer:"resolution=merge-duplicates,return=minimal"})}
function matchRow(id,m){return {user_id:id,match_id:m.id,played_on:m.date,mode:m.mode,difficulty:m.difficulty||"normal",status:m.status,won:m.win??null,points:m.points??null,duration_seconds:m.seconds??null,turns:m.turns??null,tiles_played:m.tiles??null,draws:m.draws??null,payload:m}}
function eventRow(id,e){return {user_id:id,match_id:e.matchId,sequence:e.seq,kind:e.kind,occurred_at:e.at||new Date().toISOString(),payload:e}}
function archivePlan(local,remote){const rm=new Map(remote.matches.map(m=>[m.id,m])),re=new Set(remote.events.map(e=>e.id)),known=new Set([...rm.keys(),...local.matches.map(m=>m.id)]);return {newMatches:local.matches.filter(m=>!rm.has(m.id)),completed:local.matches.filter(m=>m.status==="completed"&&rm.get(m.id)?.status==="active"),events:local.events.filter(e=>known.has(e.matchId)&&!re.has(e.id))}}
async function fetchRows(s,table,order){let rows=[];for(let offset=0;offset<250000;offset+=500){const page=await request(path(table,s.id,"&select=payload&order="+order+"&limit=500&offset="+offset),{token:s.access});if(!Array.isArray(page))throw Error("Ugyldig arkivsvar.");rows.push(...page.map(x=>x.payload));if(page.length<500)return rows}throw Error("Arkivet er for stort for automatisk synkronisering.")}
async function archiveSync(s,local,db){const remote={format:"RUMMYTUMMY-ARCHIVE",version:1,matches:await fetchRows(s,"matches","match_id.asc"),events:await fetchRows(s,"match_events","match_id.asc,sequence.asc")};root.RummyV12.validateArchive(remote);const plan=archivePlan(local,remote);
 async function batch(table,rows,conflict){for(let i=0;i<rows.length;i+=30)await request("/rest/v1/"+table+"?on_conflict="+conflict,{method:"POST",body:rows.slice(i,i+30),token:s.access,prefer:"resolution=ignore-duplicates,return=minimal"})}
 await batch("matches",plan.newMatches.map(m=>matchRow(s.id,m)),"user_id,match_id");
 for(const m of plan.completed){const row=matchRow(s.id,m);delete row.user_id;delete row.match_id;await request(path("matches",s.id,"&match_id=eq."+encodeURIComponent(m.id)+"&status=eq.active"),{method:"PATCH",body:row,token:s.access,prefer:"return=minimal"})}
 await batch("match_events",plan.events.map(e=>eventRow(s.id,e)),"user_id,match_id,sequence");
 await db.merge(remote,true);return {matches:remote.matches.length+plan.newMatches.length,events:remote.events.length+plan.events.length}
}
root.RummyAccount=Object.freeze({uuid,scope,localKey,dbName,select,meta,writeMeta,mark,decision,errorText,normalizeUsername,loginAddress,recoveryCode,validNewPassword,login,signup,recover,session,logout,remoteSave,uploadSave,profile,archivePlan,archiveSync});
})(globalThis);
