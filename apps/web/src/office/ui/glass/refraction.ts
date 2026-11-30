import { lensField } from './optics';

const NS='http://www.w3.org/2000/svg';
const surfaces='.sidebar,.toolbar,.map-controls,.build-panel,.popover,.sa-pop,.sa-group,.dropdown-panel,.modal,.join-card,.desk-context-actions,.meeting-device-controls,.live-island';
let serial=0;
/** Refract the shell's pseudo-element so text and fixed-position dialogs stay sharp. */
export function installRefraction(){
    const svg=document.createElementNS(NS,'svg');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    svg.style.cssText='position:fixed;width:0;height:0;pointer-events:none;overflow:hidden';
    const defs=document.createElementNS(NS,'defs');svg.appendChild(defs);document.body.appendChild(svg);
    const chromium=/Chrome|Chromium|Edg\//.test(navigator.userAgent),records=new Map<HTMLElement,{filter:SVGFilterElement;image:SVGFEImageElement;timer:ReturnType<typeof setTimeout>|null;key:string}>(),cache=new Map<string,string>();
    document.documentElement.dataset.glassRefraction=chromium?'on':'fallback';
    const update=(el:HTMLElement)=>{
        const rec=records.get(el);if(!rec||!el.isConnected||!chromium)return;
        const rect=el.getBoundingClientRect(),w=Math.round(el.offsetWidth||rect.width),h=Math.round(el.offsetHeight||rect.height);
        if(w<2||h<2)return;
        const style=getComputedStyle(el),r=Math.min(parseFloat(style.borderTopLeftRadius)||22,w/2,h/2),key=`${w}:${h}:${Math.round(r)}`;
        if(key===rec.key)return;rec.key=key;
        rec.filter.setAttribute('width',String(w));rec.filter.setAttribute('height',String(h));
        rec.image.setAttribute('width',String(w));rec.image.setAttribute('height',String(h));
        let url=cache.get(key);
        if(!url){
            const field=lensField(w,h,r),canvas=document.createElement('canvas');canvas.width=field.width;canvas.height=field.height;
            const ctx=canvas.getContext('2d');if(!ctx)return;const data=ctx.createImageData(field.width,field.height);data.data.set(field.pixels);ctx.putImageData(data,0,0);url=canvas.toDataURL('image/png');
            if(cache.size>=24)cache.delete(cache.keys().next().value!);cache.set(key,url);
        }
        rec.image.setAttribute('href',url);
    };
    const resize=new ResizeObserver(entries=>{for(const entry of entries){const el=entry.target as HTMLElement,rec=records.get(el);if(!rec)continue;if(rec.timer)clearTimeout(rec.timer);rec.timer=setTimeout(()=>update(el),120)}});
    const scan=()=>{
        for(const [el,rec]of records)if(!el.isConnected){resize.unobserve(el);if(rec.timer)clearTimeout(rec.timer);rec.filter.remove();records.delete(el)}
        for(const el of document.querySelectorAll<HTMLElement>(surfaces)){
            if(records.has(el))continue;
            const filter=document.createElementNS(NS,'filter'),id=`operra-lens-${++serial}`;filter.id=id;filter.setAttribute('filterUnits','userSpaceOnUse');filter.setAttribute('color-interpolation-filters','sRGB');filter.setAttribute('x','0');filter.setAttribute('y','0');
            const image=document.createElementNS(NS,'feImage');image.setAttribute('result','lens');image.setAttribute('preserveAspectRatio','none');image.setAttribute('x','0');image.setAttribute('y','0');
            const bend=document.createElementNS(NS,'feDisplacementMap');bend.setAttribute('in','SourceGraphic');bend.setAttribute('in2','lens');bend.setAttribute('xChannelSelector','R');bend.setAttribute('yChannelSelector','G');bend.setAttribute('scale',el.matches('.sidebar,.join-card')?'5':'9');
            filter.append(image,bend);defs.appendChild(filter);records.set(el,{filter,image,timer:null,key:''});
            el.dataset.glassSurface='';el.style.setProperty('--glass-lens',`url("#${id}")`);
            if(getComputedStyle(el).position==='static')el.dataset.glassPosition='relative';
            resize.observe(el);update(el);
        }
    };
    let queued:number|null=null;
    const observer=new MutationObserver(()=>{if(queued===null)queued=requestAnimationFrame(()=>{queued=null;scan()})});
    observer.observe(document.body,{childList:true,subtree:true});scan();
    return ()=>{
        observer.disconnect();resize.disconnect();if(queued!==null)cancelAnimationFrame(queued);
        for(const [el,rec]of records){if(rec.timer)clearTimeout(rec.timer);delete el.dataset.glassSurface;delete el.dataset.glassPosition;el.style.removeProperty('--glass-lens')}
        svg.remove();records.clear();cache.clear();delete document.documentElement.dataset.glassRefraction;
    };
}
