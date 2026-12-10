/* RUMMYTUMMY 3.0 — bounded strategic search. */
(function(root){
"use strict";
const {findMelds}=root.RummyRules;
function score(m,style,threatened){
 const jokers=m.tiles.filter(t=>t.color==="joker").length;
 return m.tiles.length*(threatened?34:18)+m.points*(style==="bold"?1.15:.45)+(style==="run"&&m.kind==="Rekke"?9:0)+(style==="group"&&m.kind==="Gruppe"?9:0)-(style==="safe"&&!threatened?22:style==="joker"?2:8)*jokers;
}
function plan(hand,options,style,threatened,expert){
 const ranked=options.map(m=>({m,s:score(m,style,threatened)})).sort((a,b)=>b.s-a.s).slice(0,expert?160:75);
 let best=[],bestScore=-Infinity,steps=0;
 const used=new Set(),limit=expert?7000:2200;
 function visit(start,list,total){
  if(++steps>limit)return;
  const all=used.size===hand.length,value=total+(all?100000:0);
  if(value>bestScore){bestScore=value;best=list.slice()}if(all)return;
  for(let i=start;i<ranked.length&&steps<limit;i++){
   const {m,s}=ranked[i];if(m.tiles.some(t=>used.has(t.id)))continue;
   m.tiles.forEach(t=>used.add(t.id));list.push(m);visit(i+1,list,total+s);list.pop();m.tiles.forEach(t=>used.delete(t.id));
  }
 }
 visit(0,[],0);return best;
}
function partition(tiles,budget=700){
 const all=findMelds(tiles,500).sort((a,b)=>b.tiles.length-a.tiles.length);
 const index=new Map(tiles.map(t=>[t.id,[]]));
 for(const m of all)for(const t of m.tiles)index.get(t.id)?.push(m);
 let steps=0;const failed=new Set();
 function dfs(left){
  if(!left.size)return [];if(++steps>budget)return null;
  const key=[...left].sort((a,b)=>a-b).join(",");if(failed.has(key))return null;
  let candidates=null;
  for(const id of left){const ms=(index.get(id)||[]).filter(m=>m.tiles.every(t=>left.has(t.id)));if(!ms.length){failed.add(key);return null}if(!candidates||ms.length<candidates.length)candidates=ms;if(ms.length===1)break}
  for(const m of candidates){const rest=new Set(left);m.tiles.forEach(t=>rest.delete(t.id));const result=dfs(rest);if(result)return [m,...result];if(steps>budget)break}
  failed.add(key);return null;
 }
 return dfs(new Set(tiles.map(t=>t.id)));
}
/* Bounded lookahead scores retained tiles by potential pairs/runs and penalty risk.
   No opponent hands, stock contents or future draws are consulted. */
function potential(hand){
 let score=0;for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++){
  const a=hand[i],b=hand[j];if(a.color==="joker"||b.color==="joker")continue;
  if(a.value===b.value&&a.color!==b.color)score+=2.5;
  if(a.color===b.color){const gap=Math.abs(a.value-b.value);if(gap===1)score+=3;else if(gap===2)score+=1.5}
 }return score;
}
function masterPlan(hand,options,style,threatened){
 const traits=root.RummyV6?.personality(style,threatened);const ranked=options.map(m=>({m,s:score(m,style,threatened)-(traits?.joker||0)*m.tiles.filter(t=>t.color==="joker").length})).sort((a,b)=>b.s-a.s).slice(0,120);
 const links=new Map(hand.map(t=>[t.id,[]])),penalty=t=>t.color==="joker"?30:t.value;
 let remainingPotential=0,risk=hand.reduce((n,t)=>n+penalty(t),0);
 for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++){
  const x=hand[i],y=hand[j],weight=potential([x,y]);
  if(weight){links.get(x.id).push([y.id,weight]);links.get(y.id).push([x.id,weight]);remainingPotential+=weight}
 }
 let best=[],bestValue=-Infinity,steps=0;const used=new Set(),limit=Math.min(9500,Math.max(1200,Math.floor(180000/Math.max(1,hand.length))));
 function take(t){for(const [id,w] of links.get(t.id)||[])if(!used.has(id))remainingPotential-=w;used.add(t.id);risk-=penalty(t)}
 function release(t){used.delete(t.id);for(const [id,w] of links.get(t.id)||[])if(!used.has(id))remainingPotential+=w;risk+=penalty(t)}
 function visit(start,list,total){
  if(++steps>limit)return;
  const empty=used.size===hand.length;
  const personality=traits;const value=total+(empty?100000:0)+remainingPotential*(personality?.pairs??(threatened?.35:1.7))-risk*(personality?.risk??(threatened?.65:.18));
  if(value>bestValue){bestValue=value;best=list.slice()}if(empty)return;
  for(let i=start;i<ranked.length&&steps<limit;i++){const {m,s}=ranked[i];if(m.tiles.some(t=>used.has(t.id)))continue;m.tiles.forEach(take);list.push(m);visit(i+1,list,total+s);list.pop();m.tiles.slice().reverse().forEach(release)}
 }visit(0,[],0);return best;
}
/* Prefer legal board extensions that retain useful combinations. Work is bounded. */
function extensionChoice(hand,board,style,threatened,level,random=Math.random){
 const R=root.RummyRules,traits=root.RummyV6?.personality(style,threatened)||{pairs:1.5,risk:.4,joker:6};const candidates=[];
 const links=new Map(hand.map(t=>[t.id,0]));for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++){const v=potential([hand[i],hand[j]]);links.set(hand[i].id,links.get(hand[i].id)+v);links.set(hand[j].id,links.get(hand[j].id)+v)}
 for(const t of hand)for(const g of board){const c=R.meldCheck(g.tiles.concat(t));if(!c)continue;const s=20+(t.color==="joker"?30:t.value)*traits.risk-(links.get(t.id)||0)*traits.pairs-(t.color==="joker"?traits.joker:0)+(style==="run"&&c.kind==="Rekke"?5:style==="group"&&c.kind==="Gruppe"?5:0);candidates.push({tile:t,group:g,score:s})}
 candidates.sort((a,b)=>b.score-a.score||a.tile.id-b.tile.id||a.group.id-b.group.id);if(!candidates.length)return null;return level==="easy"?candidates[Math.floor(random()*Math.min(4,candidates.length))]:candidates[0]
}
root.RummyAI=Object.freeze({score,plan,partition,masterPlan,potential,extensionChoice});
})(globalThis);
