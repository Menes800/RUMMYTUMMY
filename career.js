/* V4: career, statistics, collections and portable saves. Pure functions. */
(function(root){
"use strict";
const modes=["classic","career","ranked","quick","daily","puzzle","knockout","custom","sandbox","league","survival"];
const botIds=["mia","jonas","sara","victor","emma","noah","olivia","leo","nora","adam","ida","elias"];
const collections=[
 {key:"green",type:"theme",name:"Klassisk grønn",level:1,color:"#24553f"},
 {key:"blue",type:"theme",name:"Marineblå",level:1,color:"#29465d"},
 {key:"brown",type:"theme",name:"Valnøtt",level:1,color:"#644c36"},
 {key:"night",type:"theme",name:"Nattbord",level:2,color:"#30394c"},
 {key:"burgundy",type:"theme",name:"Burgunder",level:3,color:"#643842"},
 {key:"royal",type:"theme",name:"Royal",level:4,color:"#493950"},
 {key:"gold",type:"theme",name:"Gullbord",level:7,color:"#645b37"},
 {key:"slate",type:"theme",name:"Skifer",level:9,color:"#475254"},
 {key:"classic",type:"tile",name:"Klassisk hvit",level:1,color:"#f8f7f1"},
 {key:"ivory",type:"tile",name:"Elfenben",level:2,color:"#f5e8c8"},
 {key:"porcelain",type:"tile",name:"Porselen",level:3,color:"#eef4f7"},
 {key:"dark",type:"tile",name:"Mørk",level:5,color:"#343b40"},
 {key:"stone",type:"tile",name:"Stein",level:8,color:"#d0cdc3"},
 {key:"pearl",type:"tile",name:"Perlemor",level:20,color:"#faf4ef"},{key:"platinum",type:"tile",name:"Platina",level:50,color:"#e7edf1"},{key:"ultimate",type:"tile",name:"Ultimate",level:100,color:"#fff7d9"},
 {key:"rookie",type:"title",name:"Nykommer",level:1},
 {key:"regular",type:"title",name:"Fast spiller",level:3},
 {key:"tactician",type:"title",name:"Taktiker",level:5},
 {key:"master",type:"title",name:"Bordmester",level:10},
 {key:"initial",type:"avatar",name:"Initialer",level:1},
 {key:"oak",type:"avatar",name:"Eik",level:2,color:"#8e7250"},
 {key:"pine",type:"avatar",name:"Furu",level:4,color:"#527d68"},
 {key:"ink",type:"avatar",name:"Blekk",level:6,color:"#64778d"}
];
const divisions=[["Bronse",0],["Sølv",1100],["Gull",1250],["Platina",1450],["Diamant",1650],["Mester",1900]];
const unlockBots={emma:1,leo:1,mia:1,jonas:1,noah:1,ida:1,sara:3,nora:3,elias:3,olivia:4,victor:6,adam:6};
const level=p=>1+Math.floor(Math.max(0,p.xp||0)/200);
function division(rating){const i=divisions.findIndex((d,j)=>j+1===divisions.length||rating<divisions[j+1][1]);return {name:divisions[i][0],floor:divisions[i][1],next:divisions[i+1]?.[1]??null,nextName:divisions[i+1]?.[0]??null}}
function available(key,p){return level(p)>=(collections.find(c=>c.key===key)?.level||1)}
function tournament(date=new Date()){const days=(date.getDate()-1);const week=Math.floor(days/7);const names=["Klubbturnering","Rivalduell","Mesterbordet","Utfordrercup","Finalebordet"];return {key:date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+(week+1),name:names[week],week:week+1,goal:1,reward:120}}
function seasonReward(p){const s=p.season;if(!s)return 0;const goals=[["games",20,100],["wins",10,150],["xp",500,100]];s.claimed=Array.isArray(s.claimed)?s.claimed:[];let reward=0;for(const [key,goal,xp] of goals)if(s[key]>=goal&&!s.claimed.includes(key)){s.claimed.push(key);reward+=xp}return reward}
function stats(p){const matches=Array.isArray(p.matches)?p.matches:[];const measured=matches.filter(m=>Number.isFinite(m.seconds)&&m.seconds>=0);const ranked=matches.filter(m=>Number.isFinite(m.ratingAfter)).slice(0,50).reverse();return {games:p.games||0,wins:p.wins||0,winRate:p.games?Math.round(100*p.wins/p.games):0,avgSeconds:measured.length?Math.round(measured.reduce((n,m)=>n+m.seconds,0)/measured.length):null,measured:measured.length,bestTurn:Math.max(0,p.bestTurn||0,...matches.map(m=>m.bestTurn||0)),rating:ranked.map(m=>m.ratingAfter),matches}}
function freshMetrics(){return {seconds:0,turns:0,tiles:0,bestTurn:0,draws:0}}
function addTurn(metrics,played,drawn){metrics.turns++;metrics.tiles+=played;metrics.bestTurn=Math.max(metrics.bestTurn,played);metrics.draws+=drawn;return metrics}
const keys=["rummy16.settings","rummy16.profile","rummy16.game"];
const obj=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const integer=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
const num=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
function settingsValid(s){return obj(s)&&typeof s.name==="string"&&s.name.length<=24&&integer(s.players,2,4)&&modes.includes(s.mode||"classic")&&["easy","normal","hard","expert","master","grandmaster"].includes(s.difficulty)&&num(s.time,0,120)&&integer(s.rounds,1,10)&&num(s.speed,100,5000)&&num(s.size??1,.5,2)&&integer(s.handSize??14,1,26)&&integer(s.opening??30,0,100)&&integer(s.penalty??3,0,10)&&integer(s.puzzle??0,0,37)&&(!s.opponents||Array.isArray(s.opponents)&&s.opponents.every(x=>botIds.includes(x)))}
function profileValid(p){if(!obj(p))return false;for(const k of ["games","wins","xp","rating","best","tournaments","tournamentWins","streak","bestStreak","bestTurn"])if(p[k]!==undefined&&!num(p[k],0,1e9))return false;if((p.wins||0)>(p.games||0))return false;if(p.points!==undefined&&!num(p.points,-1e9,1e9))return false;
if(p.matches!==undefined&&(!Array.isArray(p.matches)||p.matches.length>2000||!p.matches.every(m=>obj(m)&&typeof m.date==="string"&&typeof m.win==="boolean"&&num(m.points,-1e6,1e6)&&(!m.opponents||Array.isArray(m.opponents)&&m.opponents.every(x=>typeof x==="string")))))return false;
for(const k of ["daily","rivals","season","weekly","eventClaims"])if(p[k]!==undefined&&!obj(p[k]))return false;
if(p.rivals&&!Object.values(p.rivals).every(r=>obj(r)&&num(r.games,0,1e9)&&num(r.wins,0,r.games)))return false;
if(p.season&&(!["games","wins","xp"].every(k=>num(p.season[k],0,1e9))||typeof p.season.id!=="string"))return false;
if(p.weekly&&(!["games","wins","points"].every(k=>num(p.weekly[k],0,1e9))||typeof p.weekly.key!=="string"||!Array.isArray(p.weekly.claimed)))return false;
if(p.league!==undefined&&p.league!==null&&(!obj(p.league)||!integer(p.league.season,1,100000)||!integer(p.league.division,0,3)||!integer(p.league.round,0,13)||!["regular","semifinal","final","finished"].includes(p.league.phase)||!Array.isArray(p.league.rows)||p.league.rows.length!==13||new Set(p.league.rows.map(r=>r.id)).size!==13||!p.league.rows.every(r=>obj(r)&&["human",...botIds].includes(r.id)&&integer(r.games,0,12)&&integer(r.wins,0,r.games)&&integer(r.points,0,36)&&num(r.difference,-12000,12000))||!Array.isArray(p.league.fixtures)||!Array.isArray(p.league.playoff)))return false;
if(p.monthly!==undefined&&!obj(p.monthly))return false;if(p.trophies!==undefined&&(!Array.isArray(p.trophies)||!p.trophies.every(t=>obj(t)&&typeof t.id==="string"&&typeof t.name==="string"&&typeof t.date==="string")))return false;
if(p.milestoneClaims!==undefined&&(!Array.isArray(p.milestoneClaims)||p.milestoneClaims.length>100||!p.milestoneClaims.every(x=>typeof x==="string")))return false;
if(p.recordedRounds!==undefined&&(!Array.isArray(p.recordedRounds)||p.recordedRounds.length>200||!p.recordedRounds.every(r=>obj(r)&&typeof r.id==="string"&&num(r.xp,0,1000000))))return false;
if(p.league){const l=p.league,validId=id=>["human",...botIds].includes(id),validPair=pair=>Array.isArray(pair)&&pair.length===2&&pair.every(validId)&&pair[0]!==pair[1];if(l.pending!==null&&(!obj(l.pending)||!botIds.includes(l.pending.opponent)||typeof l.pending.key!=="string"||!["regular","semifinal","final"].includes(l.pending.stage)))return false;if(!l.playoff.every(x=>obj(x)&&validPair(x.pair)&&(x.winner===null||x.pair.includes(x.winner))))return false;if(l.final!==undefined&&!validPair(l.final))return false;if(l.champion!==null&&!validId(l.champion))return false;if(l.nextDivision!==null&&!integer(l.nextDivision,0,3))return false;if(!l.fixtures.every(f=>obj(f)&&validPair([f.a,f.b])&&[f.a,f.b].includes(f.winner)&&num(f.diff,0,999)&&typeof f.simulated==="boolean"&&["regular","semifinal","final"].includes(f.stage)))return false;}
return p.puzzles===undefined||Array.isArray(p.puzzles)&&p.puzzles.every(x=>integer(x,0,35))}
function tileValid(t){if(!obj(t)||!integer(t.id,0,105))return false;const expected=t.id>=104?["joker",0]:[["blue","red","black","orange"][Math.floor(t.id/26)],1+t.id%13];if(t.color!==expected[0]||t.value!==expected[1])return false;return (["blue","red","black","orange"].includes(t.color)&&integer(t.value,1,13)||t.color==="joker"&&t.value===0)&&(!t.jokerAs||obj(t.jokerAs)&&["blue","red","black","orange"].includes(t.jokerAs.color)&&integer(t.jokerAs.value,1,13))}
const tilesValid=a=>Array.isArray(a)&&a.length<=106&&a.every(tileValid);
const groupsValid=a=>Array.isArray(a)&&a.length<=106&&a.every(g=>obj(g)&&integer(g.id,0,1000000)&&tilesValid(g.tiles));
function gameValid(g){if(g===null)return true;if(!obj(g)||![16,21,30,40,50,60,100].includes(g.version)||!settingsValid(g.settings)||!Array.isArray(g.players)||g.players.length<2||g.players.length>4||!integer(g.current,0,g.players.length-1)||!g.players.every(p=>obj(p)&&typeof p.name==="string"&&tilesValid(p.hand))||!tilesValid(g.stock)||!groupsValid(g.board)||!groupsValid(g.staged||[])||!obj(g.series)||!Array.isArray(g.series.total)||!integer(g.series.round,1,10)||!integer(g.series.rounds,1,10))return false;
if(g.editingTable&&(!groupsValid(g.workingBoard)||!groupsValid(g.turnStartBoard)||!tilesValid(g.turnStartHand)))return false;
if(!integer(g.nextGroupId,0,1000000)||!integer(g.passesAtEmptyPool??0,-1,4)||!g.players.every(p=>typeof p.opened==="boolean"&&Number.isFinite(p.score))||g.series.total.length!==g.players.length||!g.series.total.every(Number.isFinite))return false;
if(g.botMoves!==undefined&&(!Array.isArray(g.botMoves)||g.botMoves.length>3||!g.botMoves.every(m=>obj(m)&&typeof m.name==="string"&&typeof m.draw==="boolean"&&["newTiles","movedTiles","changedGroups"].every(k=>Array.isArray(m[k])&&m[k].every(id=>integer(id,0,k==="changedGroups"?1000000:105))))))return false;
if(g.metrics&&(!obj(g.metrics)||!["seconds","turns","tiles","bestTurn","draws"].every(k=>num(g.metrics[k],0,1e9))))return false;
if(root.RummyRules&&!g.board.every(x=>root.RummyRules.meldCheck(x.tiles)))return false;
const active=g.editingTable?g.workingBoard:g.board.concat(g.staged||[]);const all=g.stock.concat(g.players.flatMap(p=>p.hand),active.flatMap(x=>x.tiles));return all.length===106&&new Set(all.map(t=>t.id)).size===106}
function backup(data){return {format:"RUMMYTUMMY",version:1,created:new Date().toISOString(),data}}
function parseBackup(input){const b=typeof input==="string"?JSON.parse(input):input;if(!obj(b)||b.format!=="RUMMYTUMMY"||b.version!==1||!obj(b.data))throw Error("Ukjent sikkerhetskopi.");const d=b.data;
if(!settingsValid(d[keys[0]])||!profileValid(d[keys[1]])||!gameValid(d[keys[2]]??null))throw Error("Sikkerhetskopien inneholder ugyldige spilldata.");return Object.fromEntries(keys.map(k=>[k,d[k]??null]))}
root.RummyV4=Object.freeze({collections,divisions,unlockBots,level,division,available,tournament,seasonReward,stats,freshMetrics,addTurn,keys,backup,parseBackup,gameValid,settingsValid,profileValid});
})(globalThis);
