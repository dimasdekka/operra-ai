import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {existsSync,mkdirSync} from 'node:fs'
const require=createRequire(new URL('../../apps/web/package.json',import.meta.url)),{chromium}=require('@playwright/test')
const executablePath=[process.env.OPERRA_TEST_BROWSER,'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe','C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const base=process.env.OPERRA_TEST_URL||'http://127.0.0.1:3013'
const artifacts=new URL('../../.local/test-artifacts/ai/',import.meta.url);mkdirSync(artifacts,{recursive:true})
const browser=await chromium.launch({executablePath,headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--disable-features=AutofillServerCommunication,OptimizationHints,MediaRouter','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),token='local-ui-test-administrator',providers=[],employees=[],errors=[]
 let officeSocket,modelCalls=0,htmlError=false
 const look={model:'studio-man',outfit:'oxford',skin:'#edc9af',hair:'#292726',hairStyle:0,shirt:'#ffffff',pants:'#334455'}
 const avatar=e=>({id:e.id,name:e.name,role:e.role+' · AI',look:e.look,x:e.x,y:e.y,dir:'up',status:'available',statusText:'AI employee',mic:false,cam:false,screen:false,hand:false,lockedWith:[]})
 await context.route('**/*',route=>{const url=new URL(route.request().url());return ['localhost','127.0.0.1'].includes(url.hostname)||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()})
 await context.route('**/api/ai**',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname.slice('/api/ai'.length)
  const result=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)})
  if(path===''&&req.method()==='GET')return htmlError?route.fulfill({status:200,contentType:'text/html',body:'<html>Old server</html>'}):result({providers,employees,managementEnabled:true})
  if(req.headers().authorization!=='Bearer '+token)return result({error:'Administrator token required'},401)
  if(path==='/providers'&&req.method()==='POST'){const p=req.postDataJSON();p.id||='gateway';providers.splice(0,providers.length,p);return result(p)}
  if(path==='/employees/ai%3Aui-test/tasks'){assert.equal(req.postDataJSON().sector,'video');return result({output:'Kopi hari ini\nPesan sekarang'})}
  if(path.endsWith('/models')){modelCalls++;return result({models:['test-model','oc/muse-spark-1.3-contributor-free']})}
  if(path==='/employees'&&req.method()==='POST'){
   const e={...req.postDataJSON(),id:'ai:ui-test',revision:String(Date.now())};employees.splice(0,employees.length,e)
   officeSocket.send(JSON.stringify(e.enabled?{t:'joined',player:avatar(e)}:{t:'left',id:e.id}));return result(e)
  }
  if(path.startsWith('/providers/')&&req.method()==='DELETE')return result({error:'Move or remove employees assigned to this provider first.'},400)
  return result({error:'Unexpected test route'},400)
 })
 await context.addInitScript(({look})=>localStorage.setItem('oppera.profile',JSON.stringify({name:'UI Reviewer',look,setupComplete:true})),{look})
 await context.routeWebSocket('**/ws**',socket=>{officeSocket=socket;socket.onMessage(raw=>{const msg=JSON.parse(String(raw));if(msg.t==='join')socket.send(JSON.stringify({t:'welcome',id:'reviewer',players:[avatar({id:'reviewer',name:'UI Reviewer',role:'QA',look,x:38,y:35})],history:[],channels:[{name:'general',topic:''}],meetings:[],mapOps:[]}))})})
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message))
 await page.goto(base+'/app',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Karyawan AI',exact:true}).click()
 const dialog=page.locator('.ai-dialog');await dialog.waitFor()
 await page.getByPlaceholder('Token administrator AI').fill(token)
 await page.locator('.ai-tabs').getByRole('button',{name:/Koneksi model/}).click()
 await page.getByRole('button',{name:'Tambah',exact:true}).click()
 await page.getByRole('button',{name:'Simpan koneksi',exact:true}).click();await page.locator('.ai-person').filter({hasText:'9Router'}).waitFor()
 await page.locator('.ai-tabs').getByRole('button',{name:/Karyawan/}).click();await page.getByRole('button',{name:'Rekrut',exact:true}).click()
 await page.getByLabel('Nama',{exact:true}).fill('Nara');await page.getByLabel('Jabatan',{exact:true}).fill('Product researcher')
 await page.getByRole('button',{name:'Muat model',exact:true}).click()
 await page.getByLabel('Cari model').fill('muse')
 await page.getByText('1 dari 2 model tersedia').waitFor()
 await page.getByLabel('Cari model').fill('')
 await page.getByRole('combobox',{name:'Model tersedia',exact:true}).click();await page.getByRole('option',{name:'test-model',exact:true}).click()
 await page.getByRole('combobox',{name:'Karakter karyawan AI',exact:true}).click();await page.getByRole('option',{name:'Female',exact:true}).click()
 await page.getByRole('combobox',{name:'Meja karyawan AI',exact:true}).click();await page.getByRole('option',{name:'Team desk 1',exact:true}).click()
 await page.screenshot({path:new URL('employee-form.png',artifacts).pathname.replace(/^\/([A-Za-z]:)/,'$1')})
 await page.getByRole('button',{name:'Simpan karyawan',exact:true}).click();await page.locator('.ai-person').filter({hasText:'Nara'}).waitFor()
 assert.equal(employees.length,1);assert.equal(employees[0].look.model,'studio-woman');assert.equal(employees[0].model,'test-model');assert.equal(modelCalls,1)
 await page.locator('.ai-person').filter({hasText:'Nara'}).click();await page.screenshot({path:new URL('employee-saved.png',artifacts).pathname.replace(/^\/([A-Za-z]:)/,'$1')})
 await dialog.getByRole('button',{name:'Studio tugas'}).click()
 await page.getByLabel('Brief tugas').fill('Video singkat untuk kedai kopi')
 await page.getByText('Kerjakan dengan AI').click()
 await page.getByText('Buat ulang hasil').waitFor()
 assert.equal(await page.getByLabel('Hasil kerja').inputValue(),'Kopi hari ini\nPesan sekarang')
 const download=page.waitForEvent('download',{timeout:120000})
 await page.getByText('Ekspor video').click()
 const file=await download
 assert.match(file.suggestedFilename(),/\.(webm|mp4)$/)
 const saved=await file.path()
 const bytes=(await import('node:fs')).readFileSync(saved)
 console.log('Recorded video bytes',bytes.length)
 await file.saveAs(new URL(file.suggestedFilename(),artifacts).pathname.replace(/^\/([A-Za-z]:)/,'$1'))
 const dimensions=await page.evaluate(async base64=>{
   const video=document.createElement('video')
   video.muted=true
   video.src='data:video/'+(base64.startsWith('GkX')?'webm':'mp4')+';base64,'+base64
   await video.play()
   return [video.videoWidth,video.videoHeight]
 },bytes.toString('base64'))
 assert.deepEqual(dimensions,[720,1280])
 await dialog.getByRole('button',{name:'Profil',exact:true}).click()
 await page.getByLabel('Hadir di kantor dan menerima pesan').uncheck();await page.getByRole('button',{name:'Simpan karyawan',exact:true}).click();await page.getByText('Dijeda',{exact:true}).waitFor();assert.equal(employees[0].enabled,false)
 await page.locator('.ai-person').filter({hasText:'Nara'}).click();await page.getByLabel('Hadir di kantor dan menerima pesan').check();await page.getByRole('button',{name:'Simpan karyawan',exact:true}).click()
 htmlError=true;await page.getByRole('button',{name:'Muat ulang karyawan AI',exact:true}).click();await page.getByRole('alert').filter({hasText:'Backend AI belum tersedia'}).waitFor()
 htmlError=false;await page.getByRole('button',{name:'Muat ulang karyawan AI',exact:true}).click();await page.locator('.ai-person').filter({hasText:'Nara'}).click()
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:new URL('employee-mobile.png',artifacts).pathname.replace(/^\/([A-Za-z]:)/,'$1')})
 assert(await dialog.evaluate(el=>el.getBoundingClientRect().right<=innerWidth&&el.scrollWidth<=innerWidth),'Workforce manager fits mobile width')
 await page.setViewportSize({width:1440,height:1000});await dialog.getByRole('button',{name:'Chat',exact:true}).click();await page.locator('.ai-dialog').waitFor({state:'detached'})
 await page.locator('.chat-main').waitFor();assert.equal(await page.evaluate(()=>window.__oppera.store.conversation),'ai:ui-test')
 officeSocket.send(JSON.stringify({t:'chat',msg:{id:'provider-error',from:'ai:ui-test',fromName:'Nara',to:'reviewer',scope:'dm',text:'Provider returned HTTP 401. Check its API key.',system:true,ts:Date.now()}}))
 await page.getByText('Provider returned HTTP 401. Check its API key.',{exact:true}).waitFor()
 officeSocket.send(JSON.stringify({t:'updated',id:'ai:ui-test',patch:{status:'busy'}}));await page.getByRole('status').filter({hasText:'Nara sedang menyiapkan jawaban'}).waitFor()
 officeSocket.send(JSON.stringify({t:'updated',id:'ai:ui-test',patch:{status:'available'}}))
 assert.deepEqual(errors,[])
 console.log('AI manager browser checks passed: provider setup, model discovery, female avatar, desk assignment, save/pause/resume, old-server recovery, mobile layout and DM handoff. API/socket fixtures only; no live provider calls.')
}finally{await browser.close()}
