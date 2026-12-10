const { chromium } = require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1366,height:768}});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:4173/",{waitUntil:"networkidle"});
  await page.locator("#startBtn").waitFor({state:"visible"});
  assert.match(await page.title(),/V10\.3/);
  await page.locator('[data-page="stats"]').click();
  await page.locator("#premiumStats").waitFor({state:"visible"});
  assert.match(await page.locator("#premiumStats").innerText(),/Rivalanalyse/);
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
  const beforeDraw=await page.locator("#hand .tile").evaluateAll(ts=>ts.map(t=>t.dataset.moveId));
  await page.locator("#endBtn").click();
  await page.waitForFunction(()=>!document.getElementById("coachBtn").disabled);
  const afterDraw=await page.locator("#hand .tile").evaluateAll(ts=>ts.map(t=>t.dataset.moveId));
  assert.equal(afterDraw.length,beforeDraw.length+1,"exactly one tile drawn");
  assert.deepEqual(afterDraw.slice(0,-1),beforeDraw,"existing hand order unchanged");
  assert.equal(await page.locator("#hand .new-draw").count(),1);
  assert.equal(await page.locator("#hand .new-draw").getAttribute("data-move-id"),afterDraw.at(-1));
  assert.match(await page.locator("#lastDraw").innerText(),/NY/);
  await page.waitForTimeout(600);
  assert.equal(await page.locator("#hand .new-draw").count(),1,"marker survives animation and opponent turns");
  console.log("PASS: one new tile, stable rack order, persistent marker");
  await page.locator("#newGameTop").click();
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
  assert.equal(await page.locator("#hand .new-draw").getAttribute("data-move-id"),afterDraw.at(-1),"draw mark restored from save");
  assert.deepEqual(errors,[],"Browser runtime errors");
  console.log("PASS: desktop boot, stats, new game, hand coach, draw, backup and resume");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
