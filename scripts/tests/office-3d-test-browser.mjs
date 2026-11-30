import {createRequire} from 'node:module'
import {existsSync,mkdirSync} from 'node:fs'
const require=createRequire(new URL('../../apps/web/package.json',import.meta.url))
const {chromium}=require('@playwright/test')
export const baseURL=process.env.OPERRA_TEST_URL||'http://localhost:3003'
export async function testBrowser(){
  mkdirSync(new URL('../../.local/test-artifacts/screenshots/',import.meta.url),{recursive:true})
  const executablePath=[process.env.OPERRA_TEST_BROWSER,'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe','C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
  return chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
}
export async function join(page,name){
  await page.goto(baseURL+'/app')
  await page.getByPlaceholder('What should people call you?').fill(name)
  await page.getByRole('button',{name:'Next',exact:true}).click()
  await page.getByRole('button',{name:'Join the office',exact:true}).click()
  await page.waitForFunction(async()=>{const {store}=await import('/src/office/store.ts');return store.connected&&store.me})
  await page.waitForFunction(()=>Number(document.querySelector('[data-office3d]')?.dataset.modelsLoaded)>=1)
}
