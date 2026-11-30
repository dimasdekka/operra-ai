import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const root=new URL("../../", import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript'),cache=new Map()
function moduleUrl(url){if(cache.has(url.href))return cache.get(url.href);let {outputText}=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});outputText=outputText.replace(/from (["'])(\.\.?\/[^"'\n]+)\1/g,(_,quote,s)=>`from "${moduleUrl(new URL(s+'.ts',url))}"`);const out='data:text/javascript;base64,'+Buffer.from(outputText).toString('base64');cache.set(url.href,out);return out}
const {appearance}=await import(moduleUrl(new URL('apps/web/src/office/avatar/appearance.ts',root))),{OUTFITS,chooseOutfit}=await import(moduleUrl(new URL('apps/web/src/office/avatar/outfits.ts',root)))
const old={model:'studio-woman',skin:'#8e5e41',hair:'#49372a',hairStyle:0,shirt:'#ff0000',pants:'#ffffff',shoes:'#ffffff'}
const migrated=appearance(old);assert.equal(migrated.outfit,'executive');assert.equal(migrated.model,old.model);assert.equal(migrated.skin,old.skin);assert.equal(migrated.hair,old.hair);assert.equal(migrated.shoes,'#232735');assert.equal(migrated.shirt,'#f3f5f8')
for(const model of ['studio-man','studio-woman'])for(const outfit of OUTFITS){const look=appearance(chooseOutfit({...migrated,model},outfit.id));assert.equal(look.outfit,outfit.id);assert.equal(look.model,model);assert.equal(look.jacket,outfit.jacket?1:0);assert.equal(look.jacketColor,outfit.coat);assert.equal(look.shirt,outfit.shirt);assert.equal(look.pants,outfit.pants)}
const custom=appearance({...migrated,outfit:'charcoal',jacketColor:'#123456'});assert.equal(custom.jacketColor,'#123456');assert.equal(appearance({...custom,outfit:'invalid'}).outfit,'executive');assert.equal(appearance({...custom,shirt:'bad-color'}).shirt,'#fbfaf7')
console.log('Wardrobe checks passed: formal migration, eight model/outfit combinations, custom colors and invalid saved values.')
