
(function(){
"use strict";
const colors=["blue","red","black","orange"];
const colorNames={blue:"Blå",red:"Rød",black:"Svart",orange:"Oransje"};
let players=[],stock=[],board=[],staged=[],selected=new Set(),current=0,busy=false,finished=false;
let editingTable=false,workingBoard=null,turnStartBoard=[],turnStartHand=[],targetGroupId=null,nextGroupId=0;
let timerSeconds=null,timerInterval=null,botTimerId=null,passesAtEmptyPool=0;
const byId=id=>document.getElementById(id);
const V4=globalThis.RummyV4,V5=globalThis.RummyV5,V6=globalThis.RummyV6,V10=globalThis.RummyV10,V11=globalThis.RummyV11,V12=globalThis.RummyV12;const Account=globalThis.RummyAccount,accountId=Account.scope(),archive=V12.archive(Account.dbName(accountId));let cloudTimer=null,cloudBusy=false,cloudGeneration=0,cloudBlocked=false,cloudLastArchive=0,cloudArchiveDirty=true,cloudLeaving=false;let archiveCache=null,archiveSeq=0,watch=null,watchTimer=null;
const defaults={...V6.defaults,name:"Deg",players:4,difficulty:"normal",time:60,rounds:1,speed:850,theme:"green",sound:"off",motion:"on",mode:"classic",tile:"classic",size:1,opening:30,handSize:14,penalty:3,puzzle:0,opponents:[],avatar:"initial",title:"rookie",music:"off",autoTidy:"off",rackSort:"color",soundVolume:70,musicVolume:40,adaptive:"off",cupSize:8,haptic:"off",customFelt:"off",feltColor:"#24553f"};
function load(key,fallback){try{return JSON.parse(localStorage.getItem(Account.localKey(key,accountId)))||fallback}catch{return fallback}}
function store(key,value){try{const scoped=Account.localKey(key,accountId),raw=JSON.stringify(value);if(localStorage.getItem(scoped)!==raw){localStorage.setItem(scoped,raw);if(Account.uuid(accountId)&&V4.keys.includes(key)){cloudGeneration++;Account.mark(accountId);scheduleCloud()}}return true}catch{return false}}
let settings={...defaults,...load("rummy16.settings",{})},profile={games:0,wins:0,best:0,points:0,tournaments:0,tournamentWins:0,...load("rummy16.profile",{})};
profile={xp:0,rating:1000,matches:[],rivals:{},daily:{},puzzles:[],season:{id:"",games:0,wins:0,xp:0},streak:0,bestStreak:0,bestTurn:0,eventClaims:{},league:null,trophies:[],monthly:{},survivalBest:0,recordedRounds:[],milestoneClaims:[],weekly:{key:"",games:0,wins:0,points:0,claimed:[]},...profile};
let series={round:1,total:[],rounds:1},history=[],undoStack=[],redoStack=[],sortMode=["color","value","manual"].includes(settings.rackSort)?settings.rackSort:"color",paused=false,started=false,dragged=null,restoring=false,lastBotIds=new Set(),audio=null,groupOrder=[],draggedGroup=null;
const stateKey="rummy16.game";
const roster=[
["mia","Mia","Forsiktig","safe","normal"],["jonas","Jonas","Aggressiv","bold","normal"],["sara","Sara","Strategisk","flex","hard"],["victor","Victor","Ekspert","flex","expert"],["emma","Emma","Nybegynner","safe","easy"],["noah","Noah","Tålmodig","safe","normal"],["olivia","Olivia","Jokerjeger","joker","hard"],["leo","Leo","Rask","bold","easy"],["nora","Nora","Risikovillig","bold","hard"],["adam","Adam","Analytisk","flex","expert"],["ida","Ida","Rekkebygger","run","normal"],["elias","Elias","Gruppebygger","group","hard"]
].map(([id,name,label,style,difficulty])=>({id,name,label,style,difficulty}));
const modeNames={classic:"Klassisk",career:"Karriere",ranked:"Rangert solo",quick:"Hurtigspill",daily:"Dagens utfordring",puzzle:"Puslespill",knockout:"Utslagsturnering",custom:"Egendefinert",sandbox:"Sandkasse",league:"Liga",survival:"Overlevelse"};
const modeNotes={classic:"Vanlig Rummy med valgbare runder og vanskelighetsgrad.",career:"Tjen XP, møt rivaler og lås opp kosmetikk. Motstanderne blir sterkere med nivået.",ranked:"Spill om lokal rating mot AI. Faste regler, ingen tips. Ikke en online-rangering.",quick:"10 startbrikker, 30 sekunder og én rask runde.",daily:"Samme startoppsett hver dag. Første fullførte forsøk teller; ingen tips.",puzzle:"Løs et ferdig brett på én godkjent tur. Ingen poeng til karrieren.",knockout:"Vinn tre dueller på rad mot stadig sterkere motstand. Tap avslutter turneringen.",custom:"Velg åpningskrav, startbrikker og tidsstraff selv. Ingen karrierepoeng.",sandbox:"Tren uten tidsgrense, med tips og ingen statistikkføring.",league:"Sesong mot tolv rivaler, tabell og sluttspill. Dueller uten tips.",survival:"Vinn åtte dueller på rad mot stadig sterkere motstandere. Tap avslutter forsøket."};
let freeLayout=false,groupPositions={},boardZoom=1,markedHint=new Set(),replays=[],replayIndex=0,replayWasPaused=false,picking=false,pickValue=true,randomSeed=null,roundWinner=null;
let metrics=V4.freshMetrics(),activeSince=null,turnHandCount=0,drawnIds=new Set(),drawAnimationIds=new Set(),playedFlash=new Set(),flashUntil=0,botReactions={},menuPage="play",turnOpportunity=null,analysisTurns=[],resultMeta=null,musicTimer=null,musicStep=0;
function elapsed(){return metrics.seconds+(activeSince===null?0:Math.max(0,(Date.now()-activeSince)/1000))}
function pauseMetrics(){metrics.seconds=elapsed();activeSince=null}
function resumeMetrics(){if(started&&!finished&&activeSince===null)activeSince=Date.now()}
function level(){return 1+Math.floor(profile.xp/200)}
function rank(){const n=profile.rating;return n<1100?"Bronse":n<1250?"Sølv":n<1450?"Gull":n<1650?"Platina":n<1900?"Diamant":"Mester"}
function dayKey(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function seasonKey(){return dayKey().slice(0,7)}
function ensureSeason(){if(profile.season.id!==seasonKey())profile.season={id:seasonKey(),games:0,wins:0,xp:0}}
function weeklyKey(){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function ensureWeek(){if(!profile.weekly||profile.weekly.key!==weeklyKey())profile.weekly={key:weeklyKey(),games:0,wins:0,points:0,claimed:[]};return profile.weekly}
const weeklyGoals=[{id:"games",label:"Spill 5 kamper",goal:5,reward:50},{id:"wins",label:"Vinn 3 kamper",goal:3,reward:75},{id:"points",label:"Tjen 150 positive rundepoeng",goal:150,reward:100}];
function weeklyReward(win,points){const w=ensureWeek();w.games++;w.wins+=win?1:0;w.points+=Math.max(0,points);let xp=0;for(const g of weeklyGoals)if(w[g.id]>=g.goal&&!w.claimed.includes(g.id)){w.claimed.push(g.id);xp+=g.reward}return xp}
function renderWeekly(){const w=ensureWeek(),el=byId("weeklyGoals");el.replaceChildren();for(const g of weeklyGoals){const row=document.createElement("div");row.className="weekly-goal";row.textContent=(w.claimed.includes(g.id)?"✓ ":"")+g.label+" · "+Math.min(w[g.id],g.goal)+"/"+g.goal+" · "+g.reward+" XP";const bar=document.createElement("progress");bar.max=g.goal;bar.value=Math.min(w[g.id],g.goal);row.append(bar);el.append(row)}}
function seedFrom(s){let h=2166136261;for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0}
function rand(){if(randomSeed===null)return Math.random();randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0;return randomSeed/4294967296}
function openingTarget(){return settings.opening??30}
function competitive(){return ["ranked","daily","league","survival"].includes(settings.mode)}
function isPractice(){return ["sandbox","puzzle","custom"].includes(settings.mode)}
function canHint(){return activeHuman()&&!competitive()}
function unlocked(key){return V4.available(key,profile)}
function modeDescription(){const m=byId("modeSetting").value;byId("adaptiveSetting").disabled=m!=="classic";byId("cupSizeSetting").disabled=m!=="knockout";byId("modeDescription").textContent=modeNotes[m]||"";byId("customPanel").hidden=m!=="custom";byId("puzzlePanel").hidden=m!=="puzzle";byId("playerSetting").disabled=["daily","ranked","knockout","puzzle","league","survival"].includes(m);byId("timeSetting").disabled=["quick","daily","ranked","knockout","sandbox","puzzle","league","survival"].includes(m);byId("roundSetting").disabled=!["classic","custom"].includes(m);byId("difficultySetting").disabled=["daily","ranked","career","knockout","puzzle","league","survival"].includes(m)}
function fillOpponents(){const area=byId("opponentChoices");area.replaceChildren();for(const bot of roster){const label=document.createElement("label");label.className="opponent-option";const input=document.createElement("input");input.type="checkbox";input.value=bot.id;input.checked=(settings.opponents||[]).includes(bot.id);input.addEventListener("change",()=>{const checked=[...area.querySelectorAll("input:checked")];if(checked.length>3)input.checked=false});const small=document.createElement("small");small.textContent=bot.label+" · "+bot.difficulty;label.append(input," "+bot.name,small);area.append(label)}}
function profilePanel(){ensureSeason();renderWeekly();byId("careerRank").textContent=rank()+" · Nivå "+level();byId("careerXP").textContent=profile.xp+" XP · "+profile.rating+" rating · "+(200-profile.xp%200)+" XP til neste nivå";byId("xpBar").style.width=(profile.xp%200/2)+"%";byId("seasonStats").textContent=profile.season.id+" · "+profile.season.games+"/20 kamper · "+profile.season.wins+"/10 seire · "+profile.season.xp+"/500 XP · Dagens: "+(profile.daily[dayKey()]?"fullført":"åpen");byId("achievementStats").textContent="Utmerkelser: "+([profile.wins>=1?"Første seier":null,profile.wins>=10?"Veteran":null,profile.bestStreak>=3?"Tre på rad":null,profile.best>=100?"100-poengskongen":null,profile.tournamentWins>=1?"Turneringsmester":null,profile.puzzles.length>=36?"Puslespillmester":null,level()>=7?"Gullnivå":null,profile.rating>=1450?"Platina":null,profile.games>=50?"50 kamper":null,profile.bestStreak>=5?"Fem på rad":null,Object.keys(profile.daily).length>=7?"Daglig veteran":null].filter(Boolean).join(" · ")||"Ingen ennå")+" · Puslespill "+profile.puzzles.length+"/36";const logs=byId("matchHistory");logs.replaceChildren();for(const m of profile.matches.filter(m=>byId("historyFilter").value==="all"||!byId("historyFilter").value||m.mode===byId("historyFilter").value).slice(0,1000)){const d=document.createElement("div");d.textContent=m.date+" · "+(modeNames[m.mode]||m.mode)+" · "+(m.win?"Seier":"Tap")+" · "+m.points+" p · "+m.xp+" XP"+(m.rating?" · rating "+(m.rating>0?"+":"")+m.rating:"");logs.append(d)}const rivals=byId("rivalHistory");rivals.replaceChildren();for(const [id,v] of Object.entries(profile.rivals)){const d=document.createElement("div");d.textContent=(roster.find(b=>b.id===id)?.name||id)+": "+v.wins+" av "+v.games+" vunnet · "+Math.round(100*v.wins/Math.max(1,v.games))+" %";rivals.append(d)}for(const [id,key] of [["themeSetting","theme"],["tileSetting","tile"],["avatarSetting","avatar"],["titleSetting","title"]]){for(const opt of byId(id).options||[])opt.disabled=!unlocked(opt.value);if(!unlocked(settings[key]))settings[key]=({theme:"green",tile:"classic",avatar:"initial",title:"rookie"})[key]}}
function chooseBots(){const n=settings.players-1;if(settings.mode==="league")return [roster.find(b=>b.id===series.leagueOpponent)||roster[0]];if(settings.mode==="survival")return [roster.find(b=>b.id===["emma","leo","mia","jonas","sara","olivia","victor","adam"][series.round-1])||roster[3]];if(settings.mode==="knockout"){const opponent=V12.cupOpponent(series.cup);if(opponent){const b=roster.find(b=>b.id===opponent.botId);if(b)return [{...b,name:opponent.name}] }return [roster.find(b=>b.id===["emma","jonas","sara","victor","adam"].slice(5-series.rounds)[series.round-1])||roster[3]];}if(settings.mode==="daily")return roster.slice(0,n);if(settings.mode==="ranked"||settings.mode==="career"){const pool=roster.filter(b=>settings.mode==="ranked"?["normal","hard","expert"].includes(b.difficulty):level()>=(V4.unlockBots[b.id]||1));return shuffle(pool.slice()).slice(0,n)}const chosen=(settings.opponents||[]).map(id=>roster.find(b=>b.id===id)).filter(Boolean);return chosen.concat(shuffle(roster.filter(b=>!chosen.includes(b)))).slice(0,n)}
function botLevel(p){if(settings.mode==="classic"&&series.adaptiveLevel)return series.adaptiveLevel;if(settings.mode==="league")return ["normal","hard","expert","master"][profile.league?.division||0];if(settings.mode==="survival")return ["easy","easy","normal","normal","hard","hard","expert","master"][series.round-1]||"master";if(settings.mode==="knockout"||settings.mode==="career")return p.difficulty||settings.difficulty;if(settings.mode==="ranked")return profile.rating>=1900?"master":profile.rating>=1450?"expert":profile.rating>=1250?"hard":"normal";if(settings.mode==="daily")return "hard";return settings.difficulty}
function normalizeMode(){const m=settings.mode;if(m!=="custom"){settings.opening=30;settings.handSize=14;settings.penalty=3}if(m==="quick"){settings.handSize=10;settings.time=30;settings.rounds=1}if(m==="daily"){settings.players=4;settings.time=60;settings.rounds=1;settings.difficulty="hard"}if(m==="ranked"){settings.players=4;settings.time=60;settings.rounds=1}if(m==="career")settings.rounds=1;if(m==="knockout"){settings.players=2;settings.rounds=Math.log2([8,16,32].includes(Number(settings.cupSize))?Number(settings.cupSize):8);settings.time=60}if(m==="sandbox"){settings.time=0;settings.rounds=1}if(m==="puzzle"){settings.players=2;settings.time=0;settings.rounds=1}if(m==="league"){settings.players=2;settings.time=60;settings.rounds=1}if(m==="survival"){settings.players=2;settings.time=60;settings.rounds=8}}
function snapshot(message,humanTurn=null){recordArchiveEvent(message,humanTurn);replays.push({message,humanTurn,groups:cloneBoard(board),counts:players.map(p=>({name:p.name,count:p.hand.length})),hand:players[0].hand.map(cloneTile)});if(replays.length>80)replays.shift()}
function recordResult(winner){const prior=series.matchId&&profile.recordedRounds.find(r=>r.id===series.matchId);if(prior)return prior.xp;const win=winner===0;if(settings.mode==="puzzle"){if(series.training)return 0;let reward=0;if(win&&settings.puzzle<36&&!profile.puzzles.includes(settings.puzzle))profile.puzzles.push(settings.puzzle);if(win&&settings.puzzle===36&&!profile.monthly[series.puzzleMonth]){profile.monthly[series.puzzleMonth]=true;reward=150;profile.xp+=reward;addTrophy("month-"+series.puzzleMonth,"Månedens oppgave · "+series.puzzleMonth)}rememberRound(reward);store("rummy16.profile",profile);return reward}if(isPractice())return 0;if(settings.mode==="daily"){const day=series.day||dayKey();if(profile.daily[day])return 0;profile.daily[day]={win,points:players[0].score}}ensureSeason();profile.games++;profile.wins+=win?1:0;profile.best=Math.max(profile.best,players[0].score);profile.points+=players[0].score;profile.streak=win?profile.streak+1:0;profile.bestStreak=Math.max(profile.bestStreak,profile.streak);let xp=10+(win?30:0)+Math.max(0,Math.min(15,Math.floor(players[0].score/10)));if(settings.mode==="career"||settings.mode==="ranked")xp+=win?15:5;if(settings.mode==="daily"&&win)xp+=25;xp+=weeklyReward(win,players[0].score);profile.season.games++;profile.season.wins+=win?1:0;profile.season.xp+=xp;xp+=V4.seasonReward(profile);if(settings.mode==="knockout"&&win&&series.round===series.rounds&&series.eventKey&&!profile.eventClaims[series.eventKey]){profile.eventClaims[series.eventKey]=true;xp+=120}if(settings.mode==="league"&&profile.league){const l=profile.league;if(V5.submit(l,series.leagueKey,win,players[0].score)){V5.prepare(l);if(l.phase==="finished"){if(l.champion==="human"){xp+=300;addTrophy("league-"+l.season,"Ligamester · sesong "+l.season)}if(l.nextDivision>l.division)addTrophy("promotion-"+l.season,"Opprykk til "+V5.divisions[l.nextDivision])}}}if(settings.mode==="survival"&&win){profile.survivalBest=Math.max(profile.survivalBest||0,series.round);if(series.round===8){xp+=200;addTrophy("survival","Overlevelsesmester")}}if(settings.mode==="knockout"&&win&&series.round===series.rounds)addTrophy("cup-"+(series.eventKey||dayKey()),"Cupmester · "+(series.eventKey||dayKey()));profile.xp+=xp;let delta=0;if(settings.mode==="ranked"){const ratingBefore=profile.rating;const expected=1/(1+10**((1200-ratingBefore)/400));delta=Math.round(40*((win?1:0)-expected));profile.rating=Math.max(0,ratingBefore+delta);delta=profile.rating-ratingBefore}
for(const p of players.slice(1)){const id=p.id||p.name;const old=profile.rivals[id]||{games:0,wins:0};old.games++;old.wins+=win?1:0;profile.rivals[id]=old}
if(settings.mode==="knockout"&&(!win||series.round===series.rounds)){profile.tournaments++;if(win)profile.tournamentWins++}else if(!["knockout","survival","league"].includes(settings.mode)&&series.round===series.rounds&&series.rounds>1){profile.tournaments++;if(series.total[0]===Math.max(...series.total)&&series.total.filter(s=>s===series.total[0]).length===1)profile.tournamentWins++}
profile.bestTurn=Math.max(profile.bestTurn||0,metrics.bestTurn);profile.matches.unshift({adaptive:settings.mode==="classic"&&settings.adaptive==="on",difficulty:players.slice(1).every(p=>botLevel(p)==="grandmaster")?"grandmaster":players.slice(1).every(p=>botLevel(p)==="master")?"master":players.slice(1).every(p=>botLevel(p)===botLevel(players[1]))?botLevel(players[1]):"mixed",review:V11.reviewSummary(analysisTurns),seconds:Math.round(elapsed()),turns:metrics.turns,tiles:metrics.tiles,bestTurn:metrics.bestTurn,draws:metrics.draws,...(settings.mode==="ranked"?{ratingAfter:profile.rating}:{}),date:dayKey(),mode:settings.mode,win,points:players[0].score,xp,rating:delta,opponents:players.slice(1).map(p=>p.name)});profile.matches=profile.matches.slice(0,1000);rememberRound(xp);store("rummy16.profile",profile);return xp}
function setupPuzzle(){if(series.training){setupTrainingPosition();return}const definitions=[
{opened:false,hand:[["red",10],["red",11],["red",12]],groups:[],goal:"Åpne med minst 30 og tøm hånden."},
{opened:true,hand:[["blue",4]],groups:[[[ "blue",1],["blue",2],["blue",3],["blue",4],["blue",5],["blue",6],["blue",7]]],goal:"Del den lange blå rekken i 1–4 og 4–7."},
{opened:true,hand:[["red",5],["blue",9],["blue",10]],groups:[[[ "red",3],["red",4],["joker",0]]],goal:"Erstatt jokeren med rød 5, og bruk den i en blå rekke."},
{opened:true,hand:[["red",4],["red",5],["red",6],["orange",7],["orange",8],["orange",9]],groups:[],goal:"Legg ut begge rekker på én tur."},
{opened:true,hand:[["orange",7],["black",7],["blue",7]],groups:[[[ "red",5],["red",6],["red",7]]],goal:"Lag en gruppe med tre syvere fra hånden."},
{opened:true,hand:[["blue",3],["red",6],["black",6],["orange",6]],groups:[[[ "blue",4],["blue",5],["blue",6]]],goal:"Forleng den blå rekken og lag en gruppe med seksere."}
];const d=settings.puzzle<6?definitions[settings.puzzle]||definitions[0]:settings.puzzle<36?V5.catalog()[settings.puzzle-6]:V5.puzzle(series.puzzleSeed,V5.hash(series.puzzleSeed)%6);function take([color,value]){const i=stock.findIndex(t=>t.color===color&&t.value===value);if(i<0)throw Error("Puzzle tile");return stock.splice(i,1)[0]}players=[{name:settings.name,human:true,hand:d.hand.map(take),opened:d.opened,score:0},{name:"Oppgave",id:"puzzle",human:false,hand:[],opened:true,score:0}];board=d.groups.map(ts=>{const g=makeGroup(ts.map(take));stampGroup(g);return g});series.goal=d.goal;current=0;startHumanTurn();setStatus(d.goal);snapshot("Oppgaven starter");renderAll()}
function giveHint(){if(!canHint())return;const p=players[0];let m=null;markedHint.clear();if(!p.opened){const needed=Math.max(0,openingTarget()-staged.reduce((n,g)=>n+(meldCheck(g.tiles)?.points||0),0));const options=findMelds(p.hand);const opening=openingMelds(p.hand,options,needed);m=opening?.[0]||options.sort((a,b)=>b.points-a.points)[0];if(m){selected=new Set(m.tiles.map(t=>t.id));markedHint=new Set(selected);setStatus("Tips: "+m.kind+" på "+m.points+" poeng er valgt.")}else setStatus("Ingen gyldig kombinasjon funnet på hånden.")}else{const groups=workingBoard||board;outer:for(const g of groups)for(const t of p.hand){if(meldCheck(g.tiles.concat(t))){selected=new Set([t.id]);markedHint=new Set(selected);targetGroupId=g.id;setStatus("Tips: legg valgt brikke i markert gruppe.");m=true;break outer}}if(!m){m=findMelds(p.hand).sort((a,b)=>b.tiles.length-a.tiles.length||b.points-a.points)[0];if(m){selected=new Set(m.tiles.map(t=>t.id));markedHint=new Set(selected);targetGroupId=null;setStatus("Tips: lag en ny "+m.kind.toLowerCase()+".")}else setStatus("Ingen enkel kombinasjon funnet. Du kan fortsatt omorganisere bordet.")}}renderAll()}
function openReplay(at=replays.length-1){if(!replays.length)return;stopMusic();replayWasPaused=paused;pauseMetrics();paused=true;stopClock();if(botTimerId){clearTimeout(botTimerId);botTimerId=null}replayIndex=Math.max(0,Math.min(replays.length-1,Number.isInteger(at)?at:replays.length-1));byId("replayOverlay").classList.add("show");renderReplay()}
function renderReplay(){renderingReplay=true;try{const frame=replays[replayIndex];if(!frame)return;byId("replaySeek").max=String(replays.length-1);byId("replaySeek").value=String(replayIndex);byId("replayDescription").textContent=(replayIndex+1)+" / "+replays.length+" · "+frame.message+" · "+frame.counts.map(p=>p.name+": "+p.count).join(" · ");const b=byId("replayBoard");b.replaceChildren();for(const g of frame.groups)b.append(renderMeld(g,false,false));const h=document.createElement("div");h.className="meld";const title=document.createElement("div");title.textContent="Din hånd";h.append(title);const tiles=document.createElement("div");tiles.className="tiles";for(const t of frame.hand||[])tiles.append(makeTile(t,false,false,false));h.append(tiles);b.append(h);byId("replayPrev").disabled=replayIndex===0;byId("replayNext").disabled=replayIndex===replays.length-1}finally{renderingReplay=false}}
function closeReplay(){byId("replayOverlay").classList.remove("show");if(!replayWasPaused&&!finished){paused=false;resumeMetrics();startMusic();if(current===0)startClock(true);else scheduleBot(settings.speed);renderAll()}}
function positionFree(area,cards){
const live=new Set(cards.map(card=>String(card.dataset.groupId)));
for(const id of Object.keys(groupPositions))if(!live.has(id))delete groupPositions[id];
const surface=document.createElement("div");surface.className="free-surface";area.append(surface);cards.forEach(card=>surface.append(card));
const w=Math.max(340,area.clientWidth||700),occupied=[];let maxX=0,maxY=0;
const collides=(x,y,width,height)=>occupied.some(p=>x<p.x+p.width+8&&x+width+8>p.x&&y<p.y+p.height+8&&y+height+8>p.y);
for(const card of cards){
const id=String(card.dataset.groupId),width=card.offsetWidth||180,height=card.offsetHeight||100;
let pos=groupPositions[id];if(!pos||!Number.isFinite(pos.x)||!Number.isFinite(pos.y)||collides(pos.x,pos.y,width,height)){
pos=null;const xs=[8,...occupied.map(p=>p.x+p.width+10)].sort((a,b)=>a-b),ys=[8,...occupied.map(p=>p.y+p.height+10)].sort((a,b)=>a-b);
outer:for(const y of ys)for(const x of xs){if(x!==8&&x+width>w-8)continue;if(!collides(x,y,width,height)){pos={x,y};break outer}}
if(!pos)pos={x:8,y:maxY+10};}
groupPositions[id]=pos;occupied.push({...pos,width,height});card.style.left=pos.x+"px";card.style.top=pos.y+"px";maxX=Math.max(maxX,pos.x+width+12);maxY=Math.max(maxY,pos.y+height+12);
}
surface.style.width=Math.max(w-24,maxX)+"px";surface.style.height=Math.max(260,maxY)+"px";
}
function placeGroup(e){
if(draggedGroup===null)return;e.preventDefault();e.stopPropagation();const area=byId("board"),surface=area.querySelector(".free-surface");if(!surface)return;
const rect=surface.getBoundingClientRect(),card=[...surface.children].find(c=>String(c.dataset.groupId)===String(draggedGroup));
const x=Math.max(0,Math.round((e.clientX-rect.left-18)/8)*8),y=Math.max(0,Math.round((e.clientY-rect.top-12)/8)*8);
const width=card?.offsetWidth||180,height=card?.offsetHeight||100;
const collision=[...surface.children].some(c=>{if(c===card)return false;const p=groupPositions[c.dataset.groupId];return p&&x<p.x+c.offsetWidth+8&&x+width+8>p.x&&y<p.y+c.offsetHeight+8&&y+height+8>p.y});
if(!collision)groupPositions[draggedGroup]={x,y};else setStatus("Gruppene trenger litt avstand. Slipp på en ledig plass.");
draggedGroup=null;renderAll();
}

function activeHuman(){return started&&!paused&&current===0&&!busy&&!finished}
function sound(type){if(settings.haptic==="on"&&type==="tile"&&activeHuman())try{navigator.vibrate?.(12)}catch{}if(settings.sound!=="on"||V11.volume(settings.soundVolume,70)===0)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==="suspended")audio.resume().catch(()=>{});const now=audio.currentTime;if(type==="win"){[440,554,659].forEach((hz,i)=>{const o=audio.createOscillator(),gain=audio.createGain(),t=now+i*.075;o.frequency.value=hz;gain.gain.setValueAtTime(Math.max(.001,.035*V11.volume(settings.soundVolume,70)/100),t);gain.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(gain);gain.connect(audio.destination);o.start(t);o.stop(t+.2)});return}const duration=type==="draw"?.12:.065,buf=audio.createBuffer(1,Math.floor(audio.sampleRate*duration),audio.sampleRate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++){const t=i/data.length;data[i]=(Math.random()*2-1)*Math.exp(-t*12)*.19+Math.sin(t*60)*Math.exp(-t*18)*.12}const src=audio.createBufferSource(),filter=audio.createBiquadFilter();filter.type="lowpass";filter.frequency.value=type==="draw"?850:3400;src.buffer=buf;const gain=audio.createGain();gain.gain.value=V11.volume(settings.soundVolume,70)/100;src.connect(filter);filter.connect(gain);gain.connect(audio.destination);src.start(now)}catch{}}
function log(message){history.unshift(message);history=history.slice(0,45);renderExtras()}
function applyTheme(){applyDisplay();document.body.classList.toggle("custom-felt",settings.customFelt==="on"&&/^#[0-9a-f]{6}$/i.test(settings.feltColor));document.body.style.setProperty("--custom-felt",/^#[0-9a-f]{6}$/i.test(settings.feltColor)?settings.feltColor:"#24553f");document.body.style.setProperty("--rack-scale",String(settings.size||1));for(const t of ["blue","brown","night","royal","gold","burgundy","slate"])document.body.classList.toggle("theme-"+t,settings.theme===t&&unlocked(t));for(const t of ["dark","ivory","porcelain","stone","pearl","platinum","ultimate"])document.body.classList.toggle("tile-"+t,settings.tile===t&&unlocked(t));document.body.classList.toggle("reduced-motion",settings.motion==="off");document.body.style.setProperty?.("--tilew", "clamp(28px, "+(2.65*settings.size)+"vw, "+(44*settings.size)+"px)")}
function gameSnapshot(){return {version:100,archiveSeq,recentDrawIds:[...drawnIds],botMoves,analysisTurns,turnOpportunity,resultMeta,metrics:{...metrics,seconds:elapsed()},turnHandCount,settings,series,history,sortMode,groupOrder,freeLayout,groupPositions,boardZoom,replays,randomSeed,roundWinner,players,stock,board,staged,current,busy,finished,editingTable,workingBoard,turnStartBoard,turnStartHand,nextGroupId,passesAtEmptyPool,timerSeconds,undoStack,resultTitle:byId("resultTitle").textContent,resultText:byId("resultText").textContent}}
function saveGame(){if(!started||restoring)return;const snapshot=gameSnapshot();let ok=store(stateKey,snapshot);if(!ok){const compact={...snapshot,replays:snapshot.replays.slice(-12),undoStack:snapshot.undoStack.slice(-12)};ok=store(stateKey,compact);if(ok)byId("dataStatus").textContent="Spillet er lagret med forkortet trekkhistorikk for å spare plass."}if(!ok){byId("dataStatus").textContent="Automatisk lagring mislyktes. Eksporter en sikkerhetskopi før du lukker spillet.";byId("saveWarning").hidden=false}else byId("saveWarning").hidden=true}

function restoreGame(){const s=load(stateKey,null);if(!s||![16,21,30,40,50,60,100].includes(s.version)||!Array.isArray(s.players)||s.players.length<2||s.players.length>4)return false;if(s.version>=50&&!V4.gameValid(s)){byId("dataStatus").textContent="Lagringen kunne ikke valideres. Eksporter den eller importer en tidligere sikkerhetskopi.";return false}
restoring=true;try{settings={...defaults,...s.settings,...V6.display(s.settings)};series=s.series;archiveSeq=Number.isInteger(s.archiveSeq)?s.archiveSeq:0;botMoves=Array.isArray(s.botMoves)?s.botMoves:[];history=s.history||[];sortMode=["color","value","manual"].includes(s.sortMode)?s.sortMode:"color";settings.rackSort=sortMode;groupOrder=s.groupOrder||[];freeLayout=!!s.freeLayout;groupPositions=s.groupPositions||{};boardZoom=s.boardZoom||1;replays=s.replays||[];randomSeed=s.randomSeed??null;roundWinner=s.roundWinner??null;({players,stock,board,staged,current,busy,finished,editingTable,workingBoard,turnStartBoard,turnStartHand,nextGroupId,passesAtEmptyPool,timerSeconds}=s);undoStack=s.undoStack||[];redoStack=[];metrics={...V4.freshMetrics(),...s.metrics};analysisTurns=Array.isArray(s.analysisTurns)?s.analysisTurns:[];drawnIds=new Set((Array.isArray(s.recentDrawIds)?s.recentDrawIds:[]).filter(id=>players[0].hand.some(t=>t.id===id)));drawAnimationIds.clear();turnOpportunity=s.turnOpportunity||null;resultMeta=s.resultMeta||null;activeSince=null;turnHandCount=s.turnHandCount??(s.editingTable?s.turnStartHand.length:s.players[0].hand.length+(s.staged||[]).flatMap(g=>g.tiles).length);selected=new Set();targetGroupId=null;started=true;byId("resultTitle").textContent=s.resultTitle;byId("resultText").textContent=s.resultText;if(finished)renderResultV5();renderAll();return true}catch{started=false;return false}finally{restoring=false}}
function captureStep(){return {hand:players[0].hand.map(cloneTile),working:workingBoard?cloneBoard(workingBoard):null,staged:cloneBoard(staged),next:nextGroupId,positions:{...groupPositions},order:groupOrder.slice(),sortMode}}
function checkpoint(){undoStack.push(captureStep());redoStack=[];if(undoStack.length>80)undoStack.shift()}
function restoreStep(s){players[0].hand=s.hand;workingBoard=s.working;staged=s.staged;nextGroupId=s.next;groupPositions=s.positions||{};groupOrder=s.order||[];sortMode=s.sortMode||sortMode;settings.rackSort=sortMode;selected.clear();targetGroupId=null;markedHint.clear()}
function undoStep(){if(!activeHuman()||!undoStack.length)return;redoStack.push(captureStep());restoreStep(undoStack.pop());setStatus("Siste handling angret.");renderAll()}
function redoStep(){if(!activeHuman()||!redoStack.length)return;undoStack.push(captureStep());restoreStep(redoStack.pop());setStatus("Handlingen er gjort om.");renderAll()}
function returnToHand(){if(!activeHuman())return;const original=new Set((editingTable?turnStartHand:staged.flatMap(g=>g.tiles)).map(t=>t.id));const groups=editingTable?workingBoard:staged;const moving=groups.flatMap(g=>g.tiles).filter(t=>selected.has(t.id)&&original.has(t.id));if(!moving.length){setStatus("Velg egne brikker som du har lagt ut denne turen.");return}const ids=new Set(moving.map(t=>t.id));if(!editingTable&&groups.some(g=>{const left=g.tiles.filter(t=>!ids.has(t.id));return left.length&&!meldCheck(left)})){setStatus("Ta tilbake hele gruppen, eller bruk Angre trekk.");return}checkpoint();groups.forEach(g=>g.tiles=g.tiles.filter(t=>!ids.has(t.id)));if(editingTable)workingBoard=groups.filter(g=>g.tiles.length);else staged=groups.filter(g=>g.tiles.length);moving.forEach(t=>{t.jokerAs=null;players[0].hand.push(t)});selected.clear();targetGroupId=null;sortHand(players[0].hand);renderAll()}
function renderExtras(){if(!players.length)return;const gs=editingTable?(workingBoard||[]):board.concat(staged);const invalid=gs.filter(g=>!meldCheck(g.tiles)).length;byId("boardSummary").textContent=gs.length+" grupper · "+gs.reduce((n,g)=>n+g.tiles.length,0)+" brikker"+(invalid?" · "+invalid+" uferdige":"");byId("boardSummary").classList.toggle("warning",invalid>0);byId("clearSelection").disabled=!activeHuman()||!selected.size;byId("modeGoal").textContent=settings.mode==="puzzle"?series.goal||"Løs oppgaven på én tur.":settings.mode==="knockout"?"Utslag: "+(["Finale","Semifinale","Kvartfinale","Åttedelsfinale","Sekstendelsfinale"][series.rounds-series.round]||"Runde "+series.round):settings.mode==="league"?"Liga · "+({regular:"Ligakamp",semifinal:"Semifinale",final:"Finale"}[series.leagueStage]||"Ligakamp"):settings.mode==="survival"?"Overlevelse · trinn "+series.round+"/8":settings.mode==="daily"?"Dagens utfordring · "+series.day:modeNames[settings.mode]||"Klassisk";byId("hintBtn").disabled=!canHint();byId("coachBtn").disabled=!canHint();byId("replayBtn").disabled=!replays.length;byId("freeBtn").classList.toggle("active",freeLayout);byId("zoomLabel").textContent=Math.round((settings.autoFit==="on"&&!freeLayout?fitFactor:boardZoom)*100)+" %";byId("gamePill").textContent=settings.mode==="puzzle"?"Solo · Puslespill":"1 spiller · "+(players.length-1)+" motspillere";byId("ruleHand").textContent=settings.handSize;byId("ruleOpening").textContent=openingTarget();byId("rulePenalty").textContent=settings.penalty;byId("roundInfo").textContent="Runde "+series.round+" av "+series.rounds+" · "+({easy:"Lett",normal:"Middels",hard:"Vanskelig",expert:"Ekspert",master:"Mester",grandmaster:"Stormester"}[settings.mode==="league"||settings.mode==="survival"?botLevel(players[1]):settings.difficulty]);const list=byId("scoreList");list.replaceChildren();players.forEach((p,i)=>{if(settings.mode==="puzzle"&&i>0)return;const row=document.createElement("div");row.className="scoreline";const a=document.createElement("span"),b=document.createElement("strong");a.textContent=p.name;b.textContent=(series.total[i]>=0?"+":"")+(series.total[i]||0);row.append(a,b);list.append(row)});const h=byId("history");h.replaceChildren();history.slice(0,14).forEach(s=>{const d=document.createElement("div");d.textContent=s;h.append(d)});const points=staged.reduce((n,g)=>n+(meldCheck(g.tiles)?.points||0),0);byId("openingProgress").textContent=players[0].opened?"Åpnet ✓":"Åpning: "+points+" / "+openingTarget();byId("stepUndo").disabled=!activeHuman()||!undoStack.length;byId("stepRedo").disabled=!activeHuman()||!redoStack.length;byId("returnBtn").disabled=!activeHuman()||!selected.size;byId("autoPlace").disabled=!activeHuman()||competitive()||!selected.size;byId("selectHand").disabled=!activeHuman();byId("timerText").classList.toggle("urgent",timerSeconds!==null&&timerSeconds<=10);byId("playAgain").textContent=canContinue()?"Neste runde":"Spill igjen"}
function fillMenu(){fillDisplay();byId("adaptiveSetting").value=settings.adaptive==="on"?"on":"off";byId("cupSizeSetting").value=String([8,16,32].includes(Number(settings.cupSize))?settings.cupSize:8);byId("hapticSetting").value=settings.haptic==="on"?"on":"off";byId("customFelt").value=settings.customFelt==="on"?"on":"off";byId("feltColor").value=/^#[0-9a-f]{6}$/i.test(settings.feltColor)?settings.feltColor:"#24553f";byId("rematchBtn").disabled=!rematchAvailable();byId("soundVolume").value=V11.volume(settings.soundVolume,70);byId("musicVolume").value=V11.volume(settings.musicVolume,40);for(const [id,key] of Object.entries({nameSetting:"name",playerSetting:"players",difficultySetting:"difficulty",timeSetting:"time",roundSetting:"rounds",speedSetting:"speed",themeSetting:"theme",soundSetting:"sound",motionSetting:"motion",modeSetting:"mode",tileSetting:"tile",sizeSetting:"size",openingSetting:"opening",handSetting:"handSize",penaltySetting:"penalty",puzzleSetting:"puzzle",avatarSetting:"avatar",titleSetting:"title",musicSetting:"music",autoTidySetting:"autoTidy"}))byId(id).value=settings[key];byId("resumeBtn").disabled=!started;byId("resumeBtn").textContent=finished?(canContinue()?"Neste runde":"Se resultat"):"Fortsett spill";byId("applyBtn").disabled=false;byId("profileStats").textContent="Statistikk · "+profile.games+" runder · "+profile.wins+" seire · "+(profile.games?Math.round(100*profile.wins/profile.games):0)+" % seiersprosent · beste runde "+profile.best+" poeng · sammenlagt "+profile.points+" poeng · "+profile.tournamentWins+"/"+profile.tournaments+" turneringer vunnet. Utmerkelser: "+([profile.wins>=1?"Første seier":null,profile.wins>=10?"Ti seire":null,profile.best>=100?"100-poengsrunde":null,profile.tournamentWins>=1?"Turneringsmester":null].filter(Boolean).join(" · ")||"Ingen ennå");fillOpponents();modeDescription();profilePanel();renderV4();renderV5();renderCareerV6()}
function showMenu(){byId("mobileQuick").hidden=true;document.body.classList.remove("mobile-info-open","mobile-tools-open");byId("mobileTools").setAttribute("aria-expanded","false");byId("mobileInfo").setAttribute("aria-expanded","false");stopMusic();pauseMetrics();paused=true;stopClock();if(botTimerId){clearTimeout(botTimerId);botTimerId=null}saveGame();fillMenu();showHomePage("play");byId("menu").classList.add("show")}
function resume(){if(!started)return;paused=false;resumeMetrics();if(!finished)startMusic();byId("menu").classList.remove("show");if(finished){if(canContinue())nextRound();else byId("overlay").classList.add("show");return}byId("overlay").classList.remove("show");if(current===0){busy=false;startClock(true);renderAll()}else{busy=true;renderAll();scheduleBot(settings.speed)}}
function readSettings(all){const extras={adaptive:byId("adaptiveSetting").value,cupSize:Number(byId("cupSizeSetting").value),haptic:byId("hapticSetting").value,customFelt:byId("customFelt").value,feltColor:byId("feltColor").value,soundVolume:V11.volume(byId("soundVolume").value,70),musicVolume:V11.volume(byId("musicVolume").value,40),speed:Number(byId("speedSetting").value),theme:byId("themeSetting").value,sound:byId("soundSetting").value,motion:byId("motionSetting").value,tile:byId("tileSetting").value,size:Number(byId("sizeSetting").value)||1,avatar:byId("avatarSetting").value,title:byId("titleSetting").value,music:byId("musicSetting").value,autoTidy:byId("autoTidySetting").value};if(!unlocked(extras.avatar))extras.avatar="initial";if(!unlocked(extras.title))extras.title="rookie";if(!unlocked(extras.theme))extras.theme="green";if(!unlocked(extras.tile))extras.tile="classic";settings={...settings,...extras,...(all?{name:byId("nameSetting").value.trim()||"Deg",players:Number(byId("playerSetting").value),difficulty:byId("difficultySetting").value,time:Number(byId("timeSetting").value),rounds:Number(byId("roundSetting").value),mode:byId("modeSetting").value,opening:Number(byId("openingSetting").value),handSize:Number(byId("handSetting").value),penalty:Number(byId("penaltySetting").value),puzzle:Number(byId("puzzleSetting").value),opponents:[...byId("opponentChoices").querySelectorAll("input:checked")].map(i=>i.value)}:{})};if(all)normalizeMode();store("rummy16.settings",settings);applyTheme()}
function startSeries(reuse=false){if(started&&!finished&&!window.confirm("Starte nytt spill og erstatte den pågående runden?"))return;if(reuse===true){fillMenu();normalizeMode();store("rummy16.settings",settings);applyTheme()}else readSettings(true);if(!prepareSeries())return;history=[];started=true;paused=false;byId("menu").classList.remove("show");newGame()}
function nextRound(){if(series.training){newGame();return}if(settings.mode==="league"){if(!prepareSeries())return;history=[];paused=false;newGame();return}if(canContinue()){series.round++;paused=false;newGame()}else{if(!prepareSeries())return;history=[];paused=false;newGame()}}
function dragStart(e,tile){if(!activeHuman()){e.preventDefault();return}dragged=tile.id;if(!selected.has(tile.id)){selected.clear();selected.add(tile.id)}e.dataTransfer.setData("text/plain",String(tile.id));e.dataTransfer.effectAllowed="move";e.currentTarget.classList.add("dragging");for(const el of document.querySelectorAll("[data-tile-id]"))if(selected.has(Number(el.dataset.tileId)))el.classList.add("dragging")}
function dropZone(el,callback){el.addEventListener("dragover",e=>{if(!activeHuman()||dragged===null)return;e.preventDefault();e.stopPropagation();el.classList.add("drop-target");e.dataTransfer.dropEffect="move"});el.addEventListener("dragleave",e=>{if(!el.contains(e.relatedTarget))el.classList.remove("drop-target")});el.addEventListener("drop",e=>{if(!activeHuman()||dragged===null)return;e.preventDefault();e.stopPropagation();el.classList.remove("drop-target");callback(e);dragged=null;renderAll()})}

function setStatus(message){byId("status").textContent=message;byId("focusStatus").textContent=message;byId("focusStatus").title=message}
function cloneTile(tile){return {id:tile.id,value:tile.value,color:tile.color,jokerAs:tile.jokerAs?{value:tile.jokerAs.value,color:tile.jokerAs.color}:null}}
function cloneBoard(groups){return groups.map(g=>({id:g.id,tiles:g.tiles.map(cloneTile)}))}
function makeGroup(tiles){return {id:nextGroupId++,tiles:tiles.slice()}}
function shuffle(list){for(let i=list.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[list[i],list[j]]=[list[j],list[i]]}return list}
function sortHand(hand,explicit=false){if(players[0]?.hand===hand&&sortMode==="manual")return;hand.sort((a,b)=>{const ca=a.color==="joker"?4:colors.indexOf(a.color),cb=b.color==="joker"?4:colors.indexOf(b.color);if(players[0]?.hand===hand&&sortMode==="value")return (a.color==="joker"?99:a.value)-(b.color==="joker"?99:b.value)||ca-cb;return ca-cb||a.value-b.value})}
function makeBag(){let id=0;const bag=[];for(const color of colors){for(let copy=0;copy<2;copy++){for(let value=1;value<=13;value++)bag.push({id:id++,value,color,jokerAs:null})}}bag.push({id:id++,value:0,color:"joker",jokerAs:null},{id:id++,value:0,color:"joker",jokerAs:null});return shuffle(bag)}
function drawFor(player,count){
 const human=player===players[0];if(human){drawnIds.clear();drawAnimationIds.clear()}
 for(let i=0;i<count&&stock.length;i++){const t=stock.pop();player.hand.push(t);if(human){drawnIds.add(t.id);drawAnimationIds.add(t.id)}}
 sortHand(player.hand)
}
function newGame(){
  botMoves=[];fitSignature="";archiveSeq=0;series.archiveDate=dayKey();series.archiveStartedAt=new Date().toISOString();series.matchId=Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);metrics=V4.freshMetrics();analysisTurns=[];turnOpportunity=null;resultMeta=null;activeSince=null;drawnIds.clear();drawAnimationIds.clear();playedFlash.clear();botReactions={};if(settings.mode==="knockout"&&series.round===1)series.eventKey=V4.tournament().key;
  stopClock();if(botTimerId){clearTimeout(botTimerId);botTimerId=null}
  series.startSeed=Number.isInteger(series.rematchSeed)?series.rematchSeed:settings.mode==="daily"?seedFrom(series.day||dayKey()):seedFrom(series.matchId);randomSeed=series.startSeed;stock=makeBag();board=[];staged=[];selected=new Set();finished=false;busy=false;editingTable=false;workingBoard=null;resumeMetrics();startMusic();
  turnStartBoard=[];turnStartHand=[];targetGroupId=null;nextGroupId=0;passesAtEmptyPool=0;timerSeconds=null;
  players=[{name:settings.name,hand:[],human:true,opened:false,score:0},...(series.rematchRoster?series.rematchRoster.map(id=>roster.find(b=>b.id===id)).filter(Boolean):chooseBots()).map(b=>({...b,hand:[],human:false,opened:false,score:0}))];undoStack=[];redoStack=[];groupOrder=[];groupPositions={};replays=[];markedHint.clear();lastBotIds.clear();roundWinner=null;byId("overlay").classList.remove("show");if(settings.mode==="puzzle"){setupPuzzle();return}if(Number.isInteger(series.rematchDealSeed))randomSeed=series.rematchDealSeed;series.dealSeed=randomSeed;series.adaptiveLevel=settings.mode==="classic"&&settings.adaptive==="on"?V12.adaptive(profile.matches,settings.difficulty):null;log("Runde "+series.round+" starter · "+settings.handSize+" brikker hver.");
  const picks=players.map(()=>stock.pop());const high=Math.max(...picks.map(t=>t.value));const candidates=picks.map((t,i)=>t.value===high?i:-1).filter(i=>i>=0);
  current=candidates[Math.floor(rand()*candidates.length)];stock.push(...picks);shuffle(stock);
  for(let n=0;n<settings.handSize;n++)for(const p of players)p.hand.push(stock.pop());
  players.forEach(p=>sortHand(p.hand,true));snapshot("Runden starter");byId("overlay").classList.remove("show");
  renderAll();
  if(current===0){startHumanTurn();setStatus("Du trakk høyest og starter. Åpningskrav: "+openingTarget()+" poeng.");renderAll()}
  else{busy=true;setStatus(players[current].name+" trakk høyest og starter.");renderAll();scheduleBot()}
}
const {meldCheck,stampGroup,findMelds,openingMelds,removeTiles}=globalThis.RummyRules;
function tileLabel(tile){
  if(tile.color==="joker")return tile.jokerAs?"Joker ("+colorNames[tile.jokerAs.color]+" "+tile.jokerAs.value+")":"Joker";
  return colorNames[tile.color]+" "+tile.value;
}
function makeTile(tile,button,selectedNow,editable){
  const el=document.createElement(button?"button":"span");el.className="tile "+tile.color+(settings.moveMarks==="on"&&lastBotIds.has(tile.id)?" last-played":"")+(markedHint.has(tile.id)?" suggested":"")+(button?" tile-button":"")+(selectedNow?" selected":"");if(button)el.type="button";if(playedFlash.has(tile.id))el.classList.add("table-arrival");
  if(tile.color==="joker"){el.textContent="★";const small=document.createElement("small");small.textContent=tile.jokerAs?colorNames[tile.jokerAs.color].slice(0,1)+" "+tile.jokerAs.value:"JOKER";el.title=tileLabel(tile);el.appendChild(small)}
  else el.textContent=String(tile.value);
  el.title=tileLabel(tile);el.dataset.moveId=String(tile.id);el.setAttribute("aria-label",tileLabel(tile));if(button)el.setAttribute("aria-pressed",String(selectedNow));
  if(button&&editable){el.addEventListener("click",e=>{if(e.shiftKey)return;toggleSelection(tile.id)});el.addEventListener("pointerdown",e=>{if(!e.shiftKey||e.button!==0)return;e.preventDefault();picking=true;pickValue=!selected.has(tile.id);if(pickValue)selected.add(tile.id);else selected.delete(tile.id);el.classList.toggle("selected",pickValue);el.draggable=false});el.addEventListener("pointerenter",e=>{if(!picking||!e.buttons)return;if(pickValue)selected.add(tile.id);else selected.delete(tile.id);el.classList.toggle("selected",pickValue)});el.draggable=!window.matchMedia("(pointer: coarse)").matches;el.dataset.tileId=tile.id;el.addEventListener("dragstart",e=>dragStart(e,tile));el.addEventListener("dragend",()=>{dragged=null;el.classList.remove("dragging");renderAll()})}
  return el;
}
function renderMeld(group,pending,editable){
  const checked=meldCheck(group.tiles);const card=document.createElement("div");
  card.dataset.groupId=group.id;card.className="meld"+(pending?" pending":"")+(editable&&targetGroupId===group.id?" target":"")+(!checked?" invalid":"")+(settings.moveMarks==="on"&&group.tiles.some(t=>lastBotIds.has(t.id))?" fresh":"");if(editable&&!pending)dropZone(card,()=>{targetGroupId=group.id;moveSelectedToTarget()});if(pending){if(group.tiles.some(t=>selected.has(t.id)))card.classList.add("target");card.style.cursor="pointer";card.addEventListener("click",()=>{if(!activeHuman())return;const all=group.tiles.every(t=>selected.has(t.id));group.tiles.forEach(t=>all?selected.delete(t.id):selected.add(t.id));renderAll()})}
  const label=document.createElement("div");label.className="meld-label";if(!pending&&activeHuman()){const handle=document.createElement("span");handle.className="group-handle";handle.textContent="⠿";handle.title="Dra for å flytte gruppen";handle.style.cursor="grab";handle.draggable=!window.matchMedia("(pointer: coarse)").matches;handle.addEventListener("dragstart",e=>{draggedGroup=group.id;e.dataTransfer.setData("text/plain","group:"+group.id);e.dataTransfer.effectAllowed="move";e.stopPropagation()});handle.addEventListener("dragend",()=>{draggedGroup=null;renderAll()});label.append(handle);card.addEventListener("dragover",e=>{if(draggedGroup!==null){e.preventDefault();e.stopPropagation();card.classList.add("drop-target")}});card.addEventListener("drop",e=>{if(draggedGroup===null)return;if(freeLayout){placeGroup(e);return}e.preventDefault();e.stopPropagation();const all=orderGroups(editingTable?workingBoard:board).map(g=>g.id).filter(id=>id!==draggedGroup);const i=all.indexOf(group.id);all.splice(i<0?all.length:i,0,draggedGroup);groupOrder=all;draggedGroup=null;renderAll()})}
  const kind=document.createElement("span");kind.textContent=checked?checked.kind:(group.tiles.length<3?"Uferdig":"Ugyldig");
  const points=document.createElement("em");points.textContent=checked?checked.points+" poeng":"";
  label.append(kind,points);
  if(editable){
    const target=document.createElement("button");target.type="button";target.className="target-btn"+(targetGroupId===group.id?" active":"");target.textContent=targetGroupId===group.id?"Mål valgt":"Velg mål";
    target.addEventListener("click",event=>{event.stopPropagation();targetGroupId=group.id;renderAll()});label.appendChild(target);
  }
  card.appendChild(label);const tiles=document.createElement("div");tiles.className="tiles";
  (checked?checked.displayTiles:group.tiles).forEach(tile=>{const t=tile.color==="joker"&&checked?{...tile,jokerAs:checked.jokerAssignments[tile.id]}:tile;const el=makeTile(t,editable,selected.has(tile.id),editable);if(editable)el.addEventListener("contextmenu",e=>{e.preventDefault();if(!window.matchMedia("(pointer: coarse)").matches)splitAt(group.id,tile.id)});tiles.appendChild(el)});
  if(settings.moveMarks==="on"&&!renderingReplay){const marks=renderedMoveMarks;if(marks.groups.has(group.id)){card.classList.add("bot-changed");card.title="Endret i motspillernes siste trekk"}for(const el of tiles.children){const id=Number(el.dataset.moveId);if(marks.fresh.has(id))el.classList.add("bot-new");else if(marks.moved.has(id))el.classList.add("bot-moved")}}card.appendChild(tiles);return card;
}
function orderGroups(groups){if(settings.autoTidy==="on"&&!freeLayout&&!editingTable)return groups.slice().sort((a,b)=>{const x=meldCheck(a.tiles),y=meldCheck(b.tiles);return (x?.kind||"").localeCompare(y?.kind||"")||colors.indexOf(x?.displayTiles[0]?.color)-colors.indexOf(y?.displayTiles[0]?.color)||(x?.displayTiles[0]?.value||0)-(y?.displayTiles[0]?.value||0)||a.id-b.id});return groups.slice().sort((a,b)=>{const ai=groupOrder.indexOf(a.id),bi=groupOrder.indexOf(b.id);return (ai<0?100000+a.id:ai)-(bi<0?100000+b.id:bi)})}
function renderBoard(){
  renderedMoveMarks=V6.aggregateMoves(botMoves);const area=byId("board");const oldX=area.scrollLeft||0,oldY=area.scrollTop||0;area.replaceChildren();area.classList.toggle("free",freeLayout);area.style.setProperty?.("--zoom",String(settings.autoFit==="on"&&!freeLayout?1:boardZoom));const hint=byId("boardHint");
  hint.classList.toggle("visible",editingTable);
  if(editingTable){
    hint.textContent=targetGroupId!==null?"Mål valgt. Velg brikker fra hånden eller andre grupper, og trykk «Flytt valgte hit». Du kan også lage en ny gruppe.":"Klikk på brikker for å velge dem. Velg «Velg mål» på en gruppe for å legge brikker dit, eller lag en ny gruppe. Uferdige grupper kan stå slik mens du jobber.";
  }else hint.textContent="";
  hint.title=hint.textContent;
  const groups=editingTable?(workingBoard||[]):board;
  if(!groups.length&&!staged.length){const empty=document.createElement("div");empty.className="empty";empty.innerHTML='<div class="spark">✦</div><strong>Bordet er klart</strong><span>Legg ut den første gyldige gruppen eller rekken. Første utlegg må være minst '+openingTarget()+' poeng.</span>';area.appendChild(empty);fitBoard(true);return}
  const cards=orderGroups(groups).map(group=>renderMeld(group,false,editingTable&&activeHuman()));if(!editingTable)staged.forEach(group=>cards.push(renderMeld(group,true,false)));if(freeLayout){area.style.setProperty("--fit-scale","1");positionFree(area,cards)}else cards.forEach(card=>area.append(card));fitBoard(false);area.scrollLeft=oldX;area.scrollTop=oldY;
}
function renderPlayers(){
  const seats=[{index:3,id:"seatWest"},{index:1,id:"seatNorth"},{index:2,id:"seatEast"}];
  seats.forEach(seatInfo=>{
    const p=settings.mode==="puzzle"?null:players[seatInfo.index];const seat=byId(seatInfo.id);seat.hidden=!p;if(!p){seat.replaceChildren();return}seat.className="seat seat-"+seatInfo.id.slice(4).toLowerCase()+(seatInfo.index===current?" active":"");seat.replaceChildren();
    const head=document.createElement("div");head.className="seat-head";
    const avatar=makePortrait(p.id,p.name);
    const copy=document.createElement("div");copy.className="seat-copy";
    const name=document.createElement("strong");name.textContent=p.name;
    const status=document.createElement("span");status.textContent=seatInfo.index===current?"Spiller nå":p.opened?"Har åpnet":"Må åpne med "+openingTarget();if(p.label)status.textContent+=" · "+p.label;
    copy.append(name,status);
    const count=document.createElement("div");count.className="seat-count";count.textContent=p.hand.length+" brikker";
    head.append(avatar,copy,count);seat.appendChild(head);if(botReactions[p.id]){const note=document.createElement("div");note.className="bot-reaction";note.textContent=botReactions[p.id];seat.append(note)}
    const rack=document.createElement("div");rack.className="seat-rack";rack.setAttribute("aria-label",p.hand.length+" skjulte brikker");
    const visible=Math.min(6,p.hand.length);
    for(let n=0;n<visible;n++){const back=document.createElement("span");back.className="back-tile";back.textContent="R";back.setAttribute("aria-hidden","true");rack.appendChild(back)}
    seat.appendChild(rack);
  });
}
function renderHand(){
  byId("humanRack").querySelector(".rack-player strong").textContent=settings.name;byId("humanAvatar").textContent=settings.name.slice(0,2).toUpperCase();byId("humanAvatar").dataset.look=settings.avatar||"initial";byId("humanTitle").textContent=V4.collections.find(c=>c.key===settings.title)?.name||"Nykommer";
  const area=byId("hand"),oldX=area.scrollLeft,oldY=area.scrollTop;area.replaceChildren();const active=activeHuman();const hand=players[0].hand;sortHand(hand);
  let newest=null;
  hand.forEach(tile=>{const button=makeTile(tile,true,selected.has(tile.id),active);button.disabled=!active;
   if(drawnIds.has(tile.id)){button.classList.add("new-draw");button.title="NY · "+tileLabel(tile);button.setAttribute("aria-label","Ny brikke · "+tileLabel(tile))}
   if(drawAnimationIds.has(tile.id)){button.classList.add("draw-arrival");newest=button}
   area.appendChild(button)
  });
  area.scrollLeft=oldX;area.scrollTop=oldY;
  if(newest){const a=area.getBoundingClientRect(),r=newest.getBoundingClientRect();if(r.right>a.right)area.scrollLeft+=r.right-a.right+4;else if(r.left<a.left)area.scrollLeft-=a.left-r.left+4;if(r.bottom>a.bottom)area.scrollTop+=r.bottom-a.bottom+4;else if(r.top<a.top)area.scrollTop-=a.top-r.top+4;drawAnimationIds.clear()}
  const recent=hand.filter(t=>drawnIds.has(t.id)),notice=byId("lastDraw");notice.hidden=!recent.length;
  notice.textContent=recent.length?"NY · "+recent.map(tileLabel).join(", "):"";notice.title=notice.textContent;
  byId("handCount").textContent="("+hand.length+")";for(const [id,mode] of [["sortColor","color"],["sortValue","value"],["sortManual","manual"]]){byId(id).classList.toggle("active",sortMode===mode);byId(id).setAttribute("aria-pressed",String(sortMode===mode))}
  byId("selectHint").textContent=selected.size?selected.size+" valgt · "+(editingTable?"velg nytt sett eller mål":"velg minst 3"):"Velg brikker";
}
function boardSignature(groups){
  return groups.map(g=>g.tiles.map(t=>t.id+(t.jokerAs?":"+t.jokerAs.value+":"+t.jokerAs.color:"")).sort().join(",")).sort().join("|");
}
function tableChanged(){return editingTable&&boardSignature(workingBoard||[])!==boardSignature(turnStartBoard)}
function renderActions(){
  const active=activeHuman();const split=byId("mobileSplit");split.hidden=!editingTable;split.disabled=!active||selected.size!==1||!(workingBoard||[]).some(g=>g.tiles.some(t=>selected.has(t.id))&&meldCheck(g.tiles)?.kind==="Rekke");byId("stockButton").disabled=!active||settings.mode==="puzzle"||staged.length>0||tableChanged();const p=players[0];byId("humanRack").classList.toggle("active-rack",active);byId("humanTurnTag").textContent=active?"Din tur":"Venter";
  if(editingTable&&p.opened){
    byId("layBtn").textContent="Lag ny gruppe";byId("undoBtn").textContent="Flytt valgte hit";byId("rollbackBtn").style.display="inline-block";
    byId("layBtn").disabled=!active||selected.size===0;byId("undoBtn").disabled=!active||selected.size===0||targetGroupId===null;
    byId("endBtn").textContent=tableChanged()?"Kontroller og avslutt":"Trekk brikke og avslutt tur";
  }else{
    byId("layBtn").textContent="Legg ut valgte";byId("undoBtn").textContent="Ta tilbake utlegg";byId("rollbackBtn").style.display="none";
    byId("layBtn").disabled=!active||selected.size<3;byId("undoBtn").disabled=!active||staged.length===0;
    byId("endBtn").textContent=staged.length?"Legg ut og avslutt tur":"Trekk brikke og avslutt tur";
  }
  if(settings.mode==="puzzle")byId("endBtn").textContent="Kontroller løsning";byId("endBtn").disabled=!active;byId("turnText").textContent=current===0?"Din tur":players[current].name;byId("stockCount").textContent=stock.length;
  byId("timerText").textContent=timerSeconds===null?"—":timerSeconds+"s";byId("endBtn").dataset.short=settings.mode==="puzzle"?"Kontroller":(staged.length||tableChanged())?"Avslutt":"Trekk";byId("layBtn").dataset.short=editingTable?"Ny gruppe":"Legg ut";byId("undoBtn").dataset.short=editingTable?"Flytt hit":"Ta tilbake";document.body.classList.toggle("mobile-target-ready",editingTable&&targetGroupId!==null&&selected.size>0);
}
function renderAll(){if(!players.length)return;byId("coachPanel").hidden=true;if(Date.now()>flashUntil)playedFlash.clear();renderPlayers();renderMoveStrip();renderHand();renderActions();renderExtras();renderBoard();saveGame()}
function toggleSelection(id){if(!activeHuman())return;markedHint.clear();if(selected.has(id))selected.delete(id);else selected.add(id);renderSelectionOnly()}
function startHumanTurn(){
  if(current!==0||finished)return;
  busy=false;turnHandCount=players[0].hand.length;turnOpportunity={...V5.bestSimple(players[0].hand,board,players[0].opened,openingTarget()),startTiles:players[0].hand.map(cloneTile),startBoard:cloneBoard(board),opening:openingTarget(),opened:players[0].opened};selected.clear();markedHint.clear();targetGroupId=null;staged=[];undoStack=[];redoStack=[];
  editingTable=players[0].opened;
  if(editingTable){turnStartBoard=cloneBoard(board);turnStartHand=players[0].hand.map(cloneTile);workingBoard=cloneBoard(board)}
  else{workingBoard=null;turnStartBoard=[];turnStartHand=[]}
  startClock();renderAll();
}
function stopClock(){if(timerInterval){clearInterval(timerInterval);timerInterval=null}}
function startClock(resumeClock=false){stopClock();if(!resumeClock)timerSeconds=settings.time||null;if(resumeClock&&timerSeconds===0){timeExpired();return}if(!timerSeconds){timerSeconds=null;renderActions();return}renderActions();timerInterval=setInterval(()=>{if(paused||timerSeconds===null)return;timerSeconds--;byId("timerText").textContent=timerSeconds+"s";byId("timerText").classList.toggle("urgent",timerSeconds<=10);if(timerSeconds<=0){timeExpired()}else saveGame()},1000)}
function stageSelected(){
  if(current!==0||busy||finished||players[0].opened)return;
  const chosen=players[0].hand.filter(t=>selected.has(t.id));const checked=meldCheck(chosen);
  if(!checked){setStatus("De valgte brikkene danner ikke en gyldig gruppe eller rekke.");return}
  checkpoint();sound("tile");chosen.forEach(t=>playedFlash.add(t.id));flashUntil=Date.now()+350;const group=makeGroup(chosen);stampGroup(group);players[0].hand=players[0].hand.filter(t=>!selected.has(t.id));staged.push(group);selected.clear();sortHand(players[0].hand);
  const total=staged.reduce((sum,g)=>sum+meldCheck(g.tiles).points,0);
  setStatus(total<openingTarget()?"Utlegget er "+total+" av "+openingTarget()+" poeng. Legg til flere gyldige grupper.":"Åpningskravet er nådd. Avslutt turen for å åpne.");renderAll();
}
function restoreStaged(){staged.forEach(g=>{for(const tile of g.tiles)if(tile.color==="joker")tile.jokerAs=null;players[0].hand.push(...g.tiles)});staged=[];selected.clear();sortHand(players[0].hand)}
function undoStaged(){
  if(current!==0||busy||finished)return;
  if(editingTable){rollbackTable();return}
  if(!staged.length)return;checkpoint();restoreStaged();setStatus("Utlegget er tatt tilbake.");renderAll();
}
function selectedItems(){
  const result=[];
  if(editingTable){
    for(const group of workingBoard||[])for(const tile of group.tiles)if(selected.has(tile.id))result.push({tile,source:"board",groupId:group.id});
  }
  for(const tile of players[0].hand)if(selected.has(tile.id))result.push({tile,source:"hand",groupId:null});
  return result;
}
function moveSelectedToNew(){
  if(!editingTable||!activeHuman())return;
  const items=selectedItems();if(!items.length){setStatus("Velg minst én brikke først.");return}
  checkpoint();sound("tile");const ids=new Set(items.map(item=>item.tile.id));
  for(const item of items)if(item.source==="board"&&item.tile.color==="joker")item.tile.jokerAs=null;
  for(const group of workingBoard)group.tiles=group.tiles.filter(tile=>!ids.has(tile.id));
  workingBoard=workingBoard.filter(group=>group.tiles.length>0);
  players[0].hand=players[0].hand.filter(tile=>!ids.has(tile.id));
  items.forEach(item=>playedFlash.add(item.tile.id));flashUntil=Date.now()+350;workingBoard.push(makeGroup(items.map(item=>item.tile)));selected.clear();targetGroupId=null;sortHand(players[0].hand);
  setStatus("Brikkene er flyttet til en ny gruppe. Fortsett å bygge til alle gruppene er gyldige.");renderAll();
}
function moveSelectedToTarget(){
  if(!editingTable||!activeHuman()||targetGroupId===null)return;
  const targetId=targetGroupId;const items=selectedItems().filter(item=>!(item.source==="board"&&item.groupId===targetId));
  if(!items.length){setStatus("Velg brikker fra hånden eller fra en annen gruppe.");return}
  if(!workingBoard.some(g=>g.id===targetId)){targetGroupId=null;setStatus("Velg en gruppe på bordet først.");renderAll();return}
  checkpoint();sound("tile");const ids=new Set(items.map(item=>item.tile.id));
  for(const item of items)if(item.source==="board"&&item.tile.color==="joker")item.tile.jokerAs=null;
  for(const group of workingBoard)group.tiles=group.tiles.filter(tile=>!ids.has(tile.id));
  workingBoard=workingBoard.filter(group=>group.tiles.length>0);
  players[0].hand=players[0].hand.filter(tile=>!ids.has(tile.id));
  const target=workingBoard.find(group=>group.id===targetId);
  if(!target){setStatus("Målgruppen ble fjernet. Lag en ny gruppe med de valgte brikkene.");renderAll();return}
  items.forEach(item=>playedFlash.add(item.tile.id));flashUntil=Date.now()+350;target.tiles.push(...items.map(item=>item.tile));selected.clear();sortHand(players[0].hand);
  setStatus("Brikkene er flyttet til målgruppen. Du kan fortsatt splitte og flytte flere.");renderAll();
}
function rollbackTable(){
  if(!editingTable)return;checkpoint();board=cloneBoard(turnStartBoard);players[0].hand=turnStartHand.map(cloneTile);workingBoard=cloneBoard(turnStartBoard);
  selected.clear();targetGroupId=null;sortHand(players[0].hand);setStatus("Denne turens flyttinger er angret.");renderAll();
}
function tileIds(groups){return new Set(groups.flatMap(group=>group.tiles.map(tile=>tile.id)))}
function validateWorkingBoard(){
  if(!workingBoard||!workingBoard.length)return {ok:false,message:"Bordet må inneholde gyldige grupper."};
  const seen=new Set();
  for(const group of workingBoard){
    if(group.tiles.length<3)return {ok:false,message:"En gruppe har færre enn tre brikker. Flytt dem videre eller angre turen."};
    const checked=meldCheck(group.tiles);if(!checked)return {ok:false,message:"En gruppe på bordet er ugyldig. Flytt brikker eller angre turen."};
    for(const tile of group.tiles){if(seen.has(tile.id))return {ok:false,message:"En brikke er brukt mer enn én gang."};seen.add(tile.id)}
  }
  const required=tileIds(turnStartBoard);for(const id of required)if(!seen.has(id))return {ok:false,message:"Alle brikkene som lå på bordet, må fortsatt inngå i en gyldig gruppe."};
  const startingHandIds=new Set(turnStartHand.map(tile=>tile.id));const playedIds=[...startingHandIds].filter(id=>!players[0].hand.some(tile=>tile.id===id));
  if(!playedIds.length)return {ok:false,message:"Du må bruke minst én brikke fra hånden når du legger om bordet."};
  for(const id of playedIds)if(!seen.has(id))return {ok:false,message:"Alle brikkene du har lagt ut fra hånden må være med i gyldige grupper."};
  for(const group of workingBoard)stampGroup(group);
  return {ok:true};
}
function tilePoints(tile){return tile.color==="joker"?30:tile.value}
function finish(winnerIndex,exhausted){if(finished)return;pauseMetrics();stopMusic();const levelBefore=level();roundWinner=winnerIndex;
  stopClock();if(botTimerId){clearTimeout(botTimerId);botTimerId=null}finished=true;busy=false;editingTable=false;workingBoard=null;timerSeconds=null;
  const totals=players.map(p=>p.hand.reduce((sum,tile)=>sum+tilePoints(tile),0));let lines=[];
  if(exhausted){
    const low=totals[winnerIndex];let winnerScore=0;
    players.forEach((p,i)=>{if(i===winnerIndex)return;const difference=totals[i]-low;p.score=-difference;winnerScore+=difference});
    players[winnerIndex].score=winnerScore;
  }else{
    const winnerScore=totals.reduce((sum,value,i)=>sum+(i===winnerIndex?0:value),0);
    players.forEach((p,i)=>p.score=i===winnerIndex?winnerScore:-totals[i]);
  }
  series.total=players.map((p,i)=>(series.total[i]||0)+p.score);if(settings.mode==="knockout"&&series.cup){V12.cupAdvance(series.cup,winnerIndex===0);profile.lastCup=JSON.parse(JSON.stringify(series.cup));store("rummy16.profile",profile)}const gained=recordResult(winnerIndex);sound(winnerIndex===0?"win":"draw");log(players[winnerIndex].name+" vant runde "+series.round+".");snapshot("Runden er ferdig");archiveSummary(winnerIndex,exhausted);
  lines=players.map(p=>p.name+": "+(p.score>=0?"+":"")+p.score+" poeng");
  byId("resultTitle").textContent=winnerIndex===0?"Du vant!":players[winnerIndex].name+" vant!";
  byId("resultText").textContent=exhausted?players[winnerIndex].name+" hadde lavest brikkeverdi da ingen kunne spille videre.":"Runden er ferdig."
  if(settings.mode==="puzzle"&&series.training){byId("resultTitle").textContent=winnerIndex===0?"Trening bestått!":"Prøv igjen";byId("resultText").textContent="Mål: "+series.training.target+" brikker. Du la ut "+metrics.tiles+". Ingen XP eller rating."}else if(settings.mode==="puzzle"){byId("resultTitle").textContent=winnerIndex===0?"Oppgave løst!":"Prøv igjen";byId("resultText").textContent=winnerIndex===0?"Alle brikkene er lagt ut i en gyldig løsning.":"Oppgaven må løses på én tur."}else if(settings.mode==="knockout"){byId("resultTitle").textContent=winnerIndex!==0?"Slått ut":series.round===series.rounds?"Turneringsmester!":"Videre til neste runde";}if(settings.mode==="league")byId("resultText").textContent=profile.league?.phase==="finished"?"Ligasesongen er ferdig.":"Resultatet er registrert i ligaen.";if(settings.mode==="survival")byId("resultText").textContent=winnerIndex!==0?"Forsøket er over · "+Math.max(0,series.round-1)+" seire.":series.round===8?"Alle åtte trinn fullført!":"Trinn "+series.round+" fullført.";if(series.round===series.rounds&&series.rounds>1&&!["knockout","survival","league"].includes(settings.mode)){const high=Math.max(...series.total);const leaders=players.filter((p,i)=>series.total[i]===high).map(p=>p.name);byId("resultText").textContent+=" · Sammenlagt: "+leaders.join(" og ")+" ("+high+" poeng)."}resultMeta={xp:gained,levelBefore,levelAfter:level()};renderResultV5();byId("overlay").classList.add("show");setStatus(players[winnerIndex].name+" vant runden.");renderAll();
}
function endByLowest(){let winner=0;let lowest=Infinity;players.forEach((p,i)=>{const total=p.hand.reduce((sum,t)=>sum+tilePoints(t),0);if(total<lowest){lowest=total;winner=i}});finish(winner,true)}
function beginBotTurns(message){
  botMoves=[];
  stopClock();timerSeconds=null;editingTable=false;workingBoard=null;turnStartBoard=[];turnStartHand=[];staged=[];selected.clear();targetGroupId=null;
  current=(current+1)%players.length;busy=true;renderAll();setStatus(message+" Motspillerne spiller …");scheduleBot();
}
function completeHumanTurn(played,message){
  const diff=turnHandCount-players[0].hand.length,placed=played?Math.max(0,diff):0,drawn=played?0:Math.max(0,-diff);
  V4.addTurn(metrics,placed,drawn);
  if(played||!drawn){drawnIds.clear();drawAnimationIds.clear()}
  if(turnOpportunity){
   const remaining=new Set(players[0].hand.map(t=>t.id)),before=Array.isArray(turnOpportunity.startTiles)?turnOpportunity.startTiles:null;
   const used=played&&before?before.filter(t=>!remaining.has(t.id)):[];
   analysisTurns.push({turn:metrics.turns,played:placed,available:turnOpportunity.count,kind:turnOpportunity.kind,examples:turnOpportunity.examples||[],used:used.map(tileLabel),points:used.length?used.reduce((n,t)=>n+tilePoints(t),0):null,opening:played&&turnOpportunity.opened===false&&players[0].opened,drawn,timedOut:message.startsWith("Tidsavbrudd")});
   if(analysisTurns.length>150)analysisTurns.shift()
  }
  if(drawn){const recent=players[0].hand.filter(t=>drawnIds.has(t.id));if(recent.length&&!message.startsWith("Tidsavbrudd"))message="Du trakk "+recent.map(tileLabel).join(", ")+"."}
  log(settings.name+": "+message);snapshot(message,metrics.turns);sound(played?"tile":"draw");const p=players[0];if(settings.mode==="puzzle"){finish(played&&(series.training?placed>=series.training.target:p.hand.length===0)?0:1,false);return}if(p.hand.length===0){finish(0,false);return}
  if(played||stock.length>0)passesAtEmptyPool=0;
  else if(stock.length===0){passesAtEmptyPool++;if(passesAtEmptyPool>=players.length){endByLowest();return}}
  else passesAtEmptyPool=0;
  beginBotTurns(message);
}
function endHumanTurn(){
  if(!activeHuman())return;const p=players[0];
  if(!p.opened){
    if(staged.length){
      const total=staged.reduce((sum,g)=>sum+meldCheck(g.tiles).points,0);
      if(total<openingTarget()){setStatus("Første melding må være minst "+openingTarget()+" poeng. Legg til grupper eller ta tilbake utlegget.");return}
      for(const group of staged){stampGroup(group);board.push(group)}staged=[];p.opened=true;selected.clear();editingTable=false;
      stopClock();setStatus("Første melding godkjent.");renderAll();completeHumanTurn(true,"Du åpnet med minst "+openingTarget()+" poeng.");return;
    }
    if(settings.mode==="puzzle"){completeHumanTurn(false,"Ingen gyldig løsning lagt ut.");return}if(stock.length){drawFor(p,1);passesAtEmptyPool=-1;setStatus("Du trakk én brikke.");}
    else setStatus("Bunken er tom. Du passer.");
    stopClock();completeHumanTurn(false,"Turen er over.");return;
  }
  if(editingTable&&tableChanged()){
    const validation=validateWorkingBoard();if(!validation.ok){setStatus(validation.message);return}
    const startingHandIds=new Set(turnStartHand.map(tile=>tile.id));const playedIds=[...startingHandIds].filter(id=>!p.hand.some(tile=>tile.id===id));
    if(!playedIds.length){setStatus("Du må legge ut minst én brikke fra hånden. Ellers kan du angre og trekke.");return}
    board=cloneBoard(workingBoard);editingTable=false;workingBoard=null;selected.clear();targetGroupId=null;stopClock();renderAll();completeHumanTurn(true,"Bordet er gyldig og turen er godkjent.");return;
  }
  if(settings.mode==="puzzle"){completeHumanTurn(false,"Ingen gyldig løsning lagt ut.");return}if(stock.length){drawFor(p,1);passesAtEmptyPool=-1;setStatus("Du trakk én brikke.");}
  else setStatus("Bunken er tom. Du passer.");
  editingTable=false;workingBoard=null;selected.clear();targetGroupId=null;stopClock();completeHumanTurn(false,"Turen er over.");
}
function timeExpired(){
  stopClock();const p=players[0];
  if(!p.opened&&staged.length&&staged.reduce((sum,g)=>sum+(meldCheck(g.tiles)?.points||0),0)>=openingTarget()){endHumanTurn();return}
  if(editingTable&&tableChanged()){const check=validateWorkingBoard();if(check.ok){endHumanTurn();return}}
  if(editingTable&&tableChanged()){
    board=cloneBoard(turnStartBoard);p.hand=turnStartHand.map(cloneTile);workingBoard=null;editingTable=false;selected.clear();targetGroupId=null;if(stock.length)passesAtEmptyPool=-1;drawFor(p,settings.penalty);
    setStatus("Tiden er ute. Bordet er gjenopprettet; straff opptil "+settings.penalty+" brikker.");renderAll();completeHumanTurn(false,"Tidsavbrudd: straffebrikker.");
  }else{
    if(editingTable){board=cloneBoard(turnStartBoard);p.hand=turnStartHand.map(cloneTile);workingBoard=null;editingTable=false}
    if(staged.length)restoreStaged();selected.clear();targetGroupId=null;if(stock.length){passesAtEmptyPool=-1;drawFor(p,1)}
    setStatus("Tiden er ute. Turen avsluttes med ett trekk fra bunken.");renderAll();completeHumanTurn(false,"Tidsavbrudd.");
  }
}
function tryExtendBoard(p){
 let played=false;const difficulty=botLevel(p),threatened=players.some(q=>q!==p&&q.hand.length<=4);
 while(p.hand.length){const best=globalThis.RummyAI.extensionChoice(p.hand,board,p.style,threatened,difficulty,rand);if(!best)break;best.group.tiles.push(best.tile);stampGroup(best.group);p.hand=p.hand.filter(t=>t.id!==best.tile.id);played=true;if(difficulty==="easy")break}
 return played;
}
function partitionTiles(tiles,budget){return globalThis.RummyAI.partition(tiles,budget)}
function botRearrange(p,expert,grand=false){
let attempts=0;const max=grand?180:expert?64:22;const singleBudget=grand?60:expert?22:max;
const hand=p.hand.slice().sort((a,b)=>tilePoints(b)-tilePoints(a));const candidates=board.slice().sort((a,b)=>Number(b.tiles.some(t=>t.color==="joker"))-Number(a.tiles.some(t=>t.color==="joker")));
function apply(groups,extra){if(++attempts>max)return false;const all=groups.flatMap(g=>g.tiles.map(t=>({...cloneTile(t),jokerAs:null}))).concat(extra.map(cloneTile));if(all.length>(grand?23:19))return false;const parts=partitionTiles(all,grand?2200:expert?1100:500);if(!parts)return false;const ids=new Set(groups.map(g=>g.id));board=board.filter(g=>!ids.has(g.id));parts.forEach(m=>{const g=makeGroup(m.tiles);stampGroup(g);board.push(g)});p.hand=p.hand.filter(t=>!extra.some(e=>e.id===t.id));return true}
single:for(const g of candidates){for(const t of hand){if(attempts>=singleBudget)break single;if(apply([g],[t]))return true}}
if(expert){for(const g of candidates.slice(0,10)){for(let i=0;i<Math.min(hand.length,8);i++)for(let j=i+1;j<Math.min(hand.length,8);j++){if(attempts>=(grand?100:36))break;if(apply([g],[hand[i],hand[j]]))return true}}for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++)for(const t of hand.slice(0,5)){if(attempts>=max)return false;if(candidates[i].tiles.length+candidates[j].tiles.length>(grand?20:14))continue;if(attempts>=(grand?155:54))break;if(apply([candidates[i],candidates[j]],[t]))return true}if(board.length<=3&&board.flatMap(g=>g.tiles).length<=17){for(const t of hand.slice(0,6))if(apply(board.slice(),[t]))return true}}
if(grand){for(const g of candidates.slice(0,8)){for(let i=0;i<Math.min(hand.length,6);i++)for(let j=i+1;j<Math.min(hand.length,6);j++)for(let k=j+1;k<Math.min(hand.length,6);k++){if(attempts>=max)return false;if(apply([g],[hand[i],hand[j],hand[k]]))return true}}}
return false}
function tryJokerSwap(p){
 if(p.hand.length<3)return false;
 for(const group of board){
  const check=meldCheck(group.tiles);if(!check)continue;
  for(const joker of group.tiles.filter(t=>t.color==="joker")){
   const fixed=check.jokerAssignments[joker.id];if(!fixed)continue;
   const replacement=p.hand.find(t=>t.color===fixed.color&&t.value===fixed.value);if(!replacement)continue;
   const next=group.tiles.map(t=>t.id===joker.id?replacement:t);if(!meldCheck(next))continue;
   const freed={...joker,jokerAs:null},available=p.hand.filter(t=>t.id!==replacement.id).concat(freed);
   const options=findMelds(available,500).filter(m=>m.tiles.some(t=>t.id===joker.id)).sort((a,b)=>b.tiles.length-a.tiles.length||b.points-a.points);
   const best=options[0];if(!best)continue;
   group.tiles=next;stampGroup(group);const fresh=makeGroup(best.tiles);stampGroup(fresh);board.push(fresh);
   const used=new Set([replacement.id,...best.tiles.map(t=>t.id)]);p.hand=p.hand.filter(t=>!used.has(t.id));return true;
  }
 }return false;
}
function botTurn(p){
let played=false;const level=botLevel(p),threatened=players.some(q=>q!==p&&q.hand.length<=4);
const put=melds=>{for(const m of melds){const g=makeGroup(m.tiles);stampGroup(g);board.push(g)}if(melds.length){p.hand=removeTiles(p.hand,melds);played=true}};
if(p.opened){
if((level==="grandmaster"||level==="master"||level==="expert"||p.style==="joker")&&tryJokerSwap(p))played=true;
const options=findMelds(p.hand);
if(["hard","expert","master","grandmaster"].includes(level)){
 const move=V11.jointPlan(p.hand,board,p.style,threatened,level);
 if(move.hand.length<p.hand.length){board=move.board;p.hand=move.hand;for(const m of move.melds){const group=makeGroup(m.tiles);stampGroup(group);board.push(group)}played=true}
}
else if(options.length){options.sort((a,b)=>globalThis.RummyAI.score(b,p.style,threatened)-globalThis.RummyAI.score(a,p.style,threatened));
put([level==="easy"?options[Math.floor(rand()*Math.min(4,options.length))]:options[0]]);
if(level==="normal"&&p.hand.length){const rest=findMelds(p.hand);rest.sort((a,b)=>globalThis.RummyAI.score(b,p.style,threatened)-globalThis.RummyAI.score(a,p.style,threatened));if(rest.length&&(p.style!=="safe"||threatened))put([rest[0]])}}
if(p.hand.length&&(level!=="easy"||!played)&&tryExtendBoard(p))played=true;
if((level==="hard"||level==="expert"||level==="master"||level==="grandmaster"||p.style==="joker"&&level!=="easy")&&p.hand.length){
for(let n=0;n<(level==="grandmaster"?5:level==="master"?3:level==="expert"?2:1);n++){if(!botRearrange(p,level==="expert"||level==="master"||level==="grandmaster",level==="grandmaster"))break;played=true;if(!p.hand.length)break}}
}else{const opening=openingMelds(p.hand,findMelds(p.hand),openingTarget());if(opening?.length){put(opening);p.opened=true}}
if(!played&&stock.length)drawFor(p,1);sortHand(p.hand);return played}
function scheduleBot(delay=settings.speed){if(botTimerId)clearTimeout(botTimerId);if(!paused&&!finished)botTimerId=setTimeout(runBot,Math.max(0,delay))}
function runBot(){
  botTimerId=null;if(finished||paused)return;const p=players[current];const poolBefore=stock.length;const before=new Set(p.hand.map(t=>t.id)),oldBoard=cloneBoard(board);const played=botTurn(p);const delta=V6.boardDelta(oldBoard,board);botMoves.push({name:p.name,...delta,draw:stock.length<poolBefore,detail:V11.describeMove(oldBoard,board,delta,tileLabel)});botMoves=botMoves.slice(-3);lastBotIds=new Set([...before].filter(id=>!p.hand.some(t=>t.id===id)));lastBotIds.forEach(id=>playedFlash.add(id));flashUntil=Date.now()+350;botReactions[p.id]=played?(lastBotIds.size>=4?"Sterkt trekk":"La ut "+lastBotIds.size):poolBefore>0?"Trakk en brikke":"Passet";
  if(!p.hand.length){snapshot(p.name+" tømte hånden.");finish(current,false);return}
  if(played||poolBefore>0)passesAtEmptyPool=0;else if(stock.length===0){passesAtEmptyPool++;if(passesAtEmptyPool>=players.length){endByLowest();return}}else passesAtEmptyPool=0;
  const message=played?p.name+" la ut "+delta.newTiles.length+" brikker."+(delta.movedTiles.length?" Flyttet "+delta.movedTiles.length+".":""):poolBefore>0?p.name+" trakk én brikke.":p.name+" passer; bunken er tom.";
  log(message);snapshot(message);sound(played?"tile":"draw");current=(current+1)%players.length;
  if(current===0){busy=false;startHumanTurn();setStatus("Din tur. Legg ut, eller del og flytt brikker på bordet.");renderAll()}
  else{renderAll();setStatus(message);scheduleBot()}
}
byId("layBtn").addEventListener("click",()=>editingTable?moveSelectedToNew():stageSelected());
byId("undoBtn").addEventListener("click",()=>editingTable?moveSelectedToTarget():undoStaged());
byId("rollbackBtn").addEventListener("click",rollbackTable);
byId("endBtn").addEventListener("click",endHumanTurn);
byId("stockButton").addEventListener("click",()=>{if(activeHuman()&&!staged.length&&!tableChanged()&&settings.mode!=="puzzle")endHumanTurn()});
byId("newGameTop").addEventListener("click",showMenu);
byId("resultMenu").addEventListener("click",()=>{byId("overlay").classList.remove("show");showMenu()});
byId("playAgain").addEventListener("click",nextRound);
byId("resumeBtn").addEventListener("click",resume);
byId("startBtn").addEventListener("click",startSeries);byId("quickStartBtn").addEventListener("click",()=>startSeries(true));
byId("applyBtn").addEventListener("click",()=>{readSettings(false);saveGame();fillMenu();byId("dataStatus").textContent="Innstillingene er lagret.";if(started)renderAll()});
byId("tutorialBtn").addEventListener("click",()=>{byId("tutorialText").hidden=!byId("tutorialText").hidden});
let tableFocus=!!load("rummy16.tableFocus",false);
function applyFocus(){document.body.classList.toggle("table-focus",tableFocus);byId("focusBtn").setAttribute("aria-pressed",String(tableFocus));byId("focusBtn").textContent=tableFocus?"Vis info":"Skjul info";byId("focusStatus").textContent=byId("status").textContent;}
byId("focusBtn").addEventListener("click",()=>{tableFocus=!tableFocus;store("rummy16.tableFocus",tableFocus);applyFocus();if(started)renderAll()});
byId("fitZoom").addEventListener("click",()=>{boardZoom=1;freeLayout=false;settings.autoFit="on";groupPositions={};fitSignature="";applyDisplay();store("rummy16.settings",settings);renderAll()});
applyFocus();
byId("fullBtn").addEventListener("click",()=>{try{if(document.fullscreenElement)document.exitFullscreen()?.catch(()=>{});else document.documentElement.requestFullscreen()?.catch(()=>setStatus("Fullskjerm er ikke tilgjengelig i denne visningen."))}catch{setStatus("Fullskjerm er ikke tilgjengelig i denne visningen.")}});
byId("stepUndo").addEventListener("click",undoStep);byId("stepRedo").addEventListener("click",redoStep);
byId("returnBtn").addEventListener("click",returnToHand);
for(const [id,mode] of [["sortColor","color"],["sortValue","value"],["sortManual","manual"]])byId(id).addEventListener("click",()=>{if(!activeHuman())return;sortMode=mode;settings.rackSort=mode;store("rummy16.settings",settings);sortHand(players[0].hand,true);renderAll()});
dropZone(byId("board"),()=>{if(editingTable)moveSelectedToNew();else stageSelected()});
dropZone(byId("hand"),e=>{if(!activeHuman())return;const target=e.target.closest("[data-tile-id]");const hand=players[0].hand;const i=hand.findIndex(t=>t.id===dragged);if(i<0){returnToHand();return}const moving=hand.filter(t=>selected.has(t.id));const movingIds=new Set(moving.map(t=>t.id));const targetId=target?Number(target.dataset.tileId):null;if(moving.length&&!movingIds.has(targetId)){checkpoint();sortMode="manual";settings.rackSort=sortMode;store("rummy16.settings",settings);const rest=hand.filter(t=>!movingIds.has(t.id));const j=rest.findIndex(t=>t.id===targetId);rest.splice(j<0?rest.length:j,0,...moving);players[0].hand=rest}selected.clear()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!paused&&started&&!finished){showMenu();return}if(!activeHuman()||settings.keyboard==="off"||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();e.shiftKey?redoStep():undoStep()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();redoStep()}});
byId("modeSetting").addEventListener("change",modeDescription);
byId("freeBtn").addEventListener("click",()=>{freeLayout=!freeLayout;applyDisplay();renderAll()});
byId("tidyBtn").addEventListener("click",()=>{freeLayout=false;groupPositions={};const groups=editingTable?workingBoard||[]:board.concat(staged);groupOrder=V11.tidyOrder(groups);applyDisplay();renderAll()});
for(const [id,step] of [["zoomOut",-.1],["zoomIn",.1]])byId(id).addEventListener("click",()=>{if(settings.autoFit==="on"&&!freeLayout){boardZoom=fitFactor;settings.autoFit="off"}boardZoom=Math.max(.58,Math.min(1.65,Math.round((boardZoom+step)*100)/100));groupPositions={};applyDisplay();store("rummy16.settings",settings);renderAll()});
byId("board").addEventListener("dragover",e=>{if(freeLayout&&draggedGroup!==null)e.preventDefault()});
byId("board").addEventListener("drop",e=>{if(freeLayout&&draggedGroup!==null)placeGroup(e)});
byId("hintBtn").addEventListener("click",giveHint);
byId("clearSelection").addEventListener("click",()=>{selected.clear();markedHint.clear();targetGroupId=null;renderAll()});
byId("replayBtn").addEventListener("click",openReplay);
byId("replaySeek").addEventListener("input",()=>{replayIndex=Number(byId("replaySeek").value);renderReplay()});
byId("replayPrev").addEventListener("click",()=>{replayIndex=Math.max(0,replayIndex-1);renderReplay()});
byId("replayNext").addEventListener("click",()=>{replayIndex=Math.min(replays.length-1,replayIndex+1);renderReplay()});
byId("replayClose").addEventListener("click",closeReplay);
document.addEventListener("pointerup",()=>{if(picking){picking=false;renderAll()}});
document.addEventListener("pointercancel",()=>{if(picking){picking=false;renderAll()}});
document.addEventListener("keydown",e=>{if(!activeHuman()||settings.keyboard==="off"||/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key.toLowerCase()==="a"){e.preventDefault();selectAllHand();return}if(e.key.toLowerCase()==="c"){e.preventDefault();selected.clear();markedHint.clear();targetGroupId=null;renderAll();return}if(e.key.toLowerCase()==="f"){e.preventDefault();toggleAutoFit();return}if(e.key.toLowerCase()==="m"){e.preventDefault();autoPlaceSelected();return}if(e.key.toLowerCase()==="h"){e.preventDefault();giveHint()}if(e.key.toLowerCase()==="r"){e.preventDefault();freeLayout=false;groupPositions={};groupOrder=[];renderAll()}if(e.key==="Enter"){e.preventDefault();endHumanTurn()}if(e.key.toLowerCase()==="n"){e.preventDefault();editingTable?moveSelectedToNew():stageSelected()}});
window.addEventListener("pagehide",()=>{pauseMetrics();saveGame()});
window.addEventListener("pageshow",()=>{if(started&&!paused&&!finished)resumeMetrics()});
/* V4 menu, career, stats and portable local data */
function makePortrait(id,name){
const palettes=[["#aa765b","#43312c","#526f62"],["#d9b099","#544234","#65728b"],["#a76f4d","#282725","#a06a57"],["#e2bd9d","#8b6544","#6b7771"]];
const index=roster.findIndex(b=>b.id===id),p=palettes[Math.max(0,index)%palettes.length];
const el=document.createElement("div");el.className="avatar portrait";el.title=name;
const hair=index%3===0?"M18 29 Q16 8 35 10 Q55 8 54 29 L49 22 Q31 13 20 27Z":index%3===1?"M18 30 Q11 11 35 9 Q55 9 56 34 L49 26 Q35 20 20 30Z":"M19 28 Q18 8 38 11 Q55 12 53 26 L46 19 Q30 20 19 28Z";
el.innerHTML='<svg viewBox="0 0 72 72" aria-hidden="true"><rect width="72" height="72" fill="'+p[2]+'"/><path d="M8 72 Q11 51 29 48 H43 Q61 51 64 72" fill="#2c3430"/><path d="M29 41 H43 V53 Q36 58 29 53Z" fill="'+p[0]+'"/><ellipse cx="36" cy="31" rx="16" ry="20" fill="'+p[0]+'"/><path d="'+hair+'" fill="'+p[1]+'"/><circle cx="30" cy="32" r="1.4" fill="#302d2a"/><circle cx="42" cy="32" r="1.4" fill="#302d2a"/><path d="M31 42 Q36 44 41 42" fill="none" stroke="#69493b" stroke-width="1.2" stroke-linecap="round"/></svg>';
return el}
function showHomePage(page){menuPage=page;if(page!=="training")stopWatch();for(const el of document.querySelectorAll("[data-view]"))el.hidden=el.dataset.view!==page;for(const tab of document.querySelectorAll("[data-page]")){tab.classList.toggle("active",tab.dataset.page===page);tab.setAttribute("aria-current",tab.dataset.page===page?"page":"false")}if(page==="stats"){renderStatsV4();renderForm();renderPremiumStats()}if(page==="league")renderLeague();if(page==="archive"||page==="training")refreshArchive(page);if(page==="account")renderAccount()}
function element(tag,cls,label){const e=document.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e}
function renderStatsV4(){const s=V4.stats(profile),container=byId("statCards");container.replaceChildren();const duration=s.avgSeconds===null?"–":Math.floor(s.avgSeconds/60)+"m "+(s.avgSeconds%60)+"s";for(const [label,value] of [["Partier",s.games],["Seire",s.wins],["Seiersprosent",s.winRate+" %"],["Snitt spilletid",duration],["Beste trekk",s.bestTurn+" brikker"],["Rating",profile.rating]]){const card=element("div","stat-tile");card.append(element("span","",label),element("strong","",String(value)));container.append(card)}const chart=byId("ratingChart");chart.replaceChildren();if(s.rating.length<2){chart.textContent="Spill minst to nye rangerte partier for å vise ratingkurven.";return}const lo=Math.min(...s.rating)-10,hi=Math.max(...s.rating)+10;const pts=s.rating.map((v,i)=>[15+i*570/(s.rating.length-1),100-(v-lo)*85/(hi-lo)]);const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 600 115");svg.setAttribute("role","img");svg.setAttribute("aria-label","Rating fra "+s.rating[0]+" til "+s.rating.at(-1));const line=document.createElementNS(ns,"polyline");line.setAttribute("points",pts.map(p=>p.join(",")).join(" "));line.setAttribute("fill","none");line.setAttribute("stroke","#d5c397");line.setAttribute("stroke-width","2");svg.append(line);chart.append(svg,element("div","chart-caption",s.rating[0]+" → "+s.rating.at(-1)+" · siste "+s.rating.length+" rangerte partier"))}
function renderV4(){const d=V4.division(profile.rating),track=byId("divisionTrack");track.replaceChildren();for(const [name,floor] of V4.divisions){const el=element("div","division"+(name===d.name?" current":""),name+" · "+floor);track.append(el)}track.append(element("p","",d.next===null?"Øverste divisjon":(d.next-profile.rating)+" rating til "+d.nextName));const bots=byId("careerBots");bots.replaceChildren();for(const b of roster){const need=V4.unlockBots[b.id]||1,open=level()>=need,card=element("div","career-bot"+(open?"":" locked"));const body=element("div","");body.append(element("strong","",b.name),element("small","",b.label+" · "+(open?"Tilgjengelig":"Nivå "+need)));const rival=profile.rivals[b.id];if(rival)body.append(element("small","",rival.wins+"/"+rival.games+" seire"));card.append(makePortrait(b.id,b.name),body);bots.append(card)}const event=V4.tournament();byId("eventName").textContent=event.name+" · periode "+event.week;byId("eventInfo").textContent=profile.eventClaims[event.key]?"Fullført · 120 XP innløst":"Vinn en utslagsturnering denne perioden · +120 XP";const cal=byId("eventCalendar");cal.replaceChildren();const today=new Date();for(let offset=0;offset<4;offset++){const d=new Date(today.getFullYear(),today.getMonth(),today.getDate(),12);for(let j=0;j<offset;j++){const nextDay=1+7*(Math.floor((d.getDate()-1)/7)+1);const lastDay=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();if(nextDay>lastDay)d.setMonth(d.getMonth()+1,1);else d.setDate(nextDay)}const e=V4.tournament(d);const dayStart=1+(e.week-1)*7,last=Math.min(dayStart+6,new Date(d.getFullYear(),d.getMonth()+1,0).getDate());const line=element("div","event-calendar-row");line.append(element("strong","",e.name),element("span","",dayStart+"–"+last+". "+d.toLocaleDateString("nb-NO",{month:"short",year:"numeric"})+(offset===0?" · Nå":"")));cal.append(line)}byId("dailyV4").textContent=profile.daily[dayKey()]?"Dagens forsøk er registrert.":"Nytt fast oppsett hver dag.";byId("puzzleV4").textContent=profile.puzzles.length+" av 36 oppgaver løst";const list=byId("collectionItems");list.replaceChildren();for(const [type,label] of [["theme","Spillbord"],["tile","Brikkedesign"],["avatar","Profil"],["title","Titler"]]){list.append(element("h3","collection-heading",label));const grid=element("div","collection-grid");for(const c of V4.collections.filter(c=>c.type===type)){const open=unlocked(c.key),btn=element("button","collection-item"+(open?"":" locked"));btn.type="button";btn.disabled=!open;btn.setAttribute("aria-pressed",String(settings[type]===c.key));if(c.color){const sw=element("span","collection-swatch");sw.style.backgroundColor=c.color;btn.append(sw)}btn.append(element("strong","",c.name),element("small","",open?(settings[type]===c.key?"I bruk":"Velg"):"Nivå "+c.level));btn.addEventListener("click",()=>{settings[type]=c.key;store("rummy16.settings",settings);applyTheme();saveGame();fillMenu();if(started)renderAll()});grid.append(btn)}list.append(grid)}renderStatsV4()}
function shortcut(mode){showHomePage("play");byId("modeSetting").value=mode;modeDescription()}
byId("homeNav").addEventListener("click",e=>{const tab=e.target.closest("[data-page]");if(tab)showHomePage(tab.dataset.page)});
byId("historyFilter").addEventListener("change",profilePanel);
byId("dailyShortcut").addEventListener("click",()=>shortcut("daily"));
byId("eventShortcut").addEventListener("click",()=>shortcut("knockout"));
byId("puzzleShortcut").addEventListener("click",()=>shortcut("puzzle"));
function localBackupData(){const data=started?gameSnapshot():load(stateKey,null);return {"rummy16.settings":settings,"rummy16.profile":profile,"rummy16.game":data}}
byId("exportSave").addEventListener("click",()=>{try{const data=V4.backup(localBackupData()),blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="rummytummy-"+dayKey()+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);byId("dataStatus").textContent="Sikkerhetskopi eksportert."}catch(e){byId("dataStatus").textContent="Kunne ikke eksportere: "+e.message}});
byId("importSave").addEventListener("click",()=>byId("importFile").click());
byId("importFile").addEventListener("change",async()=>{const input=byId("importFile"),file=input.files?.[0];if(!file)return;try{if(file.size>12e6)throw Error("Filen er for stor.");const data=V4.parseBackup(await file.text());if(!window.confirm("Erstatte lokal karriere og pågående spill med sikkerhetskopien?"))return;const prior=Object.fromEntries(V4.keys.map(k=>[k,localStorage.getItem(Account.localKey(k,accountId))]));try{for(const k of V4.keys){if(data[k]===null)localStorage.removeItem(Account.localKey(k,accountId));else localStorage.setItem(Account.localKey(k,accountId),JSON.stringify(data[k]))}}catch(e){for(const k of V4.keys){try{if(prior[k]===null)localStorage.removeItem(Account.localKey(k,accountId));else localStorage.setItem(Account.localKey(k,accountId),prior[k])}catch{}}throw e}if(Account.uuid(accountId))Account.mark(accountId);started=false;stopClock();if(botTimerId)clearTimeout(botTimerId);window.location.reload()}catch(e){byId("dataStatus").textContent="Import avbrutt: "+e.message}finally{input.value=""}});
/* V5 integration */
function rememberRound(xp){if(series.matchId&&!profile.recordedRounds.some(r=>r.id===series.matchId)){profile.recordedRounds.unshift({id:series.matchId,xp});profile.recordedRounds=profile.recordedRounds.slice(0,200)}}
function addTrophy(id,name){if(!profile.trophies.some(t=>t.id===id))profile.trophies.push({id,name,date:dayKey()})}
function canContinue(){if(series.training)return false;if(settings.mode==="league")return !!profile.league?.pending;if(["knockout","survival"].includes(settings.mode))return series.round<series.rounds&&roundWinner===0;return series.round<series.rounds}
function prepareSeries(){
 series={round:1,total:Array(settings.players).fill(0),rounds:settings.rounds,day:settings.mode==="daily"?dayKey():null};
 if(settings.mode==="league"){
  if(!profile.league||profile.league.phase==="finished")profile.league=V5.newLeague(profile.league);
  const pending=V5.prepare(profile.league);if(!pending){store("rummy16.profile",profile);showMenu();showHomePage("league");return false}
  series.leagueKey=pending.key;series.leagueOpponent=pending.opponent;series.leagueStage=pending.stage;store("rummy16.profile",profile)
 }
 if(settings.mode==="knockout"){series.cup=V12.cupCreate(2**series.rounds,settings.name,roster,seedFrom(Date.now()+"-"+Math.random()))}
 if(settings.mode==="puzzle"){series.puzzleMonth=seasonKey();series.puzzleSeed=settings.puzzle===36?"month-"+series.puzzleMonth:"random-"+Date.now()+"-"+Math.random()}
 return true
}
function renderLeague(){const l=profile.league,rows=byId("leagueRows"),bracket=byId("leagueBracket"),shelf=byId("trophyShelf");rows.replaceChildren();bracket.replaceChildren();shelf.replaceChildren();const name=id=>id==="human"?settings.name:roster.find(b=>b.id===id)?.name||id;
 byId("leagueStatus").textContent=l?"Sesong "+l.season+" · "+V5.divisions[l.division]+" · "+(l.phase==="finished"?"Ferdig · vinner "+name(l.champion)+" · neste divisjon "+V5.divisions[l.nextDivision]:l.pending?"Neste: "+name(l.pending.opponent)+" · "+({regular:"Ligakamp",semifinal:"Semifinale",final:"Finale"}[l.pending.stage]):"Klar for neste kamp"):"Ingen sesong startet.";
 byId("leaguePlay").textContent=l?.phase==="finished"?"Start neste sesong":l?"Spill neste ligakamp":"Start liga";
 if(l){for(const [i,row] of V5.ranked(l).entries()){const tr=element("tr",row.id==="human"?"league-you":i<3?"league-up":i>=10?"league-down":"");for(const value of [i+1,name(row.id),row.games,row.wins,row.difference,row.points])tr.append(element("td","",String(value)));rows.append(tr)}
 for(const sf of l.playoff||[])bracket.append(element("div","", "Semifinale: "+sf.pair.map(name).join(" – ")+(sf.winner?" · "+name(sf.winner)+" vant":"")));
 if(l.final)bracket.append(element("div","", "Finale: "+l.final.map(name).join(" – ")+(l.champion?" · "+name(l.champion)+" vant":"")))}
 if(!profile.trophies.length)shelf.append(element("p","","Ingen nye trofeer ennå."));else for(const t of profile.trophies.slice().reverse())shelf.append(element("div","trophy-line",t.name+" · "+t.date))
}
function renderForm(){const el=byId("formStats");el.replaceChildren();for(const n of [10,30,100]){const s=V5.windowStats(profile.matches,n);el.append(element("div","form-row","Siste "+s.games+" av "+n+" · "+s.wins+" seire · "+s.rate+" % · "+s.points+" poeng"))}el.append(element("div","form-row","Beste runde: "+profile.best+" poeng · Beste trekk: "+profile.bestTurn+" brikker · Seiersrekke: "+profile.bestStreak))}
function renderV5(){renderLeague();renderForm();byId("monthlyInfo").textContent=profile.monthly[seasonKey()]?"Fullført · 150 XP mottatt":"Ny fast oppgave hver måned · +150 XP";byId("survivalInfo").textContent="Åtte trinn · rekord "+(profile.survivalBest||0)+"/8"}
function renderResultV5(){byId("resultRematch").disabled=!rematchAvailable();const scores=byId("resultScores");scores.replaceChildren();for(const p of players.slice().sort((a,b)=>b.score-a.score)){const row=element("div","result-score"+(p===players[0]?" result-you":""));row.append(element("span","",p.name),element("strong",p.score>=0?"positive":"negative",(p.score>=0?"+":"")+p.score));scores.append(row)}byId("resultReward").textContent=resultMeta?("+"+resultMeta.xp+" XP"+(resultMeta.levelAfter>resultMeta.levelBefore?" · Nivå "+resultMeta.levelAfter+"!":"")):"";byId("resultAnalysis").hidden=true;const el=byId("resultAnalysis");el.replaceChildren();
 const turns=analysisTurns.filter(t=>t&&Number.isFinite(t.played)&&Number.isFinite(t.available)),positive=turns.filter(t=>t.played>0).sort((a,b)=>b.played-a.played||a.turn-b.turn),missed=turns.filter(t=>t.available>t.played).sort((a,b)=>(b.available-b.played)-(a.available-a.played)||a.turn-b.turn);
 const heading=title=>el.append(element("h4","review-heading",title));
 const row=(title,detail,kind="",turn=null)=>{const line=element("div","review-row "+kind);line.append(element("strong","",title),element("p","",detail));const at=turn===null?-1:replays.findIndex(f=>f.humanTurn===turn);if(at>=0){const btn=element("button","btn secondary mini review-replay","Se trekket");btn.type="button";btn.addEventListener("click",()=>openReplay(at));line.append(btn)}el.append(line)};
 el.append(element("p","review-overview",metrics.turns+" turer · "+metrics.tiles+" brikker lagt ut · "+metrics.draws+" trukket"));
 heading("Dette gjorde du bra");
 if(positive.length){for(const t of positive.slice(0,3)){
  let detail=t.opening?"Du oppfylte åpningskravet. ":t.available>0&&t.played>t.available?"Du la ut flere brikker enn den enkle analysen fant. ":t.available>0&&t.played>=t.available?"Du utnyttet minst like mange brikker som den kjente kombinasjonen. ":"Du reduserte hånden med "+t.played+" brikker. ";
  if(Number.isFinite(t.points)&&t.points>0)detail+="Du fjernet "+t.points+" brikkepoeng fra hånden. ";if(Array.isArray(t.used)&&t.used.some(x=>x==="Joker"))detail+="Du brukte joker i dette utlegget. ";
  if(Array.isArray(t.used)&&t.used.length)detail+="Spilt: "+t.used.join(", ")+".";
  row("Tur "+t.turn+" · "+t.played+" brikker",detail,"review-good",t.turn)
 }}else row("Ingen registrerte utlegg","Neste gang: se etter en lovlig åpning og kombinasjoner på hånden.");
 heading("Muligheter du kan undersøke");
 if(missed.length){for(const t of missed.slice(0,3)){
  let detail="Du la ut "+t.played+" brikker. En kjent løsning ved starten av turen brukte "+t.available+".";
  if(Array.isArray(t.examples)&&t.examples.length){detail+=" Eksempel: "+t.examples.map(m=>(m.tiles||[]).join(" + ")+(m.target?" → "+m.target.join(" + "):"")).join(" / ")+"."}
  row("Tur "+t.turn+" · "+(t.available-t.played)+" flere mulig",detail,"review-improve",t.turn)
 }}else row("Ingen større kjente muligheter oversett","Den enkle analysen fant ingen tur med flere mulige utlegg enn du valgte.");
 heading("Fokus til neste kamp");
 const timed=turns.filter(t=>t.timedOut).length;
 el.append(element("p","",timed?"Du hadde "+timed+" registrerte tidsavbrudd. Prioriter en gyldig avslutning før tiden går ut.":missed.length?"Se etter flere gyldige kombinasjoner før du trekker. Det kan likevel være taktisk riktig å holde igjen.":positive.length?"Fortsett å redusere hånden og vurder risikoen ved å beholde høye brikker.":"Øv på å finne grupper og rekker som oppfyller åpningskravet."));
 if(turns.length){const details=element("details","review-details");details.append(element("summary","","Alle registrerte turer ("+turns.length+")"));for(const t of turns)details.append(element("div","analysis-row","Tur "+t.turn+" · "+t.played+" lagt ut · "+t.available+" kjent mulig"+(Number.isFinite(t.drawn)?" · "+t.drawn+" trukket":"")+(t.timedOut?" · Tidsavbrudd":"")));el.append(details)}
 el.append(element("p","review-note","Analysen vurderer bare kjente kombinasjoner og registrerte trekk, ikke alle mulige omlegginger eller motspillernes skjulte brikker. Eldre lagringer kan mangle detaljer."));
}
function splitAt(id,tileId){if(!activeHuman()||!editingTable)return;const group=workingBoard.find(g=>g.id===id);if(!group)return;const checked=meldCheck(group.tiles);if(checked?.kind!=="Rekke")return;const list=checked.displayTiles,i=list.findIndex(t=>t.id===tileId);if(i<=0){setStatus("Høyreklikk på brikken der den nye rekken skal begynne.");return}checkpoint();group.tiles=list.slice(0,i);const next=makeGroup(list.slice(i));workingBoard.splice(workingBoard.indexOf(group)+1,0,next);groupPositions={};selected.clear();targetGroupId=null;setStatus("Rekken delt. Fullfør begge grupper før turen avsluttes.");renderAll()}
function autoPlaceSelected(){if(!activeHuman()||competitive()||!selected.size)return;if(!editingTable){stageSelected();return}const items=selectedItems();if(!items.length)return;const ts=items.map(i=>i.tile);for(const g of workingBoard){if(items.some(i=>i.groupId===g.id))continue;if(meldCheck(g.tiles.concat(ts.map(t=>({...t,jokerAs:null}))))){targetGroupId=g.id;moveSelectedToTarget();return}}if(meldCheck(ts.map(t=>({...t,jokerAs:null})))){moveSelectedToNew();return}setStatus("Ingen enkel gyldig plassering. Prøv å dele eller flytte grupper.")}
function installMarquee(area){let start=null,box=null;area.addEventListener("pointerdown",e=>{if(e.pointerType==="touch"||!activeHuman()||e.button!==0||e.target.closest(".tile,.meld-label,button"))return;if(area.id==="board"&&!editingTable)return;start={x:e.clientX,y:e.clientY,add:e.shiftKey,base:new Set(selected)};box=element("div","selection-box");document.body.append(box);area.setPointerCapture?.(e.pointerId);e.preventDefault()});area.addEventListener("pointermove",e=>{if(!start)return;const x=Math.min(start.x,e.clientX),y=Math.min(start.y,e.clientY),w=Math.abs(start.x-e.clientX),h=Math.abs(start.y-e.clientY);Object.assign(box.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"});selected=start.add?new Set(start.base):new Set();for(const t of area.querySelectorAll("[data-tile-id]")){const r=t.getBoundingClientRect();if(r.right>=x&&r.left<=x+w&&r.bottom>=y&&r.top<=y+h)selected.add(Number(t.dataset.tileId));t.classList.toggle("selected",selected.has(Number(t.dataset.tileId)))}});const end=()=>{if(!start)return;box?.remove();start=null;box=null;renderAll()};area.addEventListener("pointerup",end);area.addEventListener("pointercancel",end)}
function stopMusic(){if(musicTimer!==null){clearInterval(musicTimer);musicTimer=null}}
function startMusic(){stopMusic();if(settings.music!=="on"||V11.volume(settings.musicVolume,40)===0||paused||finished)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==="suspended")audio.resume().catch(()=>{});const notes=[130.81,164.81,196,146.83,174.61,220,123.47,164.81];const tick=()=>{if(paused||finished){stopMusic();return}try{const now=audio.currentTime,o=audio.createOscillator(),gain=audio.createGain();o.type="sine";o.frequency.value=notes[musicStep++%notes.length];gain.gain.setValueAtTime(.001,now);gain.gain.linearRampToValueAtTime(Math.max(.001,.009*V11.volume(settings.musicVolume,40)/100),now+.2);gain.gain.exponentialRampToValueAtTime(.001,now+2.2);o.connect(gain);gain.connect(audio.destination);o.start();o.stop(now+2.3)}catch{}};tick();musicTimer=setInterval(tick,2400)}catch{}}
for(const [i,p] of V5.catalog().entries()){const opt=element("option","",String(i+7).padStart(2,"0")+" · "+p.difficulty+" · "+p.goal);opt.value=String(i+6);byId("newPuzzleOptions").append(opt)}
byId("autoPlace").addEventListener("click",autoPlaceSelected);
installMarquee(byId("board"));installMarquee(byId("hand"));
byId("analysisBtn").addEventListener("click",()=>{byId("resultAnalysis").hidden=!byId("resultAnalysis").hidden});
byId("leaguePlay").addEventListener("click",()=>{if(started&&!finished&&settings.mode==="league"){resume();return}shortcut("league");startSeries()});
byId("monthlyShortcut").addEventListener("click",()=>{shortcut("puzzle");byId("puzzleSetting").value="36"});
byId("survivalShortcut").addEventListener("click",()=>shortcut("survival"));
/* V6: screen and interaction layer. Auto-fit uses actual rendered dimensions, never below readable CSS floor. */
let botMoves=[],renderedMoveMarks=V6.aggregateMoves([]),fitFactor=1,fitSignature="",renderingReplay=false,fitQueued=false;
const displayFields={autoFit:"autoFitSetting",boardSize:"boardSizeSetting",spacing:"spacingSetting",seats:"seatsSetting",colorStyle:"colorStyleSetting",animationSpeed:"animationSpeedSetting",moveMarks:"moveMarksSetting",keyboard:"keyboardSetting"};
function applyDisplay(){
 Object.assign(settings,V6.display(settings));const body=document.body;for(const k of ["spacing","seats","colorStyle","animationSpeed"])body.dataset[k]=settings[k];body.style.setProperty("--board-size",String(settings.boardSize));body.style.setProperty("--anim-scale",settings.animationSpeed==="fast"?"0.65":settings.animationSpeed==="slow"?"1.5":"1");byId("autoFitBtn").setAttribute("aria-pressed",String(settings.autoFit==="on"&&!freeLayout));byId("autoFitBtn").textContent=settings.autoFit==="on"&&!freeLayout?"Auto ✓":"Auto";fitSignature=""
}
function fillDisplay(){for(const [key,id] of Object.entries(displayFields))byId(id).value=String(settings[key]??V6.defaults[key])}
function saveDisplay(){const values=Object.fromEntries(Object.entries(displayFields).map(([key,id])=>[key,byId(id).value]));Object.assign(settings,V6.display(values));applyDisplay();store("rummy16.settings",settings);saveGame();if(started)renderAll();fillDisplay();byId("dataStatus").textContent="Bordoppsettet er lagret."}
function toggleAutoFit(){if(freeLayout){freeLayout=false;groupPositions={};settings.autoFit="on"}else settings.autoFit=settings.autoFit==="on"?"off":"on";if(settings.autoFit==="off"&&!freeLayout)boardZoom=fitFactor;applyDisplay();store("rummy16.settings",settings);if(started)renderAll()}
function fitBoard(empty=false){const area=byId("board");if(!area)return;const auto=settings.autoFit==="on"&&!freeLayout;byId("autoFitBtn").setAttribute("aria-pressed",String(auto));byId("autoFitBtn").textContent=auto?"Auto ✓":"Auto";area.classList.toggle("auto-fit",auto);if(!auto||empty){fitFactor=auto?1:boardZoom;area.style.setProperty("--fit-scale","1");area.classList.remove("fit-overflow");byId("zoomLabel").textContent=Math.round(fitFactor*100)+" %";fitSignature="";return}
 const groups=(editingTable?workingBoard||[]:board.concat(staged));const sig=[area.clientWidth,area.clientHeight,settings.boardSize,settings.spacing,settings.seats,editingTable,activeHuman(),...orderGroups(groups).map(g=>g.tiles.length)].join(":");
 if(sig===fitSignature){area.style.setProperty("--fit-scale",String(fitFactor));byId("zoomLabel").textContent=Math.round(fitFactor*100)+" %";return}
 if(!area.clientWidth||!area.clientHeight){fitSignature="";return}
 const fits=scale=>{area.style.setProperty("--fit-scale",String(scale));return area.scrollHeight<=area.clientHeight+2&&area.scrollWidth<=area.clientWidth+2};
 const result=V6.fitScale(fits,.76,1);fitFactor=result.scale;area.style.setProperty("--fit-scale",String(fitFactor));area.classList.toggle("fit-overflow",result.overflow);fitSignature=sig;byId("zoomLabel").textContent=Math.round(fitFactor*100)+" %";byId("autoFitBtn").title=result.overflow?"Minste lesbare størrelse nådd. Scroll ved behov.":"Tilpasser brikkene til bordet"
}
function queueFit(){if(fitQueued)return;fitQueued=true;const run=()=>{fitQueued=false;fitSignature="";if(started)fitBoard(!board.length&&!staged.length)};if(typeof window.requestAnimationFrame==="function")window.requestAnimationFrame(run);else setTimeout(run,0)}
function renderMoveStrip(){byId("moveDetailsBtn").disabled=!botMoves.length;const strip=byId("moveStrip");strip.hidden=settings.moveMarks!=="on"||!botMoves.length;if(strip.hidden)return;byId("moveSummary").title=botMoves.map(m=>m.name+": "+(m.detail|| (m.draw?"Trakk en brikke":"Passet"))).join("\n");byId("moveSummary").textContent=botMoves.map(m=>m.name+": "+(m.newTiles.length?m.newTiles.length+" lagt ut"+(m.movedTiles.length?" · "+m.movedTiles.length+" flyttet":""):m.draw?"trakk":"passet")).join("  |  ")}
function renderSelectionOnly(){for(const area of [byId("board"),byId("hand")])for(const el of area.querySelectorAll(".tile-button")){const on=selected.has(Number(el.dataset.moveId));el.classList.toggle("selected",on);el.classList.toggle("suggested",markedHint.has(Number(el.dataset.moveId)));el.setAttribute("aria-pressed",String(on))}for(const card of byId("board").querySelectorAll(".meld.pending")){const any=[...card.querySelectorAll("[data-move-id]")].some(el=>selected.has(Number(el.dataset.moveId)));card.classList.toggle("target",any)}byId("selectHint").textContent=selected.size?selected.size+" valgt · "+(editingTable?"velg nytt sett eller mål":"velg minst 3"):"Velg brikker";byId("clearSelection").disabled=!selected.size;byId("returnBtn").disabled=!selected.size;byId("autoPlace").disabled=competitive()||!selected.size;renderActions()}
function selectAllHand(){if(!activeHuman())return;selected=new Set(players[0].hand.map(t=>t.id));markedHint.clear();targetGroupId=null;renderAll()}
function renderCareerV6(){renderUltimateCareer();renderMastery();const list=byId("milestoneList");list.replaceChildren();for(const m of V6.milestoneRows(profile)){const row=element("div","milestone-row");const text=element("div","milestone-copy");text.append(element("strong","",m.label),element("small","",Math.min(m.value,m.target)+" / "+m.target+" · "+m.reward+" XP"));const progress=element("progress","");progress.max=m.target;progress.value=Math.min(m.target,m.value);text.append(progress);const btn=element("button","btn secondary mini",m.claimed?"Hentet":m.ready?"Hent XP":"Låst");btn.disabled=m.claimed||!m.ready;btn.addEventListener("click",()=>{if(V6.claim(profile,m.id)){store("rummy16.profile",profile);fillMenu();saveGame()}});row.append(text,btn);list.append(row)}
 const h=byId("careerHistory");h.replaceChildren();const data=V6.history(profile.matches);if(!data.length)h.append(element("p","","Ingen lagrede resultater ennå."));for(const m of data.slice(0,24))h.append(element("div","form-row",m.month+" · "+m.games+" kamper · "+m.wins+" seire · "+m.points+" poeng · "+m.xp+" XP"))
}
byId("applyDisplay").addEventListener("click",saveDisplay);
byId("resetDisplay").addEventListener("click",()=>{Object.assign(settings,V6.defaults);boardZoom=1;applyDisplay();store("rummy16.settings",settings);fillDisplay();if(started)renderAll();byId("dataStatus").textContent="Standardoppsett gjenopprettet."});
byId("autoFitBtn").addEventListener("click",toggleAutoFit);
byId("moveDetailsBtn").addEventListener("click",()=>{const el=byId("moveDetailsList");el.replaceChildren();for(const m of botMoves){const row=element("div","review-row");row.append(element("strong","",m.name),element("p","",m.detail||(m.draw?"Trakk én brikke":m.newTiles.length?"La ut "+m.newTiles.length+" brikker":"Passet")));el.append(row)}byId("moveDetailsOverlay").classList.add("show")});byId("moveDetailsClose").addEventListener("click",()=>byId("moveDetailsOverlay").classList.remove("show"));
byId("clearMoves").addEventListener("click",()=>{botMoves=[];lastBotIds.clear();renderAll()});
byId("selectHand").addEventListener("click",selectAllHand);
window.addEventListener("resize",queueFit);
document.addEventListener("fullscreenchange",queueFit);
if(typeof window.ResizeObserver==="function"){const observer=new window.ResizeObserver(queueFit);observer.observe(byId("board"))}
function renderMastery(){
 const el=byId("masteryList");el.replaceChildren();
 for(const m of V11.mastery(profile.matches)){
  const row=element("div","mastery-row"),copy=element("div","mastery-copy"),bar=element("progress","");
  bar.max=m.target;bar.value=Math.min(m.value,m.target);
  copy.append(element("strong","",m.name),element("small","",m.description),bar);
  row.append(copy,element("strong",m.value>=m.target?"mastery-complete":"",m.value>=m.target?"Oppnådd":Math.min(m.value,m.target)+" / "+m.target));el.append(row)
 }
}
function renderRecords(){const el=byId("recordStats");el.replaceChildren();const r=V11.records(profile.matches);for(const [name,value] of [["Raskeste seier",r.fastest===null?"–":Math.floor(r.fastest/60)+"m "+r.fastest%60+"s"],["Største utlegg",Math.max(r.bestTurn,profile.bestTurn||0)],["Lengste seiersrekke",profile.bestStreak||0],["Stormesterseire",r.grandWins]]){const card=element("div","development-card");card.append(element("span","",name),element("strong","",String(value)));el.append(card)}}
function renderDevelopment(){
 const d=V11.performance(profile.matches),el=byId("developmentStats");el.replaceChildren();
 const rows=[["Seiersprosent","rate"," %"],["Brikker per tur","tilesPerTurn",""],["Snitt poeng","avgPoints",""]];
 for(const [label,key,suffix] of rows){
  const card=element("div","development-card"),a=d.recent[key],b=d.previous[key],delta=a!==null&&b!==null?Math.round((a-b)*10)/10:null;
  card.append(element("span","",label),element("strong","",a===null?"–":a+suffix),element("small","",delta===null?"For lite historikk":"Mot forrige periode: "+(delta>0?"+":"")+delta+(key==="rate"?" prosentpoeng":suffix)));
  el.append(card)
 }
 el.append(element("p","development-note",d.recent.games+" siste / "+d.previous.games+" foregående kamper · "+d.reviewed+" kamper med ny analyse. Eldre kamper teller der tallene finnes."))
}
function renderPremiumStats(){
 renderDevelopment();renderRecords();renderUltimateRecords();const root=byId("premiumStats"),stats=V10.summary(profile.matches);root.replaceChildren();
 function section(title,rows,format){const box=element("section","premium-stat-section");box.append(element("h4","",title));if(!rows.length)box.append(element("p","","Ingen registrerte kamper ennå."));for(const row of rows){const line=element("div","premium-stat-row");line.append(element("strong","",row.name),element("span","",format(row)));box.append(line)}root.append(box)}
 section("Resultater per spillmodus",stats.modes.map(r=>({...r,name:modeNames[r.name]||r.name})),r=>r.wins+"/"+r.games+" seire · "+r.rate+" % · "+r.points+" p"+(r.tilesPerTurn===null?"":" · "+r.tilesPerTurn+" brikker/tur"));
 section("Sesongarkiv",stats.months.slice(0,24),r=>r.games+" kamper · "+r.rate+" % seire · "+r.xp+" XP");
 section("Rivalanalyse",stats.rivals,r=>r.wins+"/"+r.games+" seire · "+r.rate+" % · "+r.points+" p");
}
function showCoach(){
 if(!canHint())return;const p=players[0],target=Math.max(0,openingTarget()-staged.reduce((n,g)=>n+(meldCheck(g.tiles)?.points||0),0)),review=V10.handReview(p.hand,workingBoard||board,p.opened,target),el=byId("coachText");el.replaceChildren();
 el.append(element("p","",!p.opened?(review.openingPossible?"Åpning funnet · "+review.points+" poeng i "+review.melds.length+" kombinasjoner.":"Ingen komplett åpning funnet ennå."):review.count+" brikker kan legges i nye sett · "+review.extensionCount+" direkte utvidelser funnet."));
 for(const m of review.melds.slice(0,6))el.append(element("div","coach-line",m.kind+" · "+m.tiles.map(tileLabel).join(" / ")+" · "+m.points+" poeng"));
 for(const x of review.extensions.slice(0,4))el.append(element("div","coach-line","Legg "+tileLabel(x.tile)+" til "+x.group.tiles.map(tileLabel).join(" / ")));
 el.append(element("small","",review.pairs+" brikker med mulige forbindelser · "+review.risk+" håndpoeng. Treneren ser bare din hånd og det åpne bordet; ikke alle mulige omlegginger undersøkes."));byId("coachPanel").hidden=false;
}
byId("coachBtn").addEventListener("click",()=>{if(!byId("coachPanel").hidden)byId("coachPanel").hidden=true;else showCoach()});
byId("coachClose").addEventListener("click",()=>{byId("coachPanel").hidden=true;byId("coachBtn").focus()});
byId("exportCsv").addEventListener("click",()=>{const blob=new Blob([V10.csv(profile.matches)],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="rummytummy-statistikk-"+dayKey()+".csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)});
/* Touch interaction adapter. All mutations route through existing rule-checked game actions. */
const mobileQuery=window.matchMedia("(pointer: coarse) and (max-width: 1100px)");
let mobileDrag=null,mobileGhost=null,mobileTarget=null,ignoreMobileClickUntil=0;
const points=new Map();let pinch=null,pinchLock=false;
const mobileBoard=byId("board"),mobileHand=byId("hand");
function mobileMode(){document.body.classList.toggle("touch-layout",mobileQuery.matches);if(!mobileQuery.matches){document.body.classList.remove("mobile-info-open","mobile-tools-open");byId("mobileQuick").hidden=true;byId("mobileInfo").setAttribute("aria-expanded","false");byId("mobileTools").setAttribute("aria-expanded","false")}queueFit()}
mobileQuery.addEventListener?.("change",mobileMode);
byId("mobileInfo").addEventListener("click",()=>{const on=document.body.classList.toggle("mobile-info-open");byId("mobileInfo").setAttribute("aria-expanded",String(on))});
byId("mobileInfoClose").addEventListener("click",()=>{document.body.classList.remove("mobile-info-open");byId("mobileInfo").setAttribute("aria-expanded","false");byId("mobileInfo").focus()});
function closeQuick(){byId("mobileQuick").hidden=true;document.body.classList.remove("mobile-tools-open");byId("mobileTools").setAttribute("aria-expanded","false");byId("mobileTools").focus()}
function openQuick(){if(!mobileQuery.matches)return;document.body.classList.remove("mobile-info-open");byId("mobileInfo").setAttribute("aria-expanded","false");for(const b of byId("mobileQuick").querySelectorAll("[data-mobile-action]")){const target=byId(b.dataset.mobileAction);b.disabled=target.disabled||(b.dataset.mobileAction==="mobileSplit"&&target.hidden)||(b.dataset.mobileAction==="rollbackBtn"&&target.style.display==="none");if(b.dataset.mobileAction==="undoBtn")b.textContent=target.textContent}byId("mobileQuick").hidden=false;document.body.classList.add("mobile-tools-open");byId("mobileTools").setAttribute("aria-expanded","true");byId("mobileQuickClose").focus()}
byId("mobileTools").addEventListener("click",()=>byId("mobileQuick").hidden?openQuick():closeQuick());
byId("mobileQuickBackdrop").addEventListener("click",closeQuick);byId("mobileQuickClose").addEventListener("click",closeQuick);
byId("mobileQuick").addEventListener("click",e=>{const b=e.target.closest("[data-mobile-action]");if(!b||b.disabled)return;closeQuick();byId(b.dataset.mobileAction).click()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!byId("mobileQuick").hidden){e.stopImmediatePropagation();closeQuick()}},true);
byId("handLeft").addEventListener("click",()=>mobileHand.scrollBy({left:-Math.max(100,mobileHand.clientWidth*.65),behavior:"smooth"}));
byId("handRight").addEventListener("click",()=>mobileHand.scrollBy({left:Math.max(100,mobileHand.clientWidth*.65),behavior:"smooth"}));
byId("mobileSplit").addEventListener("click",()=>{if(!activeHuman()||selected.size!==1)return;const id=[...selected][0],g=(workingBoard||[]).find(g=>g.tiles.some(t=>t.id===id));if(g)splitAt(g.id,id)});
function clearMobileGhost(){mobileGhost?.remove();mobileGhost=null;mobileTarget?.classList.remove("drop-target");mobileTarget=null;document.body.classList.remove("touch-dragging")}
function touchZone(x,y){const el=document.elementFromPoint(x,y);if(!el)return null;if(el.closest("#hand"))return mobileHand;if(el.closest("#board"))return el.closest(".meld:not(.pending)")||mobileBoard;return null}
function mobileDrop(d,zone,x,y){
 if(!activeHuman()||!zone)return;
 if(d.kind==="group"){
  if(zone===mobileHand)return;draggedGroup=d.id;
  if(freeLayout){placeGroup({clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});draggedGroup=null}
  else if(zone.dataset.groupId!==undefined){const all=orderGroups(editingTable?workingBoard:board).map(g=>g.id).filter(id=>id!==d.id),i=all.indexOf(Number(zone.dataset.groupId));all.splice(i<0?all.length:i,0,d.id);groupOrder=all;draggedGroup=null;renderAll()}
  else draggedGroup=null;return;
 }
 const tileId=d.id;if(!selected.has(tileId)){selected.clear();selected.add(tileId)}
 markedHint.clear();const target=document.elementFromPoint(x,y);
 if(zone===mobileHand){
  const hand=players[0].hand;if(!hand.some(t=>t.id===tileId)){returnToHand();return}
  const targetId=target?.closest("[data-tile-id]")?Number(target.closest("[data-tile-id]").dataset.tileId):null,moving=hand.filter(t=>selected.has(t.id)),ids=new Set(moving.map(t=>t.id));
  if(moving.length&&!ids.has(targetId)){checkpoint();sortMode="manual";settings.rackSort=sortMode;store("rummy16.settings",settings);const rest=hand.filter(t=>!ids.has(t.id)),i=rest.findIndex(t=>t.id===targetId);rest.splice(i<0?rest.length:i,0,...moving);players[0].hand=rest}
  selected.clear();renderAll();return;
 }
 if(editingTable&&zone.dataset.groupId!==undefined){targetGroupId=Number(zone.dataset.groupId);moveSelectedToTarget()}
 else if(editingTable)moveSelectedToNew();else stageSelected();
 renderSelectionOnly();
}
function pointerDistance(){const a=[...points.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0}
function touchDown(e){
 if(e.pointerType!=="touch"||!mobileQuery.matches)return;
 const zone=e.target.closest("#board,#hand");if(!zone)return;
 points.set(e.pointerId,{x:e.clientX,y:e.clientY,zone:zone.id,pan:zone.id==="board"&&!e.target.closest(".tile-button,.group-handle,button")});
 if(points.size===2&&[...points.values()].every(p=>p.zone==="board")){
  const distance=pointerDistance();if(distance>0){pinch={distance,start:settings.autoFit==="on"&&!freeLayout?fitFactor:boardZoom};pinchLock=true;mobileDrag=null;clearMobileGhost();e.preventDefault()}return
 }
 if(pinchLock||points.size!==1||!activeHuman())return;
 const handle=e.target.closest(".group-handle"),tile=e.target.closest(".tile-button:not(:disabled)");
 if(handle){const card=handle.closest(".meld");mobileDrag={pointer:e.pointerId,kind:"group",id:Number(card.dataset.groupId),el:handle,x:e.clientX,y:e.clientY,moved:false}}
 else if(tile?.dataset.tileId!==undefined)mobileDrag={pointer:e.pointerId,kind:"tile",id:Number(tile.dataset.tileId),el:tile,x:e.clientX,y:e.clientY,moved:false};
}
function touchMove(e){
 if(e.pointerType!=="touch"||!points.has(e.pointerId))return;
 const prior=points.get(e.pointerId);points.set(e.pointerId,{...prior,x:e.clientX,y:e.clientY});
 if(pinch&&points.size===2){
  e.preventDefault();settings.autoFit="off";boardZoom=Math.max(.58,Math.min(1.65,Math.round(pinch.start*pointerDistance()/pinch.distance*100)/100));mobileBoard.style.setProperty("--zoom",String(boardZoom));mobileBoard.style.setProperty("--fit-scale","1");fitFactor=boardZoom;byId("zoomLabel").textContent=Math.round(boardZoom*100)+" %";return
 }
 if(pinchLock)return;
 const d=mobileDrag;if(!d||d.pointer!==e.pointerId){if(prior.pan&&points.size===1){e.preventDefault();mobileBoard.scrollLeft-=e.clientX-prior.x;mobileBoard.scrollTop-=e.clientY-prior.y}return}
 if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<9)return;
 e.preventDefault();
 if(!d.moved){
  d.moved=true;document.body.classList.add("touch-dragging");
  mobileGhost=document.createElement("div");mobileGhost.className="touch-ghost";
  if(d.kind==="group")mobileGhost.textContent="Flytt gruppe";else{if(!selected.has(d.id)){selected.clear();selected.add(d.id);renderSelectionOnly()}const clone=d.el.cloneNode(true);clone.removeAttribute("id");clone.disabled=true;mobileGhost.append(clone);if(selected.size>1)mobileGhost.append(document.createTextNode(" ×"+selected.size))}
  document.body.append(mobileGhost)
 }
 if(mobileGhost){mobileGhost.style.left=e.clientX+"px";mobileGhost.style.top=(e.clientY-22)+"px"}
 const target=touchZone(e.clientX,e.clientY);if(target!==mobileTarget){mobileTarget?.classList.remove("drop-target");mobileTarget=target;mobileTarget?.classList.add("drop-target")}
}
function touchEnd(e){
 if(!points.has(e.pointerId))return;points.delete(e.pointerId);
 if(pinchLock){if(!points.size){pinch=null;pinchLock=false;ignoreMobileClickUntil=Date.now()+350;applyDisplay();store("rummy16.settings",settings);if(started)renderAll()}return}
 const d=mobileDrag;if(!d||d.pointer!==e.pointerId)return;mobileDrag=null;
 if(d.moved){ignoreMobileClickUntil=Date.now()+350;const target=touchZone(e.clientX,e.clientY);clearMobileGhost();if(e.type!=="pointercancel"){const x=e.clientX,y=e.clientY;requestAnimationFrame(()=>mobileDrop(d,target,x,y))}}
}
document.addEventListener("pointerdown",touchDown,{passive:false});
document.addEventListener("pointermove",touchMove,{passive:false});
document.addEventListener("pointerup",touchEnd,{passive:false});
document.addEventListener("pointercancel",touchEnd,{passive:false});
document.addEventListener("click",e=>{if(Date.now()<ignoreMobileClickUntil&&e.target.closest("#board,#hand")){e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener("contextmenu",e=>{if(mobileQuery.matches&&e.target.closest("#board,#hand"))e.preventDefault()},true);
/* Prefer native click. A delayed fallback handles missed clicks after a touch drag.
   Limit to the primary action row so opening a panel never generates a second click. */
let touchButton=null,pendingTouchClick=null,lastFallback=null;
document.addEventListener("pointerdown",e=>{
 if(e.pointerType!=="touch"||!mobileQuery.matches)return;
 const b=e.target.closest(".actions button");if(!b||b.disabled)return;
 touchButton={id:e.pointerId,b,x:e.clientX,y:e.clientY};
},true);
document.addEventListener("pointercancel",e=>{if(touchButton?.id===e.pointerId)touchButton=null},true);
document.addEventListener("pointerup",e=>{
 const t=touchButton;if(!t||t.id!==e.pointerId)return;touchButton=null;
 if(t.b.disabled||!t.b.isConnected||Math.hypot(e.clientX-t.x,e.clientY-t.y)>12||document.elementFromPoint(e.clientX,e.clientY)?.closest("button")!==t.b)return;
 const pending={b:t.b,timer:null};pendingTouchClick=pending;
 pending.timer=setTimeout(()=>{if(pendingTouchClick!==pending)return;pendingTouchClick=null;if(t.b.disabled||!t.b.isConnected)return;lastFallback={b:t.b,until:Date.now()+500};t.b.click()},100)
},true);
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(pendingTouchClick?.b===b){clearTimeout(pendingTouchClick.timer);pendingTouchClick=null}
 if(e.isTrusted&&lastFallback&&Date.now()<lastFallback.until&&b===lastFallback.b){e.preventDefault();e.stopImmediatePropagation()}
},true);

/* V12 archive UI and training. All exported objects contain only this local session's data. */
function position(){return {hand:players[0].hand.map(cloneTile),groups:cloneBoard(board),opened:players[0].opened,opening:openingTarget()}}
function archiveBase(){return {id:series.matchId,date:series.archiveDate||dayKey(),startedAt:series.archiveStartedAt||null,mode:series.training?"training":settings.mode,difficulty:players.slice(1).every(p=>botLevel(p)===botLevel(players[1]))?botLevel(players[1]):"mixed",opponents:players.slice(1).map(p=>({name:p.name,style:p.style||"",difficulty:botLevel(p)})),status:"active",round:series.round}}
function archiveSummary(winner,exhausted){if(!series.matchId)return;const row={...archiveBase(),status:"completed",endedAt:new Date().toISOString(),win:winner===0,winner:players[winner].name,points:players[0].score,seconds:Math.round(elapsed()),turns:metrics.turns,tiles:metrics.tiles,draws:metrics.draws,bestTurn:metrics.bestTurn,remaining:players[0].hand.length,exhausted:!!exhausted,review:V11.reviewSummary(analysisTurns)};archive.put("matches",row);archiveCache=null;cloudArchiveDirty=true;scheduleCloud()}
function recordArchiveEvent(message,humanTurn){
 if(!series.matchId||!players[0])return;
 series.archiveDate ||= dayKey();
 const seq=++archiveSeq,review=humanTurn==null?null:analysisTurns.find(t=>t.turn===humanTurn)||null,kind=humanTurn!=null?"human":message==="Runden er ferdig"?"end":seq===1?"start":"bot";
 const e={id:series.matchId+":"+seq,matchId:series.matchId,seq,kind,message,at:new Date().toISOString(),stock:stock.length,counts:players.map(p=>({name:p.name,count:p.hand.length})),after:position()};
 if(review){e.review=review;if(turnOpportunity?.startBoard&&turnOpportunity.startTiles){const before={hand:turnOpportunity.startTiles,groups:turnOpportunity.startBoard,opened:turnOpportunity.opened,opening:turnOpportunity.opening};if(V12.validPosition(before))e.before=before}}
 if(!V12.validPosition(e.after))delete e.after;
 if(seq===1)archive.put("matches",archiveBase());
 archive.put("events",e);archiveCache=null;cloudArchiveDirty=true;scheduleCloud();
}
function downloadData(filename,data,type){const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function archiveData(){archiveCache=await archive.data();return archiveCache}
function archiveMessage(a){const state=archive.status();return a.matches.length+" arkiverte kamper · "+a.events.length+" registrerte øyeblikk"+(state.error?" · Lagringsproblem: "+state.error+". Eksporter data nå; "+state.pending+" poster ligger foreløpig i minnet.":" · Lagret lokalt på denne enheten.")}
async function refreshArchive(page=menuPage){const a=await archiveData();if(menuPage!==page)return;if(page==="archive"){byId("archiveStatus").textContent=archiveMessage(a);renderArchiveList(a)}else renderTraining(a)}
function renderArchiveList(a){const el=byId("archiveList"),filter=byId("archiveFilter").value;el.replaceChildren();byId("archiveDetail").replaceChildren();const rows=a.matches.filter(m=>filter==="all"||m.status===filter);for(const m of rows.slice(0,150)){const row=element("div","archive-row"),copy=element("div","");copy.append(element("strong","",m.date+" · "+(modeNames[m.mode]||m.mode)),element("small","",m.status==="completed"?(m.win?"Seier":"Tap")+" · "+m.points+" poeng · "+m.turns+" turer":"Ikke fullført"));const btn=element("button","btn secondary mini","Detaljer");btn.addEventListener("click",()=>renderArchiveDetail(m,a));row.append(copy,btn);el.append(row)}if(!rows.length)el.append(element("p","","Ingen kamper registrert ennå. Spill en ny kamp for å bygge opp arkivet."));if(rows.length>150)el.append(element("p","","Viser de siste 150. Eksporten inneholder alle."))}
function renderArchiveDetail(m,a){const el=byId("archiveDetail");el.replaceChildren();el.append(element("h3","",m.date+" · "+(modeNames[m.mode]||m.mode)));const events=a.events.filter(e=>e.matchId===m.id);for(const e of events){const line=element("details","archive-event");line.append(element("summary","",e.seq+" · "+e.message));if(e.review)line.append(element("p","",e.review.played+" lagt ut · "+e.review.available+" kjent mulig · "+(e.review.drawn||0)+" trukket"));if(e.after){line.append(element("p","","Hånd: "+e.after.hand.map(tileLabel).join(" · ")));const area=element("div","replay-board");for(const group of e.after.groups)area.append(renderMeld(group,false,false));line.append(area)}const tr=V12.trainingCandidate(e,true);if(tr){const btn=element("button","btn secondary mini","Prøv denne situasjonen");btn.addEventListener("click",()=>startTraining(tr));line.append(btn)}el.append(line)}el.scrollIntoView({block:"nearest"})}
function renderTraining(a){const el=byId("trainingList");el.replaceChildren();const regular=new Set(a.matches.filter(m=>m.mode!=="training").map(m=>m.id));const candidates=a.events.filter(e=>regular.has(e.matchId)).map(e=>V12.trainingCandidate(e)).filter(Boolean).reverse();for(const t of candidates.slice(0,30)){const line=element("div","archive-row"),copy=element("div","");copy.append(element("strong","","Tur "+t.turn+" · mål "+t.target+" brikker"),element("small","",t.position.hand.length+" brikker på hånden · "+t.position.groups.length+" grupper på bordet"));const btn=element("button","btn secondary mini","Tren");btn.addEventListener("click",()=>startTraining(t));line.append(copy,btn);el.append(line)}if(!candidates.length)el.append(element("p","","Treningssituasjoner dukker opp når arkivet har registrert en tur med en kjent alternativ kombinasjon."))}
function startTraining(t){if(!V12.validPosition(t.position)||!Number.isInteger(t.target)||t.target<1||t.target>t.position.hand.length)return;if(started&&!finished&&!window.confirm("Erstatte pågående spill med en treningsoppgave?"))return;settings={...settings,mode:"puzzle",players:2,rounds:1,time:0,opening:t.position.opening};series={round:1,rounds:1,total:[0,0],training:JSON.parse(JSON.stringify(t))};started=true;paused=false;stopWatch();byId("menu").classList.remove("show");newGame()}
function setupTrainingPosition(){const t=series.training,p=t.position;if(!V12.validPosition(p))throw Error("Ugyldig treningsposisjon");const used=new Set(p.hand.concat(p.groups.flatMap(g=>g.tiles)).map(x=>x.id));stock=V12.deck().filter(x=>!used.has(x.id));players=[{name:settings.name,human:true,hand:p.hand.map(cloneTile),opened:p.opened,score:0},{name:"Trening",id:"puzzle",human:false,hand:[],opened:true,score:0}];board=cloneBoard(p.groups);nextGroupId=Math.max(0,...board.map(g=>g.id+1));current=0;settings.opening=p.opening;series.goal="Legg ut minst "+t.target+" brikker i én gyldig tur.";startHumanTurn();setStatus(series.goal);snapshot("Treningsoppgave starter");renderAll()}
function rematchAvailable(){return !!(started&&finished&&!["puzzle","league","survival","knockout","ranked","daily","career"].includes(settings.mode)&&Number.isInteger(series.startSeed)&&Number.isInteger(series.dealSeed)&&players.slice(1).every(p=>roster.some(b=>b.id===p.id)))}
function rematch(){if(!rematchAvailable())return;const start=series.startSeed,deal=series.dealSeed,ids=players.slice(1).map(p=>p.id),difficulty=botLevel(players[1]);settings={...settings,mode:"custom",rounds:1,adaptive:"off",difficulty};series={round:1,rounds:1,total:Array(settings.players).fill(0),rematchSeed:start,rematchDealSeed:deal,rematchRoster:ids};started=true;paused=false;byId("menu").classList.remove("show");newGame()}
function renderCupBracket(){const el=byId("cupBracketView"),cup=series.cup||profile.lastCup;el.replaceChildren();if(!cup||!Array.isArray(cup.rounds)||!cup.rounds.every(r=>r&&Array.isArray(r.pairs)&&r.pairs.every(p=>p&&p.a&&p.b))){el.append(element("p","","Ingen cup registrert ennå."));return}el.append(element("strong","",cup.size+" deltakere"+(cup.champion?" · Vinner: "+cup.champion.name:cup.eliminated?" · Utslått":" · Pågår")));for(const [i,r] of cup.rounds.entries()){const section=element("details","archive-event");section.open=i===cup.rounds.length-1;section.append(element("summary","","Runde "+(i+1)+" / "+Math.log2(cup.size)));for(const p of r.pairs)section.append(element("div","form-row",p.a.name+" – "+p.b.name+(p.winner?" · "+p.winner.name+" vant"+(p.simulated?" (simulert)":""):" · Ikke spilt")));el.append(section)}}
function renderUltimateCareer(){renderCupBracket();const p=V12.progression(profile),el=byId("ultimateCareer");el.replaceChildren();el.append(element("strong","","Kapittel "+p.chapter+" / 10 · "+p.title),element("p","","Nivå "+p.level+" · "+Math.max(0,100-p.level)+" nivåer til 100"));const bar=element("progress","");bar.max=100;bar.value=Math.min(100,p.level);el.append(bar);const d=V12.daily(profile.matches,dayKey());el.append(element("h4","","Dagens tre oppdrag"));for(const x of d)el.append(element("div","form-row",x.name+" · "+x.value+"/"+x.target+(x.value===x.target?" ✓":"")));const season=V12.season(profile.matches,seasonKey()),s=byId("ultimateSeason");s.replaceChildren();s.append(element("p","",season.points+" sesong-XP · "+season.tiers.filter(t=>t.unlocked).length+"/12 merker"));for(const x of season.tiers)s.append(element("div","form-row",x.name+" · "+x.target+" XP"+(x.unlocked?" ✓":"")));const shelf=byId("ultimateTrophies");shelf.replaceChildren();for(const x of [...(profile.trophies||[]).map(t=>({name:t.name,unlocked:true})),...V11.mastery(profile.matches).map(m=>({name:m.name,unlocked:m.value>=m.target})),...season.tiers])shelf.append(element("div","trophy-line",x.name+(x.unlocked?" ✓":" · Låst")))}
function renderUltimateRecords(){const el=byId("ultimateRecords");el.replaceChildren();const m=profile.matches||[],months=V10.summary(m).months;const best=months.slice().sort((a,b)=>b.points-a.points)[0];for(const [label,value] of [["Beste måned",best?best.name+" · "+best.points+" p":"–"],["Lengste kamp",m.length?Math.round(Math.max(0,...m.map(x=>Number(x.seconds)||0))/60)+" min":"–"],["Største seier",Math.max(0,...m.filter(x=>x.win).map(x=>Number(x.points)||0))+" p"]]){const card=element("div","development-card");card.append(element("span","",label),element("strong","",value));el.append(card)}}
function stopWatch(){if(watchTimer!==null){clearInterval(watchTimer);watchTimer=null}byId("watchAuto").textContent="Autospill"}
function renderWatch(){if(!watch)return;const x=watch.view(),el=byId("watchBoard");el.replaceChildren();byId("watchSummary").textContent="Tur "+x.turn+" · bunke "+x.stock+" · "+x.message+" · "+x.players.map(p=>p.name+": "+p.count).join(" | ");for(const group of x.board)el.append(renderMeld(group,false,false));byId("watchStep").disabled=x.done;byId("watchAuto").disabled=x.done;if(x.done)stopWatch()}
byId("watchStart").addEventListener("click",()=>{stopWatch();watch=V12.spectator(V12.hash(Date.now()),4);renderWatch()});
byId("watchStep").addEventListener("click",()=>{watch?.step();renderWatch()});
byId("watchAuto").addEventListener("click",()=>{if(watchTimer!==null){stopWatch();return}if(!watch)return;byId("watchAuto").textContent="Pause";watchTimer=setInterval(()=>{watch.step();renderWatch()},450)});
byId("archiveFilter").addEventListener("change",()=>{if(archiveCache)renderArchiveList(archiveCache)});
byId("archiveJson").addEventListener("click",async()=>{const a=await archiveData();downloadData("rummytummy-arkiv-"+dayKey()+".json",JSON.stringify({...a,legacyMatches:profile.matches,backup:V4.backup(localBackupData())},null,2),"application/json");byId("archiveStatus").textContent=archiveMessage(a)});
byId("archiveMatches").addEventListener("click",async()=>{const a=await archiveData();downloadData("rummytummy-kamper-"+dayKey()+".csv",V12.csv(a.matches,[["ID","id"],["Dato","date"],["Modus","mode"],["Nivå","difficulty"],["Status","status"],["Seier","win"],["Vinner","winner"],["Poeng","points"],["Sekunder","seconds"],["Turer","turns"],["Brikker lagt ut","tiles"],["Trukket","draws"],["Beste trekk","bestTurn"],["Motstandere","opponents"],["Analyse","review"]]),"text/csv;charset=utf-8")});
byId("archiveTurns").addEventListener("click",async()=>{const a=await archiveData(),rows=a.events.map(e=>({...e,...(e.review||{})}));downloadData("rummytummy-trekk-"+dayKey()+".csv",V12.csv(rows,[["Kamp","matchId"],["Sekvens","seq"],["Tid","at"],["Type","kind"],["Hendelse","message"],["Tur","turn"],["Lagt ut","played"],["Mulig","available"],["Trukket","drawn"],["Tidsavbrudd","timedOut"],["Brikker brukt","used"],["Alternativer","examples"],["Før","before"],["Etter","after"]]),"text/csv;charset=utf-8")});
byId("archiveImport").addEventListener("click",()=>byId("archiveFile").click());
byId("archiveFile").addEventListener("change",async()=>{const input=byId("archiveFile");try{const file=input.files?.[0];if(!file)return;if(file.size>100e6)throw Error("Arkivet er større enn 100 MB.");const a=V12.validateArchive(JSON.parse(await file.text()));if(!window.confirm("Slå sammen arkivet med lokale data? Eksisterende poster beholdes."))return;await archive.merge({format:"RUMMYTUMMY-ARCHIVE",version:1,...a});cloudArchiveDirty=true;scheduleCloud();await refreshArchive("archive")}catch(e){byId("archiveStatus").textContent="Import feilet: "+e.message}finally{input.value=""}});
byId("rematchBtn").addEventListener("click",rematch);byId("resultRematch").addEventListener("click",rematch);


/* Optional cloud sync. All gameplay and persistence stay local-first. */
function accountNotice(msg){byId("accountStatus").textContent=msg;byId("accountMode").textContent=Account.uuid(accountId)?"Konto · "+(navigator.onLine?"Lokal + sky ved synkronisering":"Offline"):"Gjest · Lokal lagring"}
function renderAccount(){const active=Account.uuid(accountId);byId("accountForm").hidden=false;byId("accountControls").hidden=!active;byId("accountLocalNote").textContent=active?"Du spiller i kontoens lokale profil. Sist synkronisert: "+(Account.meta(accountId).last||"ikke ennå"):"";byId("accountLogin").textContent=active?"Logg inn på nytt":"Logg inn";byId("accountCreatePanel").hidden=active;byId("accountRecoverPanel").hidden=active;if(!active)accountNotice("Gjest · Gratis · Lagres på denne enheten.");else if(!byId("accountStatus").textContent||byId("accountStatus").textContent==="Spill som gjest")accountNotice("Konto · Lokal lagring er aktiv. Sjekker skylagring.")}
function accountLock(on){cloudBusy=on;for(const id of ["accountSync","accountPull","accountPush","accountImportGuest","accountLogout","accountLogin","accountSignup","accountRecover"])byId(id).disabled=on}
function scheduleCloud(delay=4000){if(!Account.uuid(accountId)||cloudLeaving||cloudBlocked)return;clearTimeout(cloudTimer);cloudTimer=setTimeout(()=>{cloudTimer=null;syncAccount("auto")},delay)}
function scopedSave(data,id){const validated=V4.parseBackup(V4.backup(data)),old=Object.fromEntries(V4.keys.map(k=>[k,localStorage.getItem(Account.localKey(k,id))]));try{for(const k of V4.keys){const key=Account.localKey(k,id);if(validated[k]===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(validated[k]))}}catch(e){for(const k of V4.keys){try{const key=Account.localKey(k,id);if(old[k]===null)localStorage.removeItem(key);else localStorage.setItem(key,old[k])}catch{}}throw e}}
function savedAccountData(){const data={"rummy16.settings":load("rummy16.settings",settings),"rummy16.profile":load("rummy16.profile",profile),"rummy16.game":load(stateKey,null)};return V4.parseBackup(V4.backup(data))}
async function syncAccount(action="auto"){
 if(!Account.uuid(accountId)||cloudBusy||cloudLeaving)return;if(!navigator.onLine){accountNotice("Offline · Spillet lagres lokalt. Skydata synkroniseres når nettet er tilbake.");return}if(action==="auto"&&cloudBlocked)return;
 accountLock(true);const generation=cloudGeneration;let rerun=false;
 try{const s=await Account.session(accountId);const remote=await Account.remoteSave(s),m=Account.meta(accountId),decision=Account.decision(m,remote,action);
 if(decision==="conflict"){cloudBlocked=true;accountNotice("Skyen har en annen lagringsversjon. Velg Hent skydata eller Bruk denne enhetens lagring. Ingen data er overskrevet.");return}
 if(decision==="missing"){accountNotice("Ingen lagring i skyen ennå. Lokale data er beholdt.");return}
 if(decision==="pull"){
 const data={"rummy16.settings":remote.settings,"rummy16.profile":remote.career,"rummy16.game":remote.game};V4.parseBackup(V4.backup(data));await Account.archiveSync(s,await archive.data(),archive);if(cloudGeneration!==generation||Account.meta(accountId).stamp!==m.stamp)throw Error("Lokale data ble endret under synkronisering. Prøv igjen fra menyen.");scopedSave(data,accountId);Account.writeMeta(accountId,{revision:remote.revision,dirty:false,last:new Date().toISOString(),stamp:m.stamp});cloudLeaving=true;window.location.reload();return
 }
 let revision=remote?.revision||null;if(decision==="insert"||decision==="update"){const data=savedAccountData(),uploaded=await Account.uploadSave(s,data,remote);revision=uploaded.revision;const latest=Account.meta(accountId);Account.writeMeta(accountId,{revision,dirty:cloudGeneration!==generation||latest.stamp!==m.stamp,last:new Date().toISOString(),stamp:latest.stamp});await Account.profile(s,data["rummy16.settings"].name,data["rummy16.settings"].avatar)}
 if(action!=="auto"||cloudArchiveDirty&&(Date.now()-cloudLastArchive>45000)){const archiveGeneration=cloudGeneration;await Account.archiveSync(s,await archive.data(),archive);cloudLastArchive=Date.now();cloudArchiveDirty=archiveGeneration!==cloudGeneration;archiveCache=null}
 cloudBlocked=false;rerun=cloudGeneration!==generation||Account.meta(accountId).dirty;accountNotice("Tilkoblet · Lokale data og skylagring synkronisert"+(cloudArchiveDirty?" · Arkiv synkroniseres separat.":"."));
 }catch(e){accountNotice("Lokal lagring beholdt. "+Account.errorText(e));if(e?.status===409)cloudBlocked=true}finally{accountLock(false);if(rerun&&!cloudBlocked)scheduleCloud();else if(cloudArchiveDirty&&!cloudBlocked&&navigator.onLine)scheduleCloud(60000)}
}
async function authSubmit(){if(cloudBusy||!byId("accountLoginForm").reportValidity())return;accountLock(true);const identifier=byId("accountEmail").value.trim(),password=byId("accountPassword").value;byId("accountPassword").value="";
 try{const s=await Account.login(identifier,password);if(Account.uuid(accountId)&&s.id!==accountId){await Account.logout(s.id);throw Error("Du spiller allerede i en annen lokal kontoprofil. Logg ut først.")}
 saveGame();cloudLeaving=true;clearTimeout(cloudTimer);Account.select(s.id);window.location.reload()
 }catch(e){accountNotice(Account.errorText(e))}finally{accountLock(false)}}
byId("accountLoginForm").addEventListener("submit",e=>{e.preventDefault();authSubmit()});
let recoveryDraft=null;
byId("accountCreateForm").addEventListener("submit",async e=>{e.preventDefault();if(cloudBusy||Account.uuid(accountId)||!byId("accountCreateForm").reportValidity())return;const name=byId("accountNewName").value,p=byId("accountNewPassword").value,repeat=byId("accountRepeatPassword").value;
 try{const username=Account.normalizeUsername(name);if(p!==repeat)throw Error("Passordene er ikke like.");if(!Account.validNewPassword(p))throw Error("Velg minst 12 tegn og maksimalt 72 UTF-8-byte.");if(recoveryDraft?.created)throw Error("Kontoen er opprettet. Lagre koden og logg inn.");if(!recoveryDraft||recoveryDraft.username!==username)recoveryDraft={username,code:Account.recoveryCode(),created:false};const c=recoveryDraft.code;byId("accountRecoveryGenerated").value=c;byId("accountRecoveryDisplay").hidden=false;
 accountLock(true);byId("accountNewPassword").value="";byId("accountRepeatPassword").value="";await Account.signup(username,p,c);recoveryDraft.created=true;byId("accountEmail").value=username;accountNotice("Konto opprettet! Lagre gjenopprettingskoden nedenfor og logg inn med brukernavn og passord.");
 }catch(err){accountNotice(Account.errorText(err))}finally{accountLock(false)}});
byId("accountCopyCode").addEventListener("click",async()=>{const el=byId("accountRecoveryGenerated");try{await navigator.clipboard.writeText(el.value);accountNotice("Gjenopprettingskoden er kopiert. Lagre den sikkert.")}catch{el.select();accountNotice("Marker og kopier koden manuelt.")}});
byId("accountRecoverForm").addEventListener("submit",async e=>{e.preventDefault();if(cloudBusy||Account.uuid(accountId)||!byId("accountRecoverForm").reportValidity())return;const u=byId("accountRecoverName").value,p=byId("accountRecoverPassword").value,c=byId("accountRecoverCode").value;
 try{if(p!==byId("accountRecoverRepeat").value)throw Error("Passordene er ikke like.");accountLock(true);await Account.recover(u,p,c);byId("accountRecoverForm").reset();byId("accountRecoverPanel").open=false;byId("accountEmail").value=Account.normalizeUsername(u);accountNotice("Passordet er endret. Logg inn med det nye passordet. Behold gjenopprettingskoden.")}catch(err){accountNotice(Account.errorText(err))}finally{byId("accountRecoverPassword").value="";byId("accountRecoverRepeat").value="";byId("accountRecoverCode").value="";accountLock(false)}});
byId("accountSync").addEventListener("click",()=>{cloudBlocked=false;syncAccount("auto")});
byId("accountPull").addEventListener("click",()=>{if(window.confirm("Hent skyens karriere og pågående spill? Kontoens lokale karriere og spill erstattes. Eksporter først hvis du vil beholde dem. Gjestedata beholdes."))syncAccount("pull")});
byId("accountPush").addEventListener("click",()=>{if(window.confirm("Bruk denne enhetens karriere og pågående spill i skyen? Den eksisterende skykopien erstattes. Arkivet slås sammen."))syncAccount("push")});
byId("accountImportGuest").addEventListener("click",async()=>{if(!Account.uuid(accountId)||cloudBusy)return;if(!window.confirm("Kopier gjestens karriere og pågående spill til kontoen? Kontoens lokale karriere erstattes. Gjestedata beholdes. Eventuell skyversjon må bekreftes separat."))return;accountLock(true);try{const data=Object.fromEntries(V4.keys.map(k=>[k,JSON.parse(localStorage.getItem(k)||"null")]));if(!data["rummy16.settings"]||!data["rummy16.profile"])throw Error("Fant ingen komplett gjestelagring. Spill en kamp som gjest først.");V4.parseBackup(V4.backup(data));const guest=V12.archive(),a=await guest.data();if(guest.status().error)throw Error("Kunne ikke lese gjestens arkiv.");await archive.merge(a);scopedSave(data,accountId);Account.writeMeta(accountId,{...Account.meta(accountId),revision:null,dirty:true});cloudLeaving=true;window.location.reload()}catch(e){accountNotice(Account.errorText(e))}finally{accountLock(false)}});
byId("accountLogout").addEventListener("click",async()=>{if(cloudBusy||!Account.uuid(accountId))return;if(!window.confirm("Logg ut og gå tilbake til gjest? Kontoens lokale lagring beholdes på enheten. Du kan logge inn igjen senere."))return;accountLock(true);saveGame();cloudLeaving=true;clearTimeout(cloudTimer);try{await Account.logout(accountId)}finally{Account.select("guest");window.location.reload()}});
byId("accountGuest").addEventListener("click",()=>showHomePage("play"));
window.addEventListener("online",()=>{if(Account.uuid(accountId))scheduleCloud(1000)});
window.addEventListener("storage",e=>{if(e.key==="rummy13.active"&&Account.scope()!==accountId){cloudLeaving=true;clearTimeout(cloudTimer);accountNotice("Kontoprofilen er byttet i en annen fane. Åpne menyen på nytt ved å laste siden på nytt.")}});
window.addEventListener("offline",()=>{if(Account.uuid(accountId))accountNotice("Offline · Lokal lagring er aktiv.")});

if(/(?:^#|&)access_token=/.test(window.location.hash)){try{window.history.replaceState(null,"",window.location.pathname+window.location.search)}catch{}}
mobileMode();
applyTheme();restoreGame();applyTheme();showMenu();renderAccount();if(Account.uuid(accountId))scheduleCloud(1000);
})();
