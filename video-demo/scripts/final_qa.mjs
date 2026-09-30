import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

const video=path.resolve(process.argv[2]??'out/operra-ai-jury-demo-clean-edges.mp4');
const version=path.basename(video,'.mp4').replace('operra-ai-jury-demo-','');
assert.ok(fs.existsSync(video),'The refreshed MP4 has not been rendered');
const metadata=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',video],{encoding:'utf8'}));
const picture=metadata.streams.find(s=>s.codec_type==='video');
const sound=metadata.streams.find(s=>s.codec_type==='audio');
assert.equal(picture?.codec_name,'h264');
assert.equal(picture?.width,1920);
assert.equal(picture?.height,1080);
assert.equal(picture?.r_frame_rate,'30/1');
assert.ok(Math.abs(Number(picture?.duration)-480)<0.04,'Video must last exactly eight minutes');
assert.equal(sound?.codec_name,'aac');
assert.ok(Math.abs(Number(sound?.duration)-480)<0.15,'Audio duration must match video');
execFileSync('ffmpeg',['-hide_banner','-v','error','-i',video,'-f','null','-'],{stdio:'pipe'});
const folder=path.resolve('out/qa-final');
fs.mkdirSync(folder,{recursive:true});
const timeline=JSON.parse(fs.readFileSync('src/timeline.json','utf8'));
const frames=[];
for(const id of ['01','02','03','04','16','23','27','30','32']){
 const scene=timeline.find(s=>s.id===id);
 const second=(scene.from+Math.floor(scene.duration*.68))/30;
 const output=path.join(folder,`${version}-${id}.jpg`);
 execFileSync('ffmpeg',['-hide_banner','-v','error','-y','-ss',String(second),'-i',video,'-frames:v','1','-q:v','2',output],{stdio:'pipe'});
 frames.push({scene:id,second,file:path.relative(process.cwd(),output)});
}
const report={file:path.relative(process.cwd(),video),sha256:crypto.createHash('sha256').update(fs.readFileSync(video)).digest('hex'),bytes:fs.statSync(video).size,width:picture.width,height:picture.height,fps:30,videoSeconds:Number(picture.duration),audioSeconds:Number(sound.duration),containerSeconds:Number(metadata.format.duration),fullDecodePassed:true,proofFrames:frames};
fs.writeFileSync(`out/${version}-final-qa.json`,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
