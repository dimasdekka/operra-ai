import assert from 'node:assert/strict'
import {testBrowser,join,baseURL} from './office-3d-test-browser.mjs'
const plotName='QA plot '+Date.now(),loungeName=plotName+' lounge'
const browser=await testBrowser(),page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[]
page.on('pageerror',e=>errors.push(e.message))
try{
 console.log('land: joining');await join(page,'Land QA '+Date.now());console.log('land: joined')
 await page.getByRole('button',{name:'Office overview',exact:true}).click();await page.waitForTimeout(700)
 await page.getByRole('button',{name:'Atur kantor',exact:true}).click();await page.getByRole('tab',{name:'Ruang',exact:true}).click()
 await page.getByRole('combobox',{name:'Bentuk area baru',exact:true}).click();await page.getByRole('option',{name:'Lahan terbuka',exact:true}).click();await page.getByRole('combobox',{name:'Fungsi area baru',exact:true}).click();await page.getByRole('option',{name:'Taman',exact:true}).click();await page.getByPlaceholder('Contoh: Ruang kreatif').fill(plotName)
 const rect=await page.locator('[data-office3d]').boundingBox()
 const corners=await page.evaluate(async()=>{const source=await(await fetch('/src/office/scene/OfficeScene.ts')).text(),url=source.match(/from ["']([^"']*\/scene\/coordinates\.ts[^"']*)/)[1];const {projectOffice}=await import(url);return [projectOffice(14,45),projectOffice(19,49)]})
 await page.mouse.move(rect.x+corners[0].x,rect.y+corners[0].y);await page.mouse.down();await page.mouse.move(rect.x+corners[1].x,rect.y+corners[1].y,{steps:12});await page.mouse.up()
 await page.waitForFunction(async name=>{const {areas}=await import('/src/office/world/map.ts');return areas.some(a=>a.name===name)},plotName)
 const row=page.locator('.bp-rooms li').filter({hasText:plotName});await row.getByRole('button',{name:'Atur area',exact:true}).click()
 await page.getByLabel('Nama area',{exact:true}).fill(loungeName);await page.getByRole('combobox',{name:'Fungsi area',exact:true}).click();await page.getByRole('option',{name:'Lounge',exact:true}).click();await page.getByLabel('Batas w').fill('5')
 await page.getByRole('button',{name:'Simpan area',exact:true}).click()
 const area=await page.evaluate(async name=>{const {areas}=await import('/src/office/world/map.ts');return areas.find(a=>a.name===name)},loungeName);assert.equal(area.kind,'lounge');assert.equal(area.walled,false);assert.equal(area.w,5)
 await page.screenshot({path:'.local/test-artifacts/screenshots/dynamic-land.png'})
 console.log('land: saved',area);const second=await browser.newPage();await join(second,'Land peer '+Date.now());await second.waitForFunction(async name=>{const {areas}=await import('/src/office/world/map.ts');return areas.some(a=>a.name===name&&a.kind==='lounge'&&a.walled===false&&a.w===5)},loungeName)
 await second.close();console.log('Dynamic land browser checks passed:',area);assert.deepEqual(errors,[])
}catch(e){console.error(e);await page.screenshot({path:'.local/test-artifacts/screenshots/dynamic-land-failure.png'});throw e}finally{try{await page.evaluate(async()=>{const {store}=await import('/src/office/store.ts');const {undoEdit}=await import('/src/office/session.ts');for(let i=0;i<200&&store.undoDepth;i++){const before=store.undoDepth;undoEdit();if(store.undoDepth>=before)break}})}catch{}await browser.close()}
