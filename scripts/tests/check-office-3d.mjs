import assert from 'node:assert/strict'
import {testBrowser,baseURL,join} from './office-3d-test-browser.mjs'
const browser=await testBrowser(),page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[]
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const name='3D QA '+Date.now()
try{
  await page.goto(baseURL+'/');await page.locator('.character-stage canvas').waitFor();await page.waitForTimeout(900);await page.screenshot({path:'.local/test-artifacts/screenshots/3d-home.png'})
  await page.getByRole('link',{name:'Make yourself at home'}).click()
  await page.getByPlaceholder('What should people call you?').fill(name)
  await page.getByRole('button',{name:'Female character'}).click();await page.getByRole('button',{name:'Select Charcoal suit',exact:true}).click()
  await page.waitForTimeout(1100);await page.screenshot({path:'.local/test-artifacts/screenshots/3d-setup.png'})
  await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('button',{name:'Join the office',exact:true}).click()
  await page.waitForFunction(async()=>{const {store}=await import('/src/office/store.ts');return store.connected&&store.me.look.model==='studio-woman'})
  await page.waitForFunction(()=>Number(document.querySelector('[data-office3d]')?.dataset.modelsLoaded)>=1)
  const read=()=>page.evaluate(async()=>{const {store}=await import('/src/office/store.ts');return {x:store.me.x,y:store.me.y,model:store.me.look.model}})
  const before=await read();await page.locator('[data-office3d]').focus()
  let after=before
  for(const key of ['KeyD','KeyW','KeyA','KeyS']){await page.keyboard.down(key);await page.waitForTimeout(500);await page.keyboard.up(key);await page.waitForTimeout(180);after=await read();if(before.x!==after.x||before.y!==after.y)break}
  assert(Math.hypot(before.x-after.x,before.y-after.y)>=1,'Camera-relative WASD moves the network avatar')
  const alignment=()=>page.evaluate(async()=>{const {store}=await import('/src/office/store.ts');const source=await(await fetch('/src/office/scene/OfficeScene.ts')).text();const url=source.match(/from ["']([^"']*\/scene\/coordinates\.ts[^"']*)/)[1];const {projectOffice}=await import(url);const point=projectOffice(store.me.rx,store.me.ry,document.querySelector('[data-office3d]').dataset.localPose==='sit'?1.55:1.95),node=document.getElementById('head-overlay-'+store.me.id),matrix=new DOMMatrixReadOnly(node.style.transform);return Math.hypot(matrix.m41-point.x,matrix.m42-point.y)})
  assert(await alignment()<1,'Name/video anchor agrees with the head projection')
  await page.getByRole('button',{name:'Rotate camera',exact:true}).click();await page.waitForTimeout(350);assert(await alignment()<1,'Head anchor follows camera rotation')
  await page.getByRole('button',{name:'Office overview',exact:true}).click();await page.waitForTimeout(700);await page.screenshot({path:'.local/test-artifacts/screenshots/3d-overview.png'})
  await page.getByRole('button',{name:'Center on me',exact:true}).click();await page.waitForTimeout(350)
  // Walk a real path to a desk; no coordinate teleport or synthetic player state.
  const deskId=await page.evaluate(async()=>{const {store}=await import('/src/office/store.ts');const {OFFICE_DESKS}=await import('/src/office/world/deskClaims.ts');const {findPath}=await import('/src/office/world/map.ts');const {walkTo}=await import('/src/office/session.ts');const candidates=OFFICE_DESKS.filter(d=>d.active!==false).map(d=>({d,path:findPath(store.me.x,store.me.y,...d.chairTile)})).filter(c=>c.path).sort((a,b)=>a.path.length-b.path.length);const d=candidates[0].d;walkTo(...d.chairTile);return d.id})
  await page.waitForFunction(async id=>{const {store}=await import('/src/office/store.ts');const {OFFICE_DESKS}=await import('/src/office/world/deskClaims.ts');const d=OFFICE_DESKS.find(d=>d.id===id);return store.me.x===d.chairTile[0]&&store.me.y===d.chairTile[1]},deskId,{timeout:30000})
  await page.waitForFunction(()=>document.querySelector('[data-office3d]')?.dataset.localPose==='sit')
  const badge=page.locator(`[data-office-desk="${deskId}"]`)
  await badge.getByRole('button',{name:'Claim this desk',exact:true}).click()
  assert.equal(await page.evaluate(async id=>{const {getDeskClaim}=await import('/src/office/world/deskClaims.ts');return getDeskClaim(id)?.userName},deskId),name)
  await badge.getByRole('button').click();await page.getByRole('button',{name:'Release Desk',exact:true}).click()
  assert.equal(await page.evaluate(async id=>{const {getDeskClaim}=await import('/src/office/world/deskClaims.ts');return getDeskClaim(id)},deskId),null)
  await page.screenshot({path:'.local/test-artifacts/screenshots/3d-office.png'})
  await page.getByRole('button',{name:'Calendar',exact:true}).click();await page.getByRole('button',{name:'Today',exact:true}).waitFor();assert.equal(await page.locator('[data-office3d]').isVisible(),false,'Calendar covers the map');await page.screenshot({path:'.local/test-artifacts/screenshots/3d-calendar.png'});await page.getByRole('button',{name:'Map & people',exact:true}).click()
  const second=await browser.newPage();await join(second,'Second QA '+Date.now());await second.waitForFunction(async name=>{const {store}=await import('/src/office/store.ts');return [...store.players.values()].some(p=>p.name===name&&p.look.model==='studio-woman')},name);await second.getByRole('button',{name:'Office overview',exact:true}).click();await second.getByRole('button',{name:'Zoom in',exact:true}).click();await second.getByRole('button',{name:'Zoom in',exact:true}).click();await second.waitForTimeout(600)
  const remoteAlignment=await second.evaluate(async name=>{const {store}=await import('/src/office/store.ts');const remote=[...store.players.values()].find(p=>p.name===name);const source=await(await fetch('/src/office/scene/OfficeScene.ts')).text();const url=source.match(/from ["']([^"']*\/scene\/coordinates\.ts[^"']*)/)[1];const {projectOffice}=await import(url);const point=projectOffice(remote.rx,remote.ry,1.55);const matrix=new DOMMatrixReadOnly(document.getElementById('head-overlay-'+remote.id).style.transform);return Math.hypot(matrix.m41-point.x,matrix.m42-point.y)},name)
  assert(remoteAlignment<1,'A remote seated player has the same seated head anchor as the local player');await second.close()
  const stats=await page.locator('[data-office3d]').evaluate(e=>({...e.dataset}));assert.equal(errors.length,0,JSON.stringify(errors));console.log('3D browser checks passed:',{before,after,headProjectionError:await alignment(),stats})
}finally{await browser.close()}
