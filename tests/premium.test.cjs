/* RummyTummy deterministic regression suite — npm test */
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const ctx=vm.createContext({});
for(const file of ["rules.js","ai.js","career.js","competition.js","experience.js","premium.js","v11.js","v12.js","account.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"..",file),"utf8"),ctx,{filename:file});
const {RummyRules:R,RummyAI:A,RummyV10:P,RummyV4:C}=ctx;
let count=0;function check(condition,label){assert.ok(condition,label);count++}
const t=(id,value,color)=>({id,value,color,jokerAs:null});
const a=t(1,10,"red"),b=t(2,11,"red"),c=t(3,12,"red"),j=t(4,0,"joker");
check(R.meldCheck([a,b,c]).points===33,"valid run");
check(!R.meldCheck([a,b,t(5,13,"red")]),"gap invalid");
check(!R.meldCheck([t(1,13,"blue"),t(2,1,"blue"),t(3,2,"blue")]),"no wrapping");
check(!R.meldCheck([a,a,c]),"duplicate id invalid");
check(!R.meldCheck([t(1,99,"blue"),t(2,99,"red"),t(3,99,"black")]),"invalid value");
check(!R.meldCheck([t(1,3,"cyan"),t(2,3,"red"),t(3,3,"blue")]),"invalid color");
check(R.meldCheck([a,b,j]).points===33,"joker");
check(R.meldCheck([t(1,5,"red"),t(2,5,"blue"),t(3,5,"black")]).kind==="Gruppe","valid group");
check(!R.meldCheck([t(1,5,"red"),t(2,5,"red"),t(3,5,"black")]),"same color group invalid");
check(!P.handReview([a,b],[],false).openingPossible,"opening incomplete");
check(P.handReview([a,b,c],[],false).openingPossible,"opening valid");
check(P.handReview([t(5,13,"red")],[{id:1,tiles:[a,b,c]}],true).extensionCount===1,"board extension");
let state=42;function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
const deck=[];for(const color of ["red","blue","black","orange"])for(let copy=0;copy<2;copy++)for(let value=1;value<=13;value++)deck.push(t(deck.length,value,color));deck.push(t(104,0,"joker"),t(105,0,"joker"));
for(let n=0;n<1000;n++){
 const pool=deck.slice();for(let i=pool.length-1;i>0;i--){const k=Math.floor(random()*(i+1));[pool[i],pool[k]]=[pool[k],pool[i]]}
 const hand=pool.slice(0,14+n%5),options=R.findMelds(hand,650);
 for(const m of options)check(!!R.meldCheck(m.tiles),"generated meld legal");
 const plan=P.advancedPlan(hand,options,"flex",n%2===0),ids=plan.flatMap(m=>m.tiles.map(t=>t.id));
 check(new Set(ids).size===ids.length,"planner no duplicates");
 check(ids.every(id=>hand.some(t=>t.id===id)),"planner owns tiles");
 check(plan.every(m=>!!R.meldCheck(m.tiles)),"planner legal");
 const old=A.masterPlan(hand,options,"flex",n%2===0);
 if(old.flatMap(m=>m.tiles).length===hand.length)check(ids.length===hand.length,"keeps winning plan");
}
const stats=P.summary([{date:"2026-12-01",mode:"classic",win:true,points:30,xp:40,seconds:60,turns:5,tiles:14,opponents:["Mia","Mia"]},{date:"2026-11-01",mode:"classic",win:false,points:-10,xp:10,opponents:["Mia"]}]);
check(stats.games===2&&stats.modes[0].rate===50,"mode results");
check(stats.months[0].name==="2026-12"&&stats.rivals[0].games===2,"history and rivals");
check(P.csv([{date:"2026-12-01",mode:"=unsafe",win:true,points:-5}]).includes("'=unsafe"),"safe CSV text");
check(P.csv([]).includes("Dato"),"CSV header");
check(C.gameValid(null),"empty saved game accepted");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8"),game=fs.readFileSync(path.join(__dirname,"..","game.js"),"utf8");
const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
for(const id of new Set([...game.matchAll(/byId\("([^"]+)"\)/g)].map(m=>m[1])))check(ids.has(id),"DOM id "+id);
for(const file of ["rules.js","ai.js","career.js","competition.js","experience.js","premium.js","v11.js","v12.js","game.js","pwa.js","sw.js"])new vm.Script(fs.readFileSync(path.join(__dirname,"..",file),"utf8"),{filename:file});
const V=ctx.RummyV11;
// Each candidate must preserve every tile, board legality and untouched inputs.
for(let n=0;n<100;n++){
 const pool=deck.slice();for(let i=pool.length-1;i>0;i--){const k=Math.floor(random()*(i+1));[pool[i],pool[k]]=[pool[k],pool[i]]}
 const hand=pool.slice(0,14),rest=pool.slice(14),groups=R.findMelds(rest.slice(0,20),100).slice(0,1).map((m,i)=>({id:i,tiles:m.tiles})),before=JSON.stringify([hand,groups]);
 const plan=V.jointPlan(hand,groups,["safe","bold","run","group","joker","flex"][n%6],n%2===0,"hard");
 const all=plan.hand.concat(plan.board.flatMap(g=>g.tiles),plan.melds.flatMap(g=>g.tiles)),original=hand.concat(groups.flatMap(g=>g.tiles));
 check(JSON.stringify([hand,groups])===before,"planner immutable");
 check(all.length===original.length&&new Set(all.map(t=>t.id)).size===original.length&&all.every(t=>original.some(o=>o.id===t.id)),"joint conservation");
 check(plan.board.concat(plan.melds).every(g=>R.meldCheck(g.tiles)),"joint legal");
}
const ext=V.jointPlan([t(4,13,"red")],[{id:1,tiles:[a,b,c]}],"flex",true,"expert");
check(ext.hand.length===0&&ext.board[0].tiles.length===4,"joint extension wins");
const perf=V.performance([{win:true,turns:4,tiles:12,points:25,bestTurn:8,difficulty:"master",review:{turns:4,timeouts:0,opened:true,strongTurns:2}}]);
check(perf.recent.rate===100&&perf.recent.tilesPerTurn===3&&perf.previous.rate===null,"development");
check(perf.masterWins===1&&perf.clean===1&&perf.strong===2,"mastery metrics");
check(V.mastery([]).every(x=>x.value===0),"legacy empty career");
check(V.reviewSummary([{played:4,opening:true},{played:0,timedOut:true}]).timeouts===1,"review timeouts");
const grand=V.jointPlan([t(4,13,"red")],[{id:1,tiles:[a,b,c]}],"run",true,"grandmaster");check(grand.hand.length===0,"grandmaster extension");check(V.volume(120,70)===100&&V.volume(-1,70)===0,"volume bounds");check(V.tidyOrder([{id:2,tiles:[a,b,c]}])[0]===2,"tidy stable");check(V.records([{win:true,seconds:30,bestTurn:6,difficulty:"grandmaster"}]).grandWins===1,"grandmaster records");const U=ctx.RummyV12;check(U.deck().length===106,"V12 deck");
const pos={hand:[U.deck()[9]],groups:[],opened:true,opening:30};check(U.validPosition(pos),"valid archived position");check(!U.validPosition({...pos,hand:[pos.hand[0],pos.hand[0]]}),"reject duplicate tile");
check(U.adaptive(Array.from({length:6},()=>({mode:"classic",adaptive:true,win:true,difficulty:"hard"})),"hard")==="expert","adaptive climb");
check(U.daily([{date:"2026-12-10",win:true,tiles:20}],"2026-12-10").length===3,"daily objectives");
check(U.season([{date:"2026-12-10",xp:100}],"2026-12").tiers[0].unlocked,"season badge");
check(U.csv([{x:"=1"}],[["X","x"]]).includes("'=1"),"archive CSV formula protection");
check(U.validateArchive({format:"RUMMYTUMMY-ARCHIVE",version:1,matches:[],events:[]}).events.length===0,"archive format");
const watch=U.spectator(123,4);for(let i=0;i<30;i++){const view=watch.step();check(view.board.every(g=>R.meldCheck(g.tiles)),"spectator legal");check(view.stock+view.players.reduce((n,p)=>n+p.count,0)+view.board.reduce((n,g)=>n+g.tiles.length,0)===106,"spectator conservation");if(view.done)break}
for(const size of [8,16,32]){const cup=U.cupCreate(size,"Human",[{id:"a",name:"A",difficulty:"normal"},{id:"b",name:"B",difficulty:"expert"}],123);for(let i=0;i<Math.log2(size);i++){check(!!U.cupOpponent(cup),"cup opponent");U.cupAdvance(cup,true)}check(cup.champion.key==="human","cup winner "+size);check(cup.rounds.reduce((n,r)=>n+r.pairs.length,0)===size-1,"cup bracket size")}
const lossCup=U.cupCreate(32,"Human",[{id:"a",name:"A",difficulty:"normal"}],12);U.cupAdvance(lossCup,false);check(lossCup.eliminated&&lossCup.champion.key!=="human","eliminated cup completes");
const tr={kind:"human",review:{turn:1,available:1,played:0},before:pos,matchId:"abc"};check(U.trainingCandidate(tr).target===1,"training from missed turn");check(U.trainingCandidate({...tr,review:{turn:1,available:1,played:1}},true).target===1,"rewind successful turn");
const Ac=ctx.RummyAccount;check(Ac.normalizeUsername(" Menes800 ")==="menes800","username canonical");check(Ac.loginAddress("Menes800")==="menes800@accounts.rummytummy.invalid","username internal alias");check(Ac.loginAddress("old@example.com")==="old@example.com","legacy email preserved");let badName=false;try{Ac.normalizeUsername("a@b")}catch{badName=true}check(badName,"reject invalid username");const uid="12345678-1234-1234-1234-123456789abc";check(Ac.localKey("rummy16.game","guest")==="rummy16.game","guest legacy save retained");check(Ac.localKey("rummy16.game",uid)!=="rummy16.game","account namespace isolated");check(Ac.dbName(uid)!==Ac.dbName("guest"),"archive namespace isolated");check(Ac.decision({revision:null,dirty:true},{revision:5})==="conflict","initial remote cannot overwrite");check(Ac.decision({revision:4,dirty:true},{revision:5})==="conflict","stale write blocked");check(Ac.decision({revision:5,dirty:true},{revision:5})==="update","matched revision");check(Ac.decision({revision:5,dirty:false},{revision:5})==="clean","clean sync");check(Ac.decision({revision:null,dirty:true},null)==="insert","initial insert");const plan=Ac.archivePlan({matches:[{id:"m",status:"completed"}],events:[{id:"m:1",matchId:"m"},{id:"m:2",matchId:"m"}]},{matches:[{id:"m",status:"active"}],events:[{id:"m:1"}]});check(plan.completed.length===1&&plan.events.length===1,"archive dedup and completion");console.log("PASS: "+count+" assertions, 1000 deterministic hands, 100 joint planning scenarios, V12 archive and V13 account isolation tests.");
