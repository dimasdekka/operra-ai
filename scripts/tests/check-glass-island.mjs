import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const root=new URL('../../',import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript');
async function pure(path){const {outputText}=ts.transpileModule(readFileSync(new URL(path,root),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});return import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'))}
const {lensField}=await pure('apps/web/src/office/ui/glass/optics.ts');
const field=lensField(240,80,26),at=(x,y)=>[...field.pixels.slice((y*field.width+x)*4,(y*field.width+x)*4+4)];
assert.deepEqual(at(120,40),[128,128,128,255],'Flat centre keeps the backdrop undistorted');
const left=at(1,40),right=at(238,40);assert(left[0]>128&&right[0]<128,'Opposite bezel edges bend in opposite directions');assert(Math.abs(left[0]+right[0]-256)<=1);
assert.equal(left[1],128);assert.equal(right[1],128);
const top=at(120,1),bottom=at(120,78);assert(top[1]>128&&bottom[1]<128);
for(const [w,h,r]of [[40,40,20],[300,900,24],[640,60,30],[368,258,30]]){
 const f=lensField(w,h,r);assert(f.width<=384&&f.height<=384);assert.equal(f.pixels.length,f.width*f.height*4);assert([...f.pixels].every(Number.isFinite));
 for(let i=3;i<f.pixels.length;i+=4)assert.equal(f.pixels[i],255);
}
const {islandStatus}=await pure('apps/web/src/office/ui/islandStatus.ts');
const base={connected:true,sharing:false,recording:false,room:null,nearby:0};
assert.equal(islandStatus(base).kind,'ready');assert.equal(islandStatus({...base,nearby:2}).kind,'conversation');
assert.equal(islandStatus({...base,room:{name:'Study Huddle',private:true}}).detail,'Only people in Study Huddle can hear you.');
assert.equal(islandStatus({...base,sharing:true}).kind,'sharing');assert.equal(islandStatus({...base,sharing:true,recording:true}).kind,'recording');
assert.equal(islandStatus({...base,connected:false,sharing:true,recording:true}).kind,'connecting');
assert(readFileSync(new URL('apps/web/src/office/ui/vendor/react-live-island/LICENSE',root),'utf8').includes('MIT License'));
console.log('Glass/island checks passed: neutral lens centres, symmetric curved-edge displacement, bounded resized maps, opacity and real office-state priorities; upstream MIT license retained.');
