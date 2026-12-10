/* V5 — pure local competition, puzzle generation and post-game analysis. */
(function(root){
"use strict";
const ids=["human","mia","jonas","sara","victor","emma","noah","olivia","leo","nora","adam","ida","elias"];
const skills={mia:2,jonas:2,sara:4,victor:5,emma:1,noah:2,olivia:4,leo:1,nora:4,adam:5,ida:2,elias:4};
const divisions=["Klubb","Region","Elite","Mester"];
function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function schedule(){const a=[...ids,null],rounds=[];for(let r=0;r<a.length-1;r++){const pairs=[];for(let i=0;i<a.length/2;i++){const x=a[i],y=a[a.length-1-i];if(x&&y)pairs.push([x,y])}rounds.push(pairs);a.splice(1,0,a.pop())}return rounds}
function newLeague(previous){return {season:(previous?.season||0)+1,division:previous?.nextDivision??previous?.division??0,round:0,phase:"regular",rows:ids.map(id=>({id,games:0,wins:0,points:0,difference:0})),fixtures:[],playoff:[],pending:null,champion:null,nextDivision:null}}
function ranked(l){return l.rows.slice().sort((a,b)=>b.points-a.points||b.difference-a.difference||a.id.localeCompare(b.id))}
function simulatedWinner(l,a,b,tag){const chance=.5+((skills[a]||3)-(skills[b]||3))*.065;return hash(l.season+":"+l.division+":"+tag+":"+a+":"+b)/4294967296<chance?a:b}
function result(l,a,b,winner,diff,simulated,stage="regular"){if(stage==="regular"){for(const id of [a,b]){const row=l.rows.find(r=>r.id===id);row.games++;if(id===winner){row.wins++;row.points+=3;row.difference+=diff}else row.difference-=diff}}
l.fixtures.push({a,b,winner,diff,simulated,stage})}
function finishLeague(l,champion){l.phase="finished";l.champion=champion;l.pending=null;const pos=ranked(l).findIndex(x=>x.id==="human");l.nextDivision=Math.max(0,Math.min(3,l.division+(pos<3?1:pos>=10?-1:0)))}
function prepare(l){if(l.pending||l.phase==="finished")return l.pending;
while(l.phase==="regular"){const pairs=schedule()[l.round];if(!pairs){const top=ranked(l).slice(0,4).map(x=>x.id);l.phase="semifinal";l.playoff=[[top[0],top[3]],[top[1],top[2]]].map(pair=>({pair,winner:null}));break}
const human=pairs.find(p=>p.includes("human"));for(const [a,b] of pairs.filter(p=>!p.includes("human"))){const w=simulatedWinner(l,a,b,"r"+l.round);result(l,a,b,w,10+hash(a+b+l.season+l.round)%70,true)}
l.round++;if(human){l.pending={opponent:human.find(x=>x!=="human"),stage:"regular",key:"s"+l.season+"-r"+l.round};return l.pending}}
if(l.phase==="semifinal"){for(const sf of l.playoff){if(sf.winner)continue;const [a,b]=sf.pair;if(sf.pair.includes("human")){l.pending={opponent:sf.pair.find(x=>x!=="human"),stage:"semifinal",key:"s"+l.season+"-sf"};return l.pending}sf.winner=simulatedWinner(l,a,b,"sf");result(l,a,b,sf.winner,10+hash(a+b)%70,true,"semifinal")}l.phase="final";l.final=l.playoff.map(x=>x.winner)}
if(l.phase==="final"){const [a,b]=l.final;if(l.final.includes("human")){l.pending={opponent:l.final.find(x=>x!=="human"),stage:"final",key:"s"+l.season+"-f"};return l.pending}const w=simulatedWinner(l,a,b,"final");result(l,a,b,w,10+hash(a+b)%70,true,"final");finishLeague(l,w)}return l.pending}
function submit(l,key,win,diff){const p=l.pending;if(!p||p.key!==key)return false;const winner=win?"human":p.opponent;result(l,"human",p.opponent,winner,Math.max(0,Math.min(999,Math.round(Math.abs(diff)))),false,p.stage);l.pending=null;if(p.stage==="semifinal"){l.playoff.find(x=>x.pair.includes("human")).winner=winner}else if(p.stage==="final"){finishLeague(l,winner)}return true}
const colors=["blue","red","black","orange"];const run=(c,start,n)=>Array.from({length:n},(_,i)=>[c,start+i]);const group=(v,cs)=>cs.map(c=>[c,v]);
function puzzle(seed,index=0){const h=hash(seed),c=colors[h%4],d=colors[(h%4+1)%4],rest=colors.filter(x=>x!==c);const a=1+((h>>>8)%7),v=3+((h>>>16)%8),type=index%6;let p;
if(type===0){const x=9+h%3;const hand=run(c,x,3);p={opened:false,hand,groups:[],solution:[hand],goal:"Åpne med minst 30 poeng og tøm hånden.",difficulty:"Lett"}}
if(type===1){const g=run(c,a+1,3),hand=[[c,a],[c,a+4]];p={opened:true,hand,groups:[g],solution:[run(c,a,5)],goal:"Utvid rekken i begge ender.",difficulty:"Lett"}}
if(type===2){const g=group(v,rest),hand=[[c,v],...run(d,a,3)];p={opened:true,hand,groups:[g],solution:[group(v,colors),run(d,a,3)],goal:"Fullfør gruppen og lag en ny rekke.",difficulty:"Middels"}}
if(type===3){const g=run(c,a,7),hand=[[c,a+3]];p={opened:true,hand,groups:[g],solution:[run(c,a,4),run(c,a+3,4)],goal:"Del den lange rekken i to, ved å bruke brikken din.",difficulty:"Middels"}}
if(type===4){const g=[[c,a+1],[c,a+2],["joker",0]],hand=[[c,a+3],[d,v],[d,v+1]];p={opened:true,hand,groups:[g],solution:[run(c,a+1,3),[[d,v],[d,v+1],["joker",0]]],goal:"Erstatt jokeren og bruk den i en ny rekke.",difficulty:"Vanskelig"}}
if(type===5){const g=run(c,a,6),g2=group(a+2,rest),hand=[[c,a+2],[c,a+3],[d,a+3],[d,a+4]];p={opened:true,hand,groups:[g,g2],solution:[run(c,a,6),group(a+2,colors),run(d,a+2,3)],goal:"Omorganiser bordet til tre gyldige grupper.",difficulty:"Vanskelig"};/* use duplicate c,a+3 in a second run; replace template with verified split + group */
const g3=run(c,a,7),hand3=[[c,a+3],...group(v,rest)];p={opened:true,hand:hand3,groups:[g3],solution:[run(c,a,4),run(c,a+3,4),group(v,rest)],goal:"Del rekken og legg ut en ny gruppe samme tur.",difficulty:"Vanskelig"}}
return p}
function catalog(){return Array.from({length:30},(_,i)=>puzzle("catalog-v5-"+i,i))}
function bestSimple(hand,board,opened,threshold){
 const R=root.RummyRules,options=R.findMelds(hand,600);
 const label=t=>t.color==="joker"?"Joker":({blue:"Blå",red:"Rød",black:"Svart",orange:"Oransje"}[t.color]||t.color)+" "+t.value;
 const describe=plan=>(plan||[]).slice(0,8).map(m=>({kind:m.kind,tiles:m.tiles.map(label),points:m.points}));
 if(!opened){const m=R.openingMelds(hand,options,threshold);return {count:m?.reduce((n,x)=>n+x.tiles.length,0)||0,kind:"Åpningskombinasjon",examples:describe(m)}}
 const plan=root.RummyAI.plan(hand,options,"flex",true,true);let best=plan.reduce((n,x)=>n+x.tiles.length,0),kind="Kombinasjoner på hånden",examples=describe(plan);
 if(!best)outer:for(const g of board)for(const t of hand)if(R.meldCheck(g.tiles.concat(t))){best=1;kind="Utvidelse på bordet";examples=[{kind:"Utvidelse",tiles:[label(t)],target:g.tiles.map(label)}];break outer}
 return {count:best,kind,examples}
}
function windowStats(matches,n){const m=matches.slice(0,n),wins=m.filter(x=>x.win).length;return {games:m.length,wins,rate:m.length?Math.round(wins/m.length*100):0,points:m.reduce((s,x)=>s+x.points,0),best:Math.max(0,...m.map(x=>x.bestTurn||0))}}
root.RummyV5=Object.freeze({ids,divisions,schedule,newLeague,ranked,prepare,submit,catalog,puzzle,hash,bestSimple,windowStats});
})(globalThis);
