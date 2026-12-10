/* V11 — local tactical planning, match development and career mastery.
  All planning uses own hand and public board only; never future stock or hidden hands. */
(function(root){
"use strict";
const R=root.RummyRules,A=root.RummyAI,P=root.RummyV10;
const risk=t=>t.color==="joker"?30:t.value;
const copy=t=>({...t,jokerAs:t.jokerAs?{...t.jokerAs}:null});
function jointPlan(hand,board,style="flex",threatened=false,level="hard"){
 const original=hand.map(copy),groups=board.map(g=>({id:g.id,tiles:g.tiles.map(copy)}));
 const traits=root.RummyV6.personality(style,threatened);
 const score=p=>{const n=original.length-p.hand.length;return (!p.hand.length?1e6:0)+n*40-p.hand.reduce((s,t)=>s+risk(t),0)*traits.risk+A.potential(p.hand)*traits.pairs-p.jokers*traits.joker};
 function candidate(first,order){
  let left=original.map(copy),table=groups.map(g=>({id:g.id,tiles:g.tiles.map(copy)})),melds=[],jokers=0;
  const remove=ts=>{const ids=new Set(ts.map(t=>t.id));jokers+=ts.filter(t=>t.color==="joker").length;left=left.filter(t=>!ids.has(t.id))};
  function make(){
   if(left.length<3)return;const opts=R.findMelds(left,400);
   const plan=level==="master"||level==="grandmaster"?P.advancedPlan(left,opts,style,threatened):A.plan(left,opts,style,threatened,level==="expert");
   for(const m of plan){const group={tiles:m.tiles.map(copy)};R.stampGroup(group);melds.push(group);remove(m.tiles)}
  }
  function extend(){
   for(let i=0;i<original.length&&left.length;i++){
    const candidates=[];
    for(const t of left)for(const g of table){const valid=R.meldCheck(g.tiles.concat(t));if(valid){
     const value=order==="risk"?risk(t)*3-left.reduce((s,x)=>s+(x.id===t.id?0:A.potential([x,t])),0)*2:order==="runs"?(valid.kind==="Rekke"?20:0)+risk(t):risk(t)*traits.risk-(t.color==="joker"?traits.joker:0)-left.reduce((s,x)=>s+(x.id===t.id?0:A.potential([x,t])),0)*traits.pairs;
     candidates.push({t,g,value})
    }}
    candidates.sort((a,b)=>b.value-a.value||a.t.id-b.t.id||a.g.id-b.g.id);const c=candidates[0];if(!c)break;
    c.g.tiles.push(copy(c.t));R.stampGroup(c.g);remove([c.t]);
   }
  }
  if(first==="melds"){make();extend()}else{extend();make();extend()}
  return {hand:left,board:table,melds,jokers};
 }
 const candidates=[candidate("melds","balanced"),candidate("extensions","balanced")];
 if(level!=="hard")candidates.push(candidate("extensions",style==="run"?"runs":"risk"));if(level==="grandmaster"){candidates.push(candidate("melds","risk"),candidate("extensions","runs"))}
 candidates.sort((a,b)=>score(b)-score(a));return candidates[0];
}
function performance(matches){
 const valid=(Array.isArray(matches)?matches:[]).filter(m=>m&&typeof m.win==="boolean");
 function window(rows){const measured=rows.filter(m=>Number.isFinite(m.turns)&&m.turns>0&&Number.isFinite(m.tiles));const turns=measured.reduce((n,m)=>n+m.turns,0);return {games:rows.length,wins:rows.filter(m=>m.win).length,rate:rows.length?Math.round(100*rows.filter(m=>m.win).length/rows.length):null,tilesPerTurn:turns?Math.round(10*measured.reduce((n,m)=>n+m.tiles,0)/turns)/10:null,avgPoints:rows.length?Math.round(rows.reduce((n,m)=>n+(Number(m.points)||0),0)/rows.length):null,measured:measured.length}}
 const recent=window(valid.slice(0,10)),previous=window(valid.slice(10,20)),all=window(valid);
 const reviewed=valid.filter(m=>m.review&&Number.isFinite(m.review.turns)&&m.review.turns>0);
 const clean=reviewed.filter(m=>m.review.timeouts===0).length;
 return {recent,previous,all,reviewed:reviewed.length,clean,opened:reviewed.filter(m=>m.review.opened).length,strong:reviewed.reduce((n,m)=>n+(Number(m.review.strongTurns)||0),0),maxTurn:Math.max(0,...valid.map(m=>Number(m.bestTurn)||0)),masterWins:valid.filter(m=>m.win&&m.difficulty==="master").length};
}
function mastery(matches){const s=performance(matches);return [
 {name:"Bordstrateg",value:s.maxTurn,target:10,description:"Legg ut minst 10 brikker på én tur."},
 {name:"Kontrollert spiller",value:s.clean,target:10,description:"Fullfør 10 analyserte kamper uten registrert tidsavbrudd."},
 {name:"Åpningsspesialist",value:s.opened,target:20,description:"Registrer 20 kamper med en godkjent åpning."},
 {name:"Taktiker",value:s.strong,target:50,description:"Gjennomfør 50 trekk med minst fire brikker."},
 {name:"Mestermotstand",value:s.masterWins,target:5,description:"Vinn fem kamper på registrert mesterinnstilling."}
 ]}
function reviewSummary(turns){const rows=(Array.isArray(turns)?turns:[]).filter(t=>t&&Number.isFinite(t.played));return {turns:rows.length, timeouts:rows.filter(t=>t.timedOut===true).length,opened:rows.some(t=>t.opening===true),strongTurns:rows.filter(t=>t.played>=4).length}}
function volume(v,fallback){const n=Number(v);return Number.isFinite(n)?Math.max(0,Math.min(100,n)):fallback}
function tidyOrder(groups){const colors=["blue","red","black","orange"];return groups.slice().sort((a,b)=>{const x=R.meldCheck(a.tiles),y=R.meldCheck(b.tiles);return Number(!x)-Number(!y)||(x?.kind||"").localeCompare(y?.kind||"")||colors.indexOf(x?.displayTiles[0]?.color)-colors.indexOf(y?.displayTiles[0]?.color)||(x?.displayTiles[0]?.value||0)-(y?.displayTiles[0]?.value||0)||a.id-b.id}).map(g=>g.id)}
function describeMove(oldBoard,board,delta,label){const newIds=new Set(delta.newTiles),movedIds=new Set(delta.movedTiles);const added=board.flatMap(g=>g.tiles).filter(t=>newIds.has(t.id));const parts=[];if(added.length)parts.push("La ut "+added.map(label).join(", "));if(movedIds.size)parts.push("Flyttet/endret "+movedIds.size+" brikker");const changed=board.filter(g=>delta.changedGroups.includes(g.id)||g.tiles.some(t=>newIds.has(t.id)||movedIds.has(t.id)));for(const g of changed.slice(0,5)){const valid=R.meldCheck(g.tiles);if(valid)parts.push(valid.kind+": "+valid.displayTiles.map(label).join(" · "))}return parts.join(" | ")||"Ingen endring på bordet"}
function records(matches){const rows=(matches||[]).filter(m=>m&&typeof m.win==="boolean");const wins=rows.filter(m=>m.win&&Number.isFinite(m.seconds)&&m.seconds>0);return {fastest:wins.length?Math.min(...wins.map(m=>Math.round(m.seconds))):null,bestTurn:Math.max(0,...rows.map(m=>Number(m.bestTurn)||0)),grandWins:rows.filter(m=>m.win&&m.difficulty==="grandmaster").length}}
root.RummyV11=Object.freeze({jointPlan,performance,mastery,reviewSummary,volume,tidyOrder,describeMove,records});
})(globalThis);
