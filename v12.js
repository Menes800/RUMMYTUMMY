/* V12 Ultimate — local archive, training and progression. No external service. */
(function(root){"use strict";
const R=root.RummyRules,A=root.RummyAI,V=root.RummyV11;
const clone=x=>JSON.parse(JSON.stringify(x)),levels=["easy","normal","hard","expert","master","grandmaster"];
const colors=["blue","red","black","orange"],validId=x=>typeof x==="string"&&x.length>0&&x.length<=150;
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function deck(){const out=[];for(const color of colors)for(let c=0;c<2;c++)for(let value=1;value<=13;value++)out.push({id:out.length,color,value,jokerAs:null});for(let c=0;c<2;c++)out.push({id:out.length,color:"joker",value:0,jokerAs:null});return out}
function shuffle(a,random){for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function validPosition(p){
 if(!p||typeof p.opened!=="boolean"||!Array.isArray(p.hand)||!Array.isArray(p.groups)||p.groups.length>36||p.hand.length>106)return false;
 if(!Number.isInteger(p.opening)||p.opening<0||p.opening>100)return false;
 if(!p.groups.every(g=>g&&Number.isInteger(g.id)&&g.id>=0&&g.id<=1000000&&Array.isArray(g.tiles)&&R.meldCheck(g.tiles))||new Set(p.groups.map(g=>g.id)).size!==p.groups.length)return false;
 const all=p.hand.concat(p.groups.flatMap(g=>g.tiles)),canonical=deck();return all.length<=106&&new Set(all.map(t=>t?.id)).size===all.length&&all.every(t=>t&&canonical[t.id]?.color===t.color&&canonical[t.id]?.value===t.value&&(t.jokerAs==null||t.color==="joker"&&colors.includes(t.jokerAs.color)&&Number.isInteger(t.jokerAs.value)&&t.jokerAs.value>=1&&t.jokerAs.value<=13))
}
function adaptive(matches,base){
 const i=Math.max(0,levels.indexOf(base)),rows=(matches||[]).filter(m=>m&&m.mode==="classic"&&m.adaptive===true&&typeof m.win==="boolean").slice(0,12);
 if(rows.length<5)return levels[i];const ratio=rows.filter(m=>m.win).length/rows.length;
 const last=levels.indexOf(rows[0].difficulty),anchor=last>=0?last:i;return levels[Math.max(0,Math.min(5,anchor+(ratio>=.67?1:ratio<=.25?-1:0)))]
}
function objectives(date){const n=hash(date);return [{id:"play",name:"Spill "+(2+n%2)+" kamper",target:2+n%2,key:"games"},{id:"win",name:"Vinn én kamp",target:1,key:"wins"},{id:"tiles",name:"Legg ut "+(20+n%3*5)+" brikker",target:20+n%3*5,key:"tiles"}]}
function daily(matches,date){const rows=(matches||[]).filter(m=>m.date===date);const count={games:rows.length,wins:rows.filter(m=>m.win).length,tiles:rows.reduce((n,m)=>n+(Number(m.tiles)||0),0)};return objectives(date).map(x=>({...x,value:Math.min(x.target,count[x.key])}))}
function season(matches,month){const rows=(matches||[]).filter(m=>typeof m.date==="string"&&m.date.startsWith(month)),points=rows.reduce((n,m)=>n+(Number(m.xp)||0),0);return {points,tiers:Array.from({length:12},(_,i)=>({name:["Startmerke","Grønn spiller","Taktiker","Jokermerke","Bordstrateg","Rivalmerke","Sølvstjerne","Rekkemester","Gullstjerne","Ligamerke","Stormestermerke","Sesonglegende"][i],target:(i+1)*100,unlocked:points>=(i+1)*100}))}}
function progression(profile){const l=1+Math.floor(Math.max(0,profile.xp||0)/200);return {level:l,chapter:Math.min(10,Math.ceil(l/10)),goal:Math.min(100,Math.ceil(l/10)*10),title:["Nykommer","Bordspiller","Strateg","Taktiker","Jokermester","Rivalmester","Ligamester","Bordlegende","Stormester","Ultimate"][Math.min(9,Math.floor((l-1)/10))]}}
function trainingCandidate(e){const r=e?.review,p=e?.before;return e?.kind==="human"&&r&&Number.isInteger(r.available)&&r.available>r.played&&validPosition(p)&&r.available<=p.hand.length?{position:clone(p),target:r.available,turn:r.turn,matchId:e.matchId,examples:r.examples||[]}:null}
function csv(rows,columns){const esc=x=>{let s=x==null?"":typeof x==="object"?JSON.stringify(x):String(x);if(typeof x!=="number"&&/^[=+@\t\r\n-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};return "\uFEFF"+[columns.map(c=>esc(c[0])).join(";"),...rows.map(r=>columns.map(c=>esc(r[c[1]])).join(";"))].join("\r\n")}
function validMatch(m){return m&&validId(m.id)&&typeof m.date==="string"&&typeof m.mode==="string"&&["active","completed"].includes(m.status)}
function validEvent(e){return e&&validId(e.id)&&validId(e.matchId)&&Number.isInteger(e.seq)&&e.seq>=0&&["start","human","bot","end","other"].includes(e.kind)&&typeof e.message==="string"&&(!e.before||validPosition(e.before))&&(!e.after||validPosition(e.after))}
function validateArchive(a){if(!a||a.format!=="RUMMYTUMMY-ARCHIVE"||a.version!==1||!Array.isArray(a.matches)||!Array.isArray(a.events)||a.matches.length>50000||a.events.length>250000||!a.matches.every(validMatch)||!a.events.every(validEvent))throw Error("Ugyldig V12-dataarkiv.");return {matches:a.matches,events:a.events}}
/* IndexedDB is append/upsert by stable match and event identifiers. Keep failed writes
   in memory for export and show the error; do not silently pretend they were saved. */
function archive(){
 let dbPromise=null,tail=Promise.resolve(),error="",pending=new Map();
 const open=()=>dbPromise||(dbPromise=new Promise((resolve,reject)=>{if(!root.indexedDB){reject(Error("IndexedDB er utilgjengelig"));return}const req=root.indexedDB.open("RummyTummyArchive",1);req.onupgradeneeded=()=>{const db=req.result;db.createObjectStore("matches",{keyPath:"id"});const ev=db.createObjectStore("events",{keyPath:"id"});ev.createIndex("matchId","matchId")};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error("Databasefeil"));req.onblocked=()=>reject(Error("Databasen er låst av en annen fane"))}));
 function put(store,value){const copy=clone(value),key=store+":"+copy.id;pending.set(key,{store,value:copy});tail=tail.then(async()=>{try{const db=await open();await new Promise((resolve,reject)=>{const tx=db.transaction(store,"readwrite");tx.objectStore(store).put(copy);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error("Lagring feilet"));tx.onabort=()=>reject(tx.error||Error("Lagring avbrutt"))});if(pending.get(key)?.value===copy)pending.delete(key);if(!pending.size)error=""}catch(e){error=e.message||"Lagring feilet"}});return tail}
 async function all(store){await tail;let rows=[];try{const db=await open();rows=await new Promise((resolve,reject)=>{const tx=db.transaction(store,"readonly"),q=tx.objectStore(store).getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})}catch(e){error=e.message||"Lesing feilet"}const map=new Map(rows.map(x=>[x.id,x]));for(const {store:s,value} of pending.values())if(s===store)map.set(value.id,value);return [...map.values()]}
 async function data(){const matches=await all("matches"),events=await all("events");return {format:"RUMMYTUMMY-ARCHIVE",version:1,exportedAt:new Date().toISOString(),matches:matches.sort((a,b)=>b.date.localeCompare(a.date)),events:events.sort((a,b)=>a.matchId.localeCompare(b.matchId)||a.seq-b.seq)}}
 async function merge(a){const clean=validateArchive(a);await tail;const db=await open();await new Promise((resolve,reject)=>{const tx=db.transaction(["matches","events"],"readwrite");for(const name of ["matches","events"]){const store=tx.objectStore(name);for(const row of clean[name]){const request=store.get(row.id);request.onsuccess=()=>{if(!request.result)store.put(row)}}}tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error("Import feilet"));tx.onabort=()=>reject(tx.error||Error("Import avbrutt"))});return clean.matches.length}
 return {put,data,merge,status:()=>({error,pending:pending.size})}
}
/* Isolated spectator session: only public table, counts and move descriptions exposed. */
function spectator(seed,count=4){const random=rng(seed),stock=shuffle(deck(),random),players=Array.from({length:Math.max(2,Math.min(4,count))},(_,i)=>({name:["Victor","Sara","Olivia","Jonas"][i],style:["flex","safe","joker","bold"][i],hand:stock.splice(0,14),opened:false}));let board=[],current=0,next=0,turn=0,passes=0,done=false,message="Kampen er klar.";
 const view=()=>({board:clone(board),players:players.map(p=>({name:p.name,count:p.hand.length,opened:p.opened})),stock:stock.length,turn,done,message});
 function step(){if(done)return view();const p=players[current],before=p.hand.length;if(!p.opened){const m=R.openingMelds(p.hand,R.findMelds(p.hand,400),30)||[];if(m.length){for(const x of m){const g={id:next++,tiles:x.tiles.map(clone)};R.stampGroup(g);board.push(g)}p.hand=R.removeTiles(p.hand,m);p.opened=true}}else{const plan=V.jointPlan(p.hand,board,p.style,players.some(q=>q!==p&&q.hand.length<=4),"expert");if(plan.hand.length<p.hand.length){p.hand=plan.hand;board=plan.board;for(const x of plan.melds)board.push({id:next++,tiles:x.tiles})}}
 const n=before-p.hand.length;turn++;if(n){message=p.name+" la ut "+n+" brikker.";passes=0}else if(stock.length){p.hand.push(stock.pop());message=p.name+" trakk en brikke.";passes=0}else{message=p.name+" passet.";passes++}
 if(!p.hand.length){done=true;message=p.name+" vant."}else if(passes>=players.length||turn>=400){done=true;const best=players.slice().sort((a,b)=>a.hand.reduce((n,t)=>n+(t.color==="joker"?30:t.value),0)-b.hand.reduce((n,t)=>n+(t.color==="joker"?30:t.value),0))[0];message=best.name+" hadde lavest håndverdi."}current=(current+1)%players.length;return view()}
 return {view,step}
}
root.RummyV12=Object.freeze({deck,hash,validPosition,adaptive,daily,season,progression,trainingCandidate,csv,validateArchive,archive,spectator});
})(globalThis);
