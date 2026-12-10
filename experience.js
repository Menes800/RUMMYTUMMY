/* V6 — screen fit, board change tracking, career milestones and AI personalities. */
(function(root){
"use strict";
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const defaults={autoFit:"on",boardSize:1,spacing:"normal",seats:"normal",colorStyle:"strong",animationSpeed:"normal",moveMarks:"on",keyboard:"on"};
function display(s){return {autoFit:s.autoFit==="off"?"off":"on",boardSize:clamp(Number(s.boardSize)||1,.8,1.4),spacing:["compact","normal","wide"].includes(s.spacing)?s.spacing:"normal",seats:["compact","normal","wide"].includes(s.seats)?s.seats:"normal",colorStyle:["strong","classic","maximum"].includes(s.colorStyle)?s.colorStyle:"strong",animationSpeed:["fast","normal","slow"].includes(s.animationSpeed)?s.animationSpeed:"normal",moveMarks:s.moveMarks==="off"?"off":"on",keyboard:s.keyboard==="off"?"off":"on"}}
function signature(g){return g.tiles.map(t=>t.id+":"+(t.jokerAs?t.jokerAs.color+t.jokerAs.value:"")).sort().join(",")}
function boardDelta(before,after){
 const old=new Map(before.map(g=>[g.id,signature(g)])),now=new Map(after.map(g=>[g.id,signature(g)]));
 const oldIds=new Set(before.flatMap(g=>g.tiles.map(t=>t.id)));
 const oldMembership=new Map();for(const g of before)for(const t of g.tiles)oldMembership.set(t.id,{group:g.id,sig:signature(g),joker:t.jokerAs?JSON.stringify(t.jokerAs):""});
 const newTiles=[],movedTiles=[],changedGroups=[];
 for(const g of after){const sig=now.get(g.id);if(old.get(g.id)!==sig)changedGroups.push(g.id);for(const t of g.tiles){if(!oldIds.has(t.id))newTiles.push(t.id);else {const prev=oldMembership.get(t.id);if((prev.group!==g.id&&prev.sig!==sig)||prev.joker!==(t.jokerAs?JSON.stringify(t.jokerAs):""))movedTiles.push(t.id)}}}
 return {newTiles,movedTiles,changedGroups,removedGroups:before.filter(g=>!now.has(g.id)).length};
}
function aggregateMoves(moves){const fresh=new Set(),moved=new Set(),groups=new Set();for(const m of moves){for(const id of m.newTiles)fresh.add(id);for(const id of m.movedTiles)moved.add(id);for(const id of m.changedGroups)groups.add(id)}return {fresh,moved,groups}}
function fitScale(fits,min=.58,max=1){if(fits(max))return {scale:max,overflow:false};if(!fits(min))return {scale:min,overflow:true};let lo=min,hi=max;for(let i=0;i<7;i++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid}const scale=Math.floor(lo*100)/100;return {scale:Math.max(min,scale),overflow:false}}
const milestones=[
 ["games10","10 fullførte kamper","games",10,50],["games50","50 fullførte kamper","games",50,150],["games100","100 fullførte kamper","games",100,300],["games250","250 fullførte kamper","games",250,600],["games500","500 fullførte kamper","games",500,1000],
 ["wins10","10 seire","wins",10,100],["wins50","50 seire","wins",50,250],["wins100","100 seire","wins",100,500],["streak5","5 seire på rad","bestStreak",5,150],["streak10","10 seire på rad","bestStreak",10,300],["score150","150 poeng i én kamp","best",150,150],["move8","8 brikker i ett trekk","bestTurn",8,150],["puzzles12","12 løste oppgaver","puzzles",12,100],["puzzles36","36 løste oppgaver","puzzles",36,400],["survival8","Fullfør overlevelse","survivalBest",8,200],["rating1900","1900 i rating","rating",1900,500],["league1","Vinn en ligasesong","leagueWins",1,250]
];
function milestoneRows(p){const claims=Array.isArray(p.milestoneClaims)?p.milestoneClaims:[];return milestones.map(([id,label,key,target,reward])=>{const raw=key==="puzzles"?(p.puzzles||[]).length:key==="leagueWins"?(p.trophies||[]).filter(t=>t.id.startsWith("league-")).length:p[key]||0;return {id,label,value:raw,target,reward,claimed:claims.includes(id),ready:raw>=target}})}
function claim(p,id){const row=milestoneRows(p).find(r=>r.id===id);if(!row||!row.ready||row.claimed)return 0;p.milestoneClaims=Array.isArray(p.milestoneClaims)?p.milestoneClaims:[];p.milestoneClaims.push(id);p.xp=(p.xp||0)+row.reward;return row.reward}
function history(matches){const months=new Map();for(const m of matches||[]){if(typeof m.date!=="string")continue;const key=m.date.slice(0,7),r=months.get(key)||{month:key,games:0,wins:0,points:0,xp:0};r.games++;r.wins+=m.win?1:0;r.points+=Number(m.points)||0;r.xp+=Number(m.xp)||0;months.set(key,r)}return [...months.values()].sort((a,b)=>b.month.localeCompare(a.month))}
function personality(style,threatened){const s={safe:{pairs:2.4,risk:.25,joker:16,extend:1},bold:{pairs:.8,risk:.65,joker:3,extend:1},joker:{pairs:1.4,risk:.35,joker:0,extend:1},run:{pairs:2,risk:.25,joker:7,extend:1},group:{pairs:1.7,risk:.4,joker:7,extend:1},flex:{pairs:1.6,risk:.4,joker:6,extend:1}}[style]||{pairs:1.6,risk:.4,joker:7,extend:1};return threatened?{...s,pairs:.3,risk:.85,joker:0}:s}
root.RummyV6=Object.freeze({defaults,display,boardDelta,aggregateMoves,fitScale,milestoneRows,claim,history,personality});
})(globalThis);
