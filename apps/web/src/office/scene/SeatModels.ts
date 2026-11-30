import * as T from 'three';
import type { Furniture } from './furniture';
import { seatSupport } from './seating';

/** Shared seat heights keep every replacement aligned with the character rig. */
export function buildSeat(f: Furniture, body: T.Group, object: string, span: number) {
    const lower = object.toLowerCase(), top = seatSupport(object).surface;
    const office = /office|redchair/.test(lower), sofa = /sofa|armchair/.test(lower), bench = /bench/.test(lower);
    const fabric = /pink/.test(lower) ? '#ba8992' : /purple/.test(lower) ? '#9184a3' : /cognac|leather/.test(lower) ? '#a86e49' : /garden|bench/.test(lower) ? '#9aa997' : '#627f9c';
    const dark = '#394442', metal = '#7d8987', wood = '#b18a60';
    const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, color: string, radius = .04) => {
        const mesh = f.box(body,w,h,d,x,y,z,color,radius); mesh.name = name; return mesh;
    };
    if (/bean/.test(lower)) {
        box('ottoman-base',.70,.27,.64,0,.17,0,'#627f9c',.085);
        box('seat-cushion',.65,.08,.59,0,top-.04,0,'#627f9c',.06);
        box('ottoman-welt',.67,.014,.61,0,top-.082,0,'#7992aa',.04);
        return;
    }
    if (sofa) {
        const seats = Math.max(1,Math.round(span)), width = span === 1 ? .83 : span-.12;
        box('upholstered-base',width,.16,.68,0,top-.20,0,fabric,.06);
        for (const x of [-width/2+.13,width/2-.13]) for (const z of [-.25,.25]) {
            f.cylinder(body,.025,top-.27,x,(top-.27)/2,z,dark);
        }
        const back = box('continuous-back',width-.025,.64,.16,0,top+.17,-.335,fabric,.055);
        back.rotation.x = -.04;
        box('back-seam',width-.12,.009,.008,0,top+.37,-.245,'#a5b6c4',.003);
        for (let i=0;i<seats;i++) {
            const cell = span===1?.65:.88, x = i-(seats-1)/2;
            box('seat-cushion',cell,.13,.57,x,top-.065,.035,fabric,.055);
        }
        for (const x of [-width/2+.045,width/2-.045]) box('armrest',.09,.28,.67,x,top+.04,0,fabric,.045);
        return;
    }
    if (bench) {
        const width = span-.14;
        for (const z of [-.18,0,.18]) box('seat-cushion',width,.07,.15,0,top-.035,z,wood,.018);
        for (const x of [-width*.36,width*.36]) {
            box('bench-leg',.07,top-.07,.46,x,(top-.07)/2,0,dark,.012);
            box('back-support',.055,.62,.055,x,top+.12,-.30,dark,.01);
        }
        for (const y of [top+.15,top+.30,top+.45]) box('back-slat',width,.11,.055,0,y,-.31,wood,.018);
        return;
    }
    box('seat-cushion',office?.57:.54,office?.11:.09,.51,0,top-(office?.055:.045),0,fabric,.06);
    if (office) {
        f.cylinder(body,.055,.28,0,.20,0,metal);
        for (let i=0;i<5;i++) {
            const angle=i*Math.PI*2/5, arm=box('star-base',.31,.035,.055,0,.09,0,dark,.014);
            arm.position.set(Math.sin(angle)*.14,.09,Math.cos(angle)*.14); arm.rotation.y=-angle+Math.PI/2;
            const caster=f.cylinder(body,.037,.055,Math.sin(angle)*.29,.045,Math.cos(angle)*.29,dark);caster.rotation.z=Math.PI/2;caster.name='caster';
        }
        box('back-spine',.065,.57,.045,0,.66,-.335,metal,.015);
        const back=box('ergonomic-back',.53,.49,.075,0,.75,-.31,fabric,.055);back.rotation.x=-.09;
        box('lumbar-pad',.39,.13,.035,0,.58,-.257,'#526c7a',.025);
        for(const x of [-.31,.31]) {
            box('arm-support',.028,.21,.028,x,top+.025,.03,metal,.012);
            box('armrest',.075,.045,.29,x,top+.14,.015,dark,.022);
        }
        return;
    }
    for (const x of [-.22,.22]) for (const z of [-.20,.20]) {
        const leg=box('chair-leg',.045,top-.09,.045,x,(top-.09)/2,z,dark,.012);leg.rotation.z=x>0?-.035:.035;
    }
    if(object!=='stool') {
        for(const x of [-.21,.21]) box('back-frame',.035,.43,.04,x,top+.17,-.29,wood,.012);
        const back=box('curved-back',.56,.27,.07,0,top+.30,-.30,fabric,.055);back.rotation.x=-.09;
        box('back-trim',.50,.025,.075,0,top+.44,-.312,wood,.012);
    }
}
