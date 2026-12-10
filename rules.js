/* RUMMYTUMMY 3.0 — pure tile rules. */
(function(root){
"use strict";
const colors=["blue","red","black","orange"];
function assignJokers(tiles,jokers,assignments){
  const result={};const used=new Set();
  for(const tile of jokers){
    if(tile.jokerAs){
      const fixed=tile.jokerAs;
      if(!assignments.some(a=>a.value===fixed.value&&a.color===fixed.color)||used.has(fixed.value+":"+fixed.color))return null;
      used.add(fixed.value+":"+fixed.color);result[tile.id]={value:fixed.value,color:fixed.color};
    }
  }
  const available=assignments.filter(a=>!used.has(a.value+":"+a.color));
  const unassigned=jokers.filter(t=>!t.jokerAs);
  if(available.length<unassigned.length)return null;
  unassigned.forEach((tile,i)=>{result[tile.id]={value:available[i].value,color:available[i].color}});
  return result;
}
function meldCheck(tiles){
  if(!Array.isArray(tiles)||tiles.length<3||tiles.length>13||tiles.some(t=>!t||!Number.isInteger(t.id)||t.id<0||!(t.color==="joker"?t.value===0:colors.includes(t.color)&&Number.isInteger(t.value)&&t.value>=1&&t.value<=13))||new Set(tiles.map(t=>t.id)).size!==tiles.length)return null;
  const natural=tiles.filter(t=>t.color!=="joker"),jokers=tiles.filter(t=>t.color==="joker");
  let best=null;
  if(tiles.length<=4&&natural.length>0){
    const value=natural[0].value;const distinct=new Set(natural.map(t=>t.color));
    if(natural.every(t=>t.value===value)&&distinct.size===natural.length){
      const missing=colors.filter(c=>!distinct.has(c));
      const assignments=missing.map(color=>({value,color}));
      const jokerAssignments=assignJokers(tiles,jokers,assignments);
      if(jokerAssignments){
        const ordered=tiles.slice().sort((a,b)=>{const ca=a.color==="joker"?jokerAssignments[a.id].color:a.color;const cb=b.color==="joker"?jokerAssignments[b.id].color:b.color;return colors.indexOf(ca)-colors.indexOf(cb)})
        best={kind:"Gruppe",points:value*tiles.length,displayTiles:ordered,jokerAssignments};
      }
    }
  }
  if(natural.length>0){
    const color=natural[0].color;
    if(natural.every(t=>t.color===color)){
      const values=natural.map(t=>t.value);
      if(new Set(values).size===values.length){
        for(let start=1;start+tiles.length-1<=13;start++){
          const end=start+tiles.length-1;
          if(values.some(v=>v<start||v>end))continue;
          const missing=[];for(let v=start;v<=end;v++)if(!values.includes(v))missing.push(v);
          const assignments=missing.map(value=>({value,color}));
          const jokerAssignments=assignJokers(tiles,jokers,assignments);
          if(!jokerAssignments)continue;
          const map=new Map(natural.map(t=>[t.value,t]));const ordered=[];
          for(let v=start;v<=end;v++){const found=map.get(v);if(found)ordered.push(found);else ordered.push(jokers.find(j=>jokerAssignments[j.id].value===v))}
          const candidate={kind:"Rekke",points:(start+end)*tiles.length/2,displayTiles:ordered,jokerAssignments};
          if(!best||candidate.points>best.points)best=candidate;
        }
      }
    }
  }
  return best;
}
function stampGroup(group){
  const checked=meldCheck(group.tiles);if(!checked)return null;
  for(const tile of group.tiles)if(tile.color==="joker")tile.jokerAs=checked.jokerAssignments[tile.id];
  return checked;
}
function findMelds(hand,limit=4000){
let work=0;const found=new Map(),jokers=hand.filter(t=>t.color==="joker"),natural=hand.filter(t=>t.color!=="joker");
const byColorValue=new Map();for(const t of natural){const k=t.color+":"+t.value;const bucket=byColorValue.get(k)||[];bucket.push(t);byColorValue.set(k,bucket)}
const slot=(c,v)=>(byColorValue.get(c+":"+v)||[]).concat(jokers);
function add(ts){if(found.size>=limit||ts.length<3)return;const key=ts.map(t=>t.id).sort((a,b)=>a-b).join(",");if(found.has(key))return;const check=meldCheck(ts);if(check)found.set(key,{tiles:ts.slice(),...check})}
function build(slots,i,ts,used){if(found.size>=limit||++work>80000)return;if(i===slots.length){add(ts);return}for(const t of slots[i])if(!used.has(t.id)){used.add(t.id);ts.push(t);build(slots,i+1,ts,used);ts.pop();used.delete(t.id)}}
for(let v=1;v<=13;v++){const slots=colors.map(color=>slot(color,v));for(let mask=0;mask<16;mask++){const chosen=slots.filter((_,i)=>mask&(1<<i));if(chosen.length>=3&&chosen.every(s=>s.length))build(chosen,0,[],new Set())}}
for(const color of colors){const slots=Array.from({length:13},(_,i)=>slot(color,i+1));for(let a=0;a<13;a++)for(let b=a+2;b<13;b++){const sub=slots.slice(a,b+1);if(sub.some(s=>!s.length))break;if(sub.filter(s=>s.every(t=>t.color==="joker")).length>jokers.length)break;build(sub,0,[],new Set())}}
return [...found.values()]}
function bitCount(value){let count=0;while(value){value&=value-1;count++}return count}
function openingMelds(hand,melds,target=30){
const ranked=melds.slice().sort((a,b)=>b.tiles.length-a.tiles.length||b.points-a.points).slice(0,320);
let best=null,bestCount=0,bestPoints=0,steps=0;const used=new Set();
function visit(i,groups,points,count){if(++steps>18000)return;if(points>=target&&(count>bestCount||count===bestCount&&points>bestPoints)){best=groups.slice();bestCount=count;bestPoints=points}if(count===hand.length)return;
for(let n=i;n<ranked.length&&steps<18000;n++){const m=ranked[n];if(m.tiles.some(t=>used.has(t.id)))continue;m.tiles.forEach(t=>used.add(t.id));groups.push(m);visit(n+1,groups,points+m.points,count+m.tiles.length);groups.pop();m.tiles.forEach(t=>used.delete(t.id))}}
visit(0,[],0,0);return best}
function removeTiles(hand,groups){const ids=new Set(groups.flatMap(g=>g.tiles.map(t=>t.id)));return hand.filter(t=>!ids.has(t.id))}

root.RummyRules=Object.freeze({colors:Object.freeze(colors),meldCheck,stampGroup,findMelds,openingMelds,removeTiles});
})(globalThis);
