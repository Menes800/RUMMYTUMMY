/* Run: node tests/v5.test.cjs */
require("../rules.js"); require("../ai.js"); require("../career.js"); require("../competition.js");
const assert=require("node:assert/strict"),V=globalThis.RummyV5,R=globalThis.RummyRules,A=globalThis.RummyAI;
const pairs=V.schedule().flat();
assert.equal(pairs.length,78);
assert.equal(new Set(pairs.map(p=>p.slice().sort().join(":"))).size,78);
for(const win of [true,false]){
 const l=V.newLeague();let pending,count=0;
 while((pending=V.prepare(l))&&count<20){
  assert.equal(V.submit(l,pending.key,win,30),true);
  assert.equal(V.submit(l,pending.key,win,30),false);
  count++;
 }
 assert.equal(l.phase,"finished");
 assert.ok(l.rows.every(r=>r.games===12));
 assert.equal(l.rows.find(r=>r.id==="human").wins,win?12:0);
 assert.equal(l.champion==="human",win);
 assert.equal(l.nextDivision,win?1:0);
 assert.equal(globalThis.RummyV4.profileValid({league:l}),true);
}
function pool(){return Array.from({length:106},(_,id)=>({id,color:id>=104?"joker":["blue","red","black","orange"][Math.floor(id/26)],value:id>=104?0:1+id%13,jokerAs:null}))}
function solve(p){
 const bag=pool(),take=([c,v])=>{const i=bag.findIndex(t=>t.color===c&&t.value===v);assert.ok(i>=0);return bag.splice(i,1)[0]};
 const all=p.hand.map(take);
 for(const group of p.groups){const tiles=group.map(take);assert.ok(R.meldCheck(tiles));all.push(...tiles)}
 const sol=p.solution.map(g=>g.map(([c,v])=>{const i=all.findIndex(t=>t.color===c&&t.value===v);assert.ok(i>=0);return all.splice(i,1)[0]}));
 assert.equal(all.length,0);assert.ok(sol.every(g=>R.meldCheck(g)));
 if(!p.opened)assert.ok(sol.reduce((n,g)=>n+R.meldCheck(g).points,0)>=30);
}
for(const p of V.catalog())solve(p);
for(let i=0;i<120;i++)solve(V.puzzle("test"+i,i));
assert.equal(R.meldCheck([{id:0,color:"red",value:1},{id:0,color:"red",value:2},{id:2,color:"red",value:3}]),null);
const h=pool().filter(t=>[9,10,11,32,58,84].includes(t.id));
assert.equal(A.masterPlan(h,R.findMelds(h),"flex",true).flatMap(m=>m.tiles).length,6);
console.log("V5 competition, puzzle and master AI tests passed");
