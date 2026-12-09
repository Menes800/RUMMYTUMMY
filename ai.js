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
root.RummyAI=Object.freeze({score,plan,partition});
})(globalThis);
