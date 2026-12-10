const {chromium,webkit,devices}=require("playwright");
const assert=require("node:assert/strict");
const url="http://127.0.0.1:4173/";
async function test(engine,label){
 const browser=await engine.launch({headless:true});
 try{
  const context=await browser.newContext({...devices["iPhone 13 Pro Max"],viewport:{width:926,height:428},screen:{width:926,height:428},isMobile:true,hasTouch:true,serviceWorkers:"allow"});
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(10000);page.on("pageerror",e=>{errors.push(e.message);console.error("PAGE ERROR",e.stack||e.message)});page.on("console",msg=>{if(msg.type()==="error")console.error("BROWSER",msg.text())});
  await page.goto(url,{waitUntil:"networkidle"});
  await page.locator("#startBtn").waitFor({state:"visible"});
  assert.ok(await page.locator("body").evaluate(e=>e.classList.contains("touch-layout")));
  await page.locator("#modeSetting").selectOption("puzzle");await page.locator("#puzzleSetting").selectOption("0");await page.locator("#startBtn").tap();
  await page.locator("#hand .tile").first().waitFor({state:"visible"});
  assert.equal(await page.locator("#hand .tile").count(),3);
  let layout=await page.evaluate(()=>{const b=document.querySelector("#board").getBoundingClientRect(),h=document.querySelector("#hand").getBoundingClientRect(),e=document.querySelector("#endBtn").getBoundingClientRect();return {board:b.height,hand:h.bottom,end:e.bottom,viewport:innerHeight,doc:document.documentElement.scrollWidth,width:innerWidth}});
  assert.ok(layout.board>=150,"landscape board "+JSON.stringify(layout));
  assert.ok(layout.hand<=layout.viewport+1&&layout.end<=layout.viewport+1,"landscape controls visible "+JSON.stringify(layout));
  assert.ok(layout.doc<=layout.width+1,"no horizontal document overflow");assert.ok(await page.locator(".actions").evaluate(e=>e.scrollWidth<=e.clientWidth+1),"no scrolling primary actions");assert.ok(!(await page.locator(".board-tools").isVisible()));console.log(label+" layout",JSON.stringify(layout));
  await page.locator("#mobileTools").tap();await page.locator("#mobileQuick").waitFor({state:"visible"});await page.locator('[data-mobile-action="mobileInfo"]').tap();await page.locator("#mobileInfoPanel").waitFor({state:"visible"});await page.locator("#mobileInfoClose").tap();
  await page.locator("#mobileTools").tap();assert.ok(await page.locator('[data-mobile-action="autoPlace"]').isVisible());await page.locator("#mobileQuickClose").tap();
  for(const tile of await page.locator("#hand .tile").all())await tile.tap();
  assert.equal(await page.locator("#hand .tile.selected").count(),3);
  if(label==="Chromium"){
    const cdp=await context.newCDPSession(page),tile=await page.locator("#hand .tile").first().boundingBox(),board=await page.locator("#board").boundingBox();
    const x=tile.x+tile.width/2,y=tile.y+tile.height/2,dx=board.x+board.width/2,dy=board.y+board.height/2;
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y,id:1}]});
    for(let i=1;i<=10;i++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+(dx-x)*i/10,y:y+(dy-y)*i/10,id:1}]});
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await cdp.detach();
    await page.waitForFunction(()=>document.querySelectorAll("#board .meld.pending").length===1);
  }else {await page.locator("#layBtn").tap();await page.waitForFunction(()=>document.querySelectorAll("#hand .tile").length===0)}
  assert.equal(await page.locator("#hand .tile").count(),0);
  await page.waitForTimeout(400);
  await page.locator("#endBtn").tap();
  try{await page.locator("#overlay.show").waitFor({state:"visible",timeout:5000})}catch(e){console.error("END DEBUG",await page.evaluate(()=>({status:document.querySelector("#status").textContent,button:document.querySelector("#endBtn").outerHTML,overlay:document.querySelector("#overlay").className,board:document.querySelector("#board").innerText,save:JSON.parse(localStorage.getItem("rummy16.game")||"null")?.finished,hit:(()=>{const r=document.querySelector("#endBtn").getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,300)})()})));throw e}
  assert.match(await page.locator("#resultTitle").innerText(),/Oppgave løst/);
  await page.locator("#analysisBtn").tap();await page.locator("#resultAnalysis").waitFor({state:"visible"});assert.match(await page.locator("#resultAnalysis").innerText(),/Dette gjorde du bra/);assert.match(await page.locator("#resultAnalysis").innerText(),/Tur 1 · 3 brikker/);assert.match(await page.locator("#resultAnalysis").innerText(),/Fokus til neste kamp/);await page.locator(".review-replay").first().tap();await page.locator("#replayOverlay.show").waitFor({state:"visible"});await page.locator("#replaySeek").waitFor({state:"visible"});await page.locator("#replayClose").tap();
  await page.locator("#resultMenu").tap();
  await page.setViewportSize({width:428,height:926});
  await page.locator("#modeSetting").selectOption("puzzle");await page.locator("#puzzleSetting").selectOption("1");await page.locator("#startBtn").tap();
  await page.locator("#board .tile").first().waitFor({state:"visible"});
  assert.ok(await page.locator("#board").isVisible());assert.ok(!(await page.locator(".board-tools").isVisible()));
  await page.locator("#board .tile").filter({hasText:/^5$/}).tap();
  await page.locator("#mobileTools").tap();assert.ok(await page.locator('[data-mobile-action="mobileSplit"]').isEnabled());await page.locator('[data-mobile-action="mobileSplit"]').tap();
  assert.equal(await page.locator("#board .meld").count(),2);
  await page.locator("#newGameTop").tap();await page.locator('[data-page="settings"]').tap();
  assert.ok(await page.locator("#installHelp").isVisible());
  for(const name of ["icon-192.png","icon-512.png"]){
    const response=await page.request.get(url+name);assert.ok(response.ok(),name+" exists");const body=await response.body();assert.equal(body.readUInt32BE(16),Number(name.match(/\d+/)[0]));
    const decoded=await page.evaluate(async name=>{const img=new Image();img.src=name;await img.decode();return img.naturalWidth},name);assert.equal(decoded,Number(name.match(/\d+/)[0]));
  }
  if(label==="Chromium"){
    await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await context.setOffline(true);await page.reload();await page.locator("#resumeBtn").waitFor({state:"visible"});await page.locator("#resumeBtn").tap();assert.equal(await page.locator("#board .meld").count(),2);await context.setOffline(false);
  }
  assert.deepEqual(errors,[],"browser errors");
  console.log("PASS: "+label+" mobile landscape, tap, "+(label==="Chromium"?"real touch drag, offline reload, ":"")+"portrait, split, icons and installation instructions");
 }finally{await browser.close()}
}
(async()=>{await test(chromium,"Chromium");await test(webkit,"WebKit")})().catch(e=>{console.error(e);process.exitCode=1});
