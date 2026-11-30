import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const root = new URL('../../', import.meta.url), require = createRequire(new URL('apps/web/package.json', root)), ts = require('typescript');
const data = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
function compile(path, jsx = false) {
    return ts.transpileModule(readFileSync(new URL(path, root), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: jsx ? ts.JsxEmit.ReactJSX : undefined } }).outputText;
}
// Re-render the real chat component as store snapshots change. React must see
// the same row and icon types so it can retain their existing mounted SVGs.
globalThis.chatFixture = { conversation: '#general', unread: {}, chat: [], players: new Map(), channels: [{name:'general'}], drafts: {}, draftImages: {}, nearby: new Set(), meId: null };
let chat = compile('apps/web/src/office/ui/chat/ChatView.tsx', true);
chat = chat.replace(/import \{([^}]+)\} from (["'])([^"']+)\2;/g, (_, names, q, path) => {
    const exports = names.split(',').map(n => n.trim().split(/\s+as\s+/)[0]).filter(Boolean).map(name => {
        const value = name === 'useOffice' ? '()=>globalThis.chatFixture' : name === 'useState' ? 'v=>[v,()=>{}]' : ['jsx','jsxs'].includes(name) ? '(type,props,key)=>({type,props,key})' : name === 'Fragment' ? '"Fragment"' : name === 'messagesFor' ? '()=>[]' : JSON.stringify(name);
        return `export const ${name}=${value};`;
    }).join('\n');
    return `import {${names}} from "${data(exports)}";`;
});
const { ChatView } = await import(data(chat));
function rows(node, out = new Map()) {
    if (Array.isArray(node)) { node.forEach(n => rows(n,out)); return out; }
    if (!node || typeof node !== 'object') return out;
    if (node.props?.conv) out.set(node.props.conv, node);
    rows(node.props?.children, out); return out;
}
const first = rows(ChatView()); assert(first.has('#general')); assert(first.has('nearby'));
for (let i=0; i<30; i++) {
    chatFixture.unread = { '#general': i }; chatFixture.nearby = new Set(Array(i%4).fill('guest'));
    const next = rows(ChatView());
    for (const [id, row] of first) {
        assert.equal(next.get(id).type, row.type, `${id}: store updates must not remount rows`);
        assert.equal(next.get(id).props.icon.type, row.props.icon.type);
    }
}
// Exercise actual Three meshes/textures without a GPU or a screen permission prompt.
const displayCache=new Map();
function loadDisplay(path){
    if(displayCache.has(path))return displayCache.get(path);
    let source=compile(path);
    source=source.replace(/from (["'])([^"']+)\1/g,(_,quote,spec)=>{
        if(spec==='three')return `from '${pathToFileURL(require.resolve('three').replace('three.cjs','three.module.js')).href}'`;
        if(spec.startsWith('three/'))return `from '${pathToFileURL(require.resolve(spec)).href}'`;
        if(spec==='./coordinates')return `from '${data('export const worldPoint=(x,y)=>({x,z:y})')}'`;
        return `from '${loadDisplay('apps/web/src/office/scene/'+spec.slice(2)+'.ts')}'`;
    });
    const url=data(source);displayCache.set(path,url);return url;
}
const videos = [];
globalThis.document = { createElement(tag) {
    assert.equal(tag,'video');
    const video={playCalls:0,pauseCalls:0,addEventListener(){},removeEventListener(){},play(){this.playCalls++;return Promise.resolve()},pause(){this.pauseCalls++}};
    videos.push(video);return video;
}};
const { WorkLaptop } = await import(loadDisplay('apps/web/src/office/scene/WorkLaptop.ts')), laptop = new WorkLaptop();
laptop.place({deskTiles:[[2,3],[3,3],[4,3]],chairTile:[3,4]});
assert.equal(laptop.root.position.x,3); assert.equal(laptop.root.position.z,3); assert.equal(laptop.root.rotation.y,0);
const stream={getTracks(){throw Error('Rendering a laptop must never stop owned media tracks')}};
laptop.setStream(stream);assert.equal(videos.length,1);assert.equal(videos[0].srcObject,stream);assert(videos[0].muted);assert.equal(videos[0].playCalls,1);
laptop.setStream(stream);assert.equal(videos.length,1,'Frames reuse the video and texture');
const display=laptop.root.children.find(m=>m.material?.map),texture=display.material.map;
assert(texture.isVideoTexture);let released=0;texture.addEventListener('dispose',()=>released++);
laptop.setStream(null);assert.equal(released,1);assert.equal(videos[0].srcObject,null);assert.equal(display.material.map,null);
laptop.setStream({});laptop.dispose();assert.equal(videos[1].srcObject,null);assert.equal(videos[1].pauseCalls,1);
const {ScreenDevice,ScreenFeeds}=await import(loadDisplay('apps/web/src/office/scene/ScreenDevice.ts'));
const feeds=new ScreenFeeds(),monitor=new ScreenDevice('monitor',feeds),projector=new ScreenDevice('projector',feeds),meetingLaptop=new ScreenDevice('laptop',feeds);
const shared={};monitor.setStream(shared);projector.setStream(shared);meetingLaptop.setStream(shared);
assert.equal(videos.length,3,'Three devices sharing a capture use only one extra decoder');
const textureOf=device=>device.root.children.find(m=>m.material?.map).material.map;
assert.equal(textureOf(monitor),textureOf(projector));assert.equal(textureOf(projector),textureOf(meetingLaptop));
videos[2].videoWidth=900;videos[2].videoHeight=1600;
const livePlane=monitor.root.children.find(m=>m.material?.map);livePlane.onBeforeRender();assert(livePlane.scale.x<1);assert.equal(livePlane.scale.y,1,'Portrait captures retain their aspect ratio');
monitor.dispose();assert.equal(videos[2].pauseCalls,0);projector.dispose();assert.equal(videos[2].pauseCalls,0);
meetingLaptop.dispose();assert.equal(videos[2].pauseCalls,1,'Capture video is released only after its last display closes');
console.log('Live display checks passed: stable chat rows/icons across 30 updates; laptop placement, live VideoTexture reuse, sharing stop and resource cleanup.');
