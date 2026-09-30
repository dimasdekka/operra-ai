import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {getCompositions,renderStill} from '@remotion/renderer';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const root=process.cwd();
const source=fs.readFileSync('src/Composition.tsx','utf8');
assert.ok(!source.includes('./scenes/'),'Recreated scenes must not enter the active video');
assert.ok(!source.includes('ACTUAL OPERRA UI'),'Removed provenance footer must not return');
assert.ok(source.includes('TransitionSeries'),'Scene cuts need smooth overlap');
assert.ok(source.includes('OffthreadVideo'),'Actual browser motion clips must be present');
assert.ok(source.includes('const W=1600,H=900'),'Window must match the actual 16:9 viewport');
assert.ok(!source.includes('spring('),'Window scale-in must not return');
assert.ok(!source.includes('const zoom='),'Capture zoom must not return');
assert.ok(!source.includes('width:486'),'Oversized landing cleanup must not cover the chat input');
assert.ok(source.includes('data-scrollbar-cleanup'),'Recorded scrollbar cleanup must remain present');
assert.ok(!source.includes('scale:interpolate(f,'),'Screen and modal growth must not return');
const motionPlan=fs.readFileSync('src/motionPlan.ts','utf8');
for(const name of [...motionPlan.matchAll(/name:'([^']+)'/g)].map(m=>m[1])){
 assert.ok(fs.existsSync(`public/motion/${name}.mp4`));
 assert.ok(fs.existsSync(`public/motion/${name}-last.jpg`));
}
assert.ok(fs.existsSync('public/motion/landing-loop.mp4'));
const shotSource=fs.readFileSync('src/realShots.ts','utf8');
const captures=[...shotSource.matchAll(/shot\('([^']+)'/g)].map(m=>m[1]);
for(const file of captures) assert.ok(fs.existsSync(`public/real-ui/${file}.jpg`),`Missing real capture: ${file}`);
assert.ok(!captures.includes('collect-detail'),'Private link output must stay excluded');
assert.equal([...shotSource.matchAll(/'\d{2}':/g)].length,32,'Every scene needs an explicit real-capture mapping');
fs.mkdirSync(path.join(root,'out'),{recursive:true});
fs.writeFileSync(path.join(root,'out/real-ui-qa.json'),JSON.stringify({activeRecreatedScenes:false,captureFiles:[...new Set(captures)].map(file=>({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(`public/real-ui/${file}.jpg`)).digest('hex')})),sceneCount:32,continuousScreenRecording:false,careRefundLookup:'blocked by provider model access'},null,2));
if(process.argv.includes('--check-only')){console.log('PASS: all 32 scene mappings use existing actual UI captures; recreated scene imports and private-link output excluded.');process.exit(0);}
const serveUrl=await bundle({entryPoint:path.join(root,'src/index.ts')});
const compositions=await getCompositions(serveUrl);
const folder=path.join(root,'out/qa-real');
fs.mkdirSync(folder,{recursive:true});
for(const composition of compositions.filter(c=>c.id.startsWith('Scene-'))){
 await renderStill({serveUrl,composition,frame:Math.floor(composition.durationInFrames*.68),output:path.join(folder,composition.id+'.png'),imageFormat:'png'});
 console.log(`Actual UI frame: ${composition.id}`);
}
