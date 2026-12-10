/* V10 Premium: bounded AI, local coaching and statistics. */
(function(root){"use strict";
const R=root.RummyRules,A=root.RummyAI;
const penalty=t=>t.color==="joker"?30:t.value;
function evaluate(hand,groups,style,threatened){
 const used=new Set(groups.flatMap(m=>m.tiles.map(t=>t.id))),left=hand.filter(t=>!used.has(t.id));
 return (left.length===0?100000:0)+used.size*36+groups.reduce((n,m)=>n+A.score(m,style,threatened),0)*.3-left.reduce((n,t)=>n+penalty(t),0)*(threatened?.8:.25)+A.potential(left)*(threatened?.2:.9);
}
function advancedPlan(hand,options,style="flex",threatened=false){
 if(!hand.length||!options.length)return [];
 const bits=new Map(hand.map((t,i)=>[t.id,1n<<BigInt(i)]));
 const ranked=options.filter(m=>m.tiles.every(t=>bits.has(t.id))&&R.meldCheck(m.tiles)).map(m=>({m,mask:m.tiles.reduce((n,t)=>n|bits.get(t.id),0n),value:evaluate(hand,[m],style,threatened)})).sort((a,b)=>b.value-a.value).slice(0,100);
 let best=A.masterPlan(hand,options,style,threatened),bestValue=evaluate(hand,best,style,threatened);
 if(best.flatMap(m=>m.tiles).length===hand.length)return best;
 let frontier=[{mask:0n,groups:[]}],seen=new Set([0n]);
 for(let depth=0;depth<Math.min(7,Math.floor(hand.length/3));depth++){
  const next=[];
  for(const state of frontier)for(const item of ranked){
   if(state.mask&item.mask)continue;const mask=state.mask|item.mask;if(seen.has(mask))continue;seen.add(mask);
   const groups=state.groups.concat(item.m),value=evaluate(hand,groups,style,threatened);
   if(value>bestValue){best=groups;bestValue=value}
   if(groups.flatMap(m=>m.tiles).length===hand.length)return best;
   next.push({mask,groups,value});
  }
  if(!next.length)break;next.sort((a,b)=>b.value-a.value);frontier=next.slice(0,20);
 }return best;
}
function handReview(hand,board,opened,threshold=30){
 const options=R.findMelds(hand,650),opening=opened?null:R.openingMelds(hand,options,threshold),best=opened?advancedPlan(hand,options):opening||[],extensions=[];
 if(opened)for(const t of hand)for(const g of board)if(R.meldCheck(g.tiles.concat(t)))extensions.push({tile:t,group:g});
 return {melds:best.map(m=>({kind:m.kind,points:m.points,tiles:m.displayTiles||m.tiles})),count:best.flatMap(m=>m.tiles).length,points:best.reduce((n,m)=>n+m.points,0),openingPossible:opened||Boolean(opening?.length),extensions:extensions.slice(0,6),extensionCount:extensions.length,pairs:hand.filter(t=>hand.some(u=>u.id!==t.id&&A.potential([t,u])>0)).length,risk:hand.reduce((n,t)=>n+penalty(t),0)};
}
function summary(matches){
 const valid=(Array.isArray(matches)?matches:[]).filter(m=>m&&typeof m.win==="boolean");
 function grouped(keys){const map=new Map();for(const m of valid)for(const k of new Set(keys(m))){if(typeof k!=="string"||!k)continue;const x=map.get(k)||{name:k,games:0,wins:0,points:0,xp:0,tiles:0,turns:0};x.games++;x.wins+=Number(m.win);x.points+=Number(m.points)||0;x.xp+=Number(m.xp)||0;x.tiles+=Number(m.tiles)||0;x.turns+=Number(m.turns)||0;map.set(k,x)}return [...map.values()].map(x=>({...x,rate:Math.round(100*x.wins/x.games),tilesPerTurn:x.turns?Math.round(10*x.tiles/x.turns)/10:null}))}
 return {games:valid.length,modes:grouped(m=>[m.mode||"classic"]).sort((a,b)=>b.games-a.games),months:grouped(m=>[typeof m.date==="string"&&/^\d{4}-\d{2}/.test(m.date)?m.date.slice(0,7):null]).sort((a,b)=>b.name.localeCompare(a.name)),rivals:grouped(m=>Array.isArray(m.opponents)?m.opponents:[]).sort((a,b)=>b.games-a.games||a.name.localeCompare(b.name))};
}
function csv(matches){const q=v=>{let x=String(v??"");if(typeof v!=="number"&&/^[=+@\t\r\n-]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'};
const rows=[["Dato","Modus","Resultat","Poeng","XP","Rating","Sekunder","Turer","Brikker","Motstandere"]];
for(const m of matches||[])if(m)rows.push([m.date,m.mode,m.win?"Seier":"Tap",m.points,m.xp,m.ratingAfter??m.rating,m.seconds,m.turns,m.tiles,Array.isArray(m.opponents)?m.opponents.join(", "):""]);return "\uFEFF"+rows.map(r=>r.map(q).join(";")).join("\r\n")}
root.RummyV10=Object.freeze({advancedPlan,handReview,summary,csv});
})(globalThis);
