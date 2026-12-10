const { chromium } = require("playwright");
const assert=require("node:assert/strict"),fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1366,height:768}});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
  await page.locator("#startBtn").waitFor({state:"visible"});await page.locator('[data-page="account"]').click();assert.match(await page.locator("#accountStatus").innerText(),/Gjest/);assert.ok(await page.locator("#accountControls").isHidden());await page.locator("#accountGuest").click();
  assert.match(await page.title(),/V13\.1/);
  await page.locator('[data-page="stats"]').click();
  await page.locator("#premiumStats").waitFor({state:"visible"});
  assert.match(await page.locator("#premiumStats").innerText(),/Rivalanalyse/);
  await page.locator("#developmentStats").waitFor({state:"visible"});assert.match(await page.locator("#developmentStats").innerText(),/Brikker per tur/);
  await page.locator('[data-page="career"]').click();await page.locator("#masteryList").waitFor({state:"visible"});assert.match(await page.locator("#masteryList").innerText(),/Bordstrateg/);
  await page.locator('[data-page="archive"]').click();await page.locator("#archiveStatus").waitFor({state:"visible"});await page.waitForFunction(()=>document.getElementById("archiveStatus").textContent.includes("arkiverte kamper"));
  await page.locator('[data-page="training"]').click();await page.locator("#watchStart").click();await page.locator("#watchStep").click();assert.match(await page.locator("#watchSummary").innerText(),/Tur 1/);
  await page.locator('[data-page="play"]').click();
  await page.locator("#playerSetting").selectOption("2");
  await page.locator("#difficultySetting").selectOption("easy");
  await page.locator("#timeSetting").selectOption("0");
  await page.locator("#startBtn").click();
  await page.waitForFunction(()=>!document.getElementById("coachBtn").disabled);
  assert.ok(await page.locator("#hand .tile").count()>=14);
  const chrome=await page.evaluate(()=>({header:document.querySelector("header").getBoundingClientRect().height,boardTop:document.querySelector(".table-layout").getBoundingClientRect().top,handBottom:document.querySelector("#endBtn").getBoundingClientRect().bottom,height:innerHeight,doc:document.documentElement.scrollWidth,width:innerWidth}));
  assert.ok(chrome.header<=44,"Slim header: "+JSON.stringify(chrome));
  assert.ok(chrome.boardTop<=150,"Compact top: "+JSON.stringify(chrome));
  assert.ok(chrome.handBottom<=chrome.height+1&&chrome.doc<=chrome.width+1,"Fit viewport: "+JSON.stringify(chrome));
  console.log("PASS: desktop compact chrome "+JSON.stringify(chrome));
  // Test short effective viewports, e.g. browser zoom and toolbars on laptops.
  for(const [width,height] of [[1100,540],[1000,480],[900,420],[800,450],[1366,768]]){
   await page.setViewportSize({width,height});
   const layout=await page.evaluate(()=>{const end=document.querySelector("#endBtn").getBoundingClientRect(),rack=document.querySelector("#hand").getBoundingClientRect(),board=document.querySelector("#board").getBoundingClientRect();return {width:innerWidth,height:innerHeight,end:end.bottom,rack:rack.bottom,board:board.height,docHeight:document.documentElement.scrollHeight,bodyHeight:document.body.scrollHeight,scrollY:scrollY}});
   assert.ok(layout.end<=height+1&&layout.rack<=height+1&&layout.board>=40&&layout.scrollY===0,"Short viewport "+JSON.stringify(layout));
   assert.ok(layout.docHeight<=height+1&&layout.bodyHeight<=height+1,"No page overflow "+JSON.stringify(layout));
   console.log("PASS: desktop fit "+JSON.stringify(layout));
  }
  const suits=await page.evaluate(()=>["blue","red","black","orange"].map(suit=>{const e=document.createElement("span");e.className="tile "+suit;e.textContent="13";document.querySelector("#hand").append(e);const c=getComputedStyle(e),mark=getComputedStyle(e,"::after");const value={suit,color:c.color,edge:c.borderBottomColor,mark:mark.content};e.remove();return value}));
  assert.equal(new Set(suits.map(s=>s.mark)).size,4);assert.equal(new Set(suits.map(s=>s.color)).size,4);assert.equal(new Set(suits.map(s=>s.edge)).size,4);
  console.log("PASS: four distinct suit colors and symbols "+JSON.stringify(suits));
  await page.locator("#coachBtn").click();
  assert.ok(await page.locator("#coachPanel").isVisible());
  assert.match(await page.locator("#coachText").innerText(),/håndpoeng/);
  await page.locator("#coachClose").click();
  await page.locator("#sortColor").click();
  const beforeDraw=await page.locator("#hand .tile").evaluateAll(ts=>ts.map(t=>t.dataset.moveId));
  await page.locator("#endBtn").click();
  await page.waitForFunction(()=>!document.getElementById("coachBtn").disabled);
  const afterDraw=await page.locator("#hand .tile").evaluateAll(ts=>ts.map(t=>t.dataset.moveId));
  assert.equal(afterDraw.length,beforeDraw.length+1,"exactly one tile drawn");
  const newId=await page.locator("#hand .new-draw").getAttribute("data-move-id");assert.deepEqual(afterDraw.filter(id=>id!==newId),beforeDraw,"existing relative order unchanged");
  const sorted=await page.locator("#hand .tile").evaluateAll(ts=>ts.map(t=>({color:["blue","red","black","orange","joker"].findIndex(c=>t.classList.contains(c)),value:Number(t.innerText)||0})));assert.ok(sorted.every((x,i)=>i===0||sorted[i-1].color<x.color||sorted[i-1].color===x.color&&sorted[i-1].value<=x.value),"automatic color order");
  assert.equal(await page.locator("#hand .new-draw").count(),1);
  assert.equal(await page.locator("#hand .new-draw").getAttribute("data-move-id"),newId);
  assert.match(await page.locator("#lastDraw").innerText(),/NY/);
  await page.waitForTimeout(600);
  assert.equal(await page.locator("#hand .new-draw").count(),1,"marker survives animation and opponent turns");
  console.log("PASS: one new tile, stable rack order, persistent marker");
  await page.locator("#sortManual").click();const manualBefore=await page.locator("#hand .tile").evaluateAll(ts=>ts.map(t=>t.dataset.moveId));await page.locator("#endBtn").click();await page.waitForFunction(()=>!document.getElementById("coachBtn").disabled);const manualAfter=await page.locator("#hand .tile").evaluateAll(ts=>ts.map(t=>t.dataset.moveId));assert.deepEqual(manualAfter.slice(0,-1),manualBefore);const manualId=manualAfter.at(-1);
  await page.locator("#newGameTop").click();
  await page.locator('[data-page="archive"]').click();await page.waitForFunction(()=>document.getElementById("archiveStatus").textContent.includes("1 arkiverte kamper"));const archiveDownload=page.waitForEvent("download");await page.locator("#archiveJson").click();const downloaded=await archiveDownload;assert.match(downloaded.suggestedFilename(),/rummytummy-arkiv-.*\.json/);const archived=JSON.parse(fs.readFileSync(await downloaded.path(),"utf8"));assert.equal(archived.format,"RUMMYTUMMY-ARCHIVE");assert.equal(archived.matches.length,1);assert.equal(archived.events.filter(e=>e.kind==="human").length,2);assert.ok(archived.events.filter(e=>e.kind==="human").every(e=>e.before&&e.after));assert.ok(archived.backup.data["rummy16.game"]);console.log("PASS: exported actual match events and before/after board data");
  await page.locator('[data-page="settings"]').click();
  await page.locator("#refreshAppBtn").waitFor({state:"visible"});
  const download=page.waitForEvent("download");
  await page.locator("#exportSave").click();assert.match((await download).suggestedFilename(),/rummytummy-.*\.json/);
  await page.reload({waitUntil:"networkidle"});
  await page.locator("#resumeBtn").waitFor({state:"visible"});
  assert.ok(await page.locator("#resumeBtn").isEnabled());
  await page.locator("#resumeBtn").click();
  await page.locator("#hand .tile").first().waitFor({state:"visible"});
  assert.ok(await page.locator("#board").isVisible());
  assert.equal(await page.locator("#hand .new-draw").getAttribute("data-move-id"),manualId,"draw mark restored from save");
  await page.locator("#newGameTop").click();await page.locator('[data-page="archive"]').click();await page.waitForFunction(()=>document.getElementById("archiveStatus").textContent.includes("1 arkiverte kamper"));assert.equal(await page.locator("#archiveList .archive-row").count(),1);
  await page.locator('[data-page="play"]').click();await page.locator("#modeSetting").selectOption("puzzle");await page.locator("#puzzleSetting").selectOption("0");page.once("dialog",d=>d.accept());await page.locator("#startBtn").click();await page.locator("#endBtn").click();await page.locator("#overlay.show").waitFor({state:"visible"});assert.match(await page.locator("#resultTitle").innerText(),/Prøv igjen/);
  await page.locator("#resultMenu").click();await page.locator('[data-page="training"]').click();await page.waitForFunction(()=>document.querySelectorAll("#trainingList .archive-row").length>0);await page.locator("#trainingList .archive-row").filter({hasText:"mål 3 brikker"}).first().locator("button").click();await page.locator("#hand .tile").first().waitFor({state:"visible"});assert.equal(await page.locator("#hand .tile").count(),3);for(const tile of await page.locator("#hand .tile").all())await tile.click();await page.locator("#layBtn").click();await page.locator("#endBtn").click();await page.locator("#overlay.show").waitFor({state:"visible"});assert.match(await page.locator("#resultTitle").innerText(),/Trening bestått/);console.log("PASS: persistent archive and training from missed puzzle turn");
  // Mock remote requests in an isolated browser context. No real account or email created.
  await page.locator("#resultMenu").click();await page.locator('[data-page="account"]').click();
  const uid="11111111-1111-4111-8111-111111111111",origin="https://rtgqblknmgxtrdsfqkbx.supabase.co";let save=null,requests=0;
  const guestBefore=await page.evaluate(()=>({game:JSON.parse(localStorage.getItem("rummy16.game")).series.matchId,profile:localStorage.getItem("rummy16.profile")}));
  await page.route(origin+"/**",async route=>{const req=route.request(),u=new URL(req.url()),method=req.method();requests++;let data=null,status=200;const headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET,POST,PATCH,OPTIONS","access-control-allow-headers":"*","content-type":"application/json"};if(method==="OPTIONS"){await route.fulfill({status:204,headers});return}
   if(u.pathname==="/functions/v1/rummy-simple-accounts"){const body=req.postDataJSON();assert.match(body.username,/^[a-z0-9_]{3,24}$/);assert.match(body.recoveryCode.replace(/-/g,""),/^[0-9a-f]{32}$/);data={ok:true,username:body.username};status=body.action==="signup"?201:200;}else if(u.pathname==="/auth/v1/token")data={access_token:"mock-access",refresh_token:"mock-refresh",expires_in:3600,user:{id:uid,email:"test@example.invalid"}};
   else if(u.pathname==="/auth/v1/user")data={id:uid,email:"test@example.invalid"};
   else if(u.pathname==="/rest/v1/player_saves"){if(method==="GET")data=save?[save]:[];else{const body=req.postDataJSON();save={...body,revision:save?save.revision+1:1,updated_at:new Date().toISOString()};data=[save]}}
   else if(u.pathname==="/rest/v1/player_profiles")data=null;
   else if(u.pathname==="/rest/v1/matches"||u.pathname==="/rest/v1/match_events")data=method==="GET"?[]:null;
   else if(u.pathname==="/auth/v1/logout")data=null;else status=404;
   await route.fulfill({status,headers,body:JSON.stringify(data)})});
  await page.locator("#accountCreatePanel summary").click();await page.locator("#accountNewName").fill("test_user");await page.locator("#accountNewPassword").fill("mock-test-password");await page.locator("#accountRepeatPassword").fill("mock-test-password");await page.locator("#accountSignup").click();await page.waitForFunction(()=>document.getElementById("accountStatus").textContent.includes("Konto opprettet"));const recovery=await page.locator("#accountRecoveryGenerated").inputValue();assert.match(recovery,/^[0-9a-f-]{39}$/);await page.locator("#accountRecoverPanel summary").click();await page.locator("#accountRecoverName").fill("test_user");await page.locator("#accountRecoverCode").fill(recovery);await page.locator("#accountRecoverPassword").fill("mock-new-password");await page.locator("#accountRecoverRepeat").fill("mock-new-password");await page.locator("#accountRecover").click();await page.waitForFunction(()=>document.getElementById("accountStatus").textContent.includes("Passordet er endret"));console.log("PASS: email-free signup and recovery UI (mock endpoint)");
  await page.locator("#accountEmail").fill("test_user");await page.locator("#accountPassword").fill("mock-test-password");await page.locator("#accountLogin").click();await page.waitForFunction(id=>JSON.parse(localStorage.getItem("rummy13.active"))===id,uid);
  await page.locator("#startBtn").waitFor({state:"visible"});await page.locator('[data-page="account"]').click();await page.waitForFunction(()=>document.getElementById("accountStatus").textContent.includes("synkronisert"));
  assert.ok(save&&save.revision===1,"first cloud save");assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("rummy16.game")).series.matchId),guestBefore.game);assert.equal(await page.evaluate(()=>localStorage.getItem("rummy16.profile")),guestBefore.profile);
  page.once("dialog",dialog=>dialog.accept());await page.locator("#accountImportGuest").click();await page.waitForFunction(id=>!!localStorage.getItem("rummy13.user."+id+".rummy16.game"),uid);await page.locator("#startBtn").waitFor({state:"visible"});await page.locator('[data-page="account"]').click();await page.waitForFunction(()=>document.getElementById("accountStatus").textContent.includes("annen lagringsversjon"));assert.equal(save.revision,1,"conflict blocks guest migration overwriting cloud");
  page.once("dialog",dialog=>dialog.accept());await page.locator("#accountPush").click();await page.waitForFunction(()=>document.getElementById("accountStatus").textContent.includes("synkronisert"));assert.equal(save.revision,2);
  page.once("dialog",dialog=>dialog.accept());await page.locator("#accountLogout").click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem("rummy13.active"))==="guest");await page.locator("#startBtn").waitFor({state:"visible"});assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("rummy16.game")).series.matchId),guestBefore.game);assert.ok(requests>0);console.log("PASS: mock signup-independent login, isolated account/guest data, cloud CAS, explicit guest migration and logout");
  assert.deepEqual(errors,[],"Browser runtime errors");
  console.log("PASS: desktop boot, stats, new game, hand coach, draw, backup and resume");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
