// Original OPERRA geometry. All dimensions are metres; +Z is the front.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FOOTPRINT, SEATS, type Obj } from '../world/map';
import { facing } from './coordinates';
import { buildSeat } from './SeatModels';
import { tableDimensions } from './tableDimensions';
export const palette = { cream: '#f7f1e5', oak: '#b88859', sage: '#859982', dark: '#344541', blue: '#678caa', green: '#6d985e', stone: '#a2aaa0' };
export class Furniture {
    materials = new Map<string, T.MeshStandardMaterial>();
    geometries = new Map<string, T.BufferGeometry>();
    material(color: string) {
        let m = this.materials.get(color);
        if (!m) {
            m = new T.MeshStandardMaterial({ color, roughness: .76 });
            this.materials.set(color, m);
        }
        return m;
    }
    geometry(key: string, make: () => T.BufferGeometry) {
        let g = this.geometries.get(key);
        if (!g) {
            g = make();
            this.geometries.set(key, g);
        }
        return g;
    }
    box(g: T.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, color: string, round = .035) {
        const key = `b:${w}:${h}:${d}:${round}`;
        const mesh = new T.Mesh(this.geometry(key, () => round ? new RoundedBoxGeometry(w, h, d, 1, Math.min(round, w / 4, h / 4, d / 4)) : new T.BoxGeometry(w, h, d)), this.material(color));
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        g.add(mesh);
        return mesh;
    }
    ball(g: T.Object3D, r: number, x: number, y: number, z: number, color: string, sx = 1, sy = 1, sz = 1) { const m = new T.Mesh(this.geometry(`s:${r}`, () => new T.IcosahedronGeometry(r, 1)), this.material(color)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; }
    cylinder(g: T.Object3D, r: number, h: number, x: number, y: number, z: number, color: string, rt = r) { const m = new T.Mesh(this.geometry(`c:${r}:${rt}:${h}`, () => new T.CylinderGeometry(rt, r, h, 16)), this.material(color)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
    plant(g: T.Object3D, x = 0, z = 0, scale = 1, flowers = false) {
        const p = new T.Group();
        p.position.set(x, 0, z);
        p.scale.setScalar(scale);
        g.add(p);
        this.cylinder(p, .23, .38, 0, .19, 0, '#dfc5a6', .29);
        this.cylinder(p, .23, .025, 0, .39, 0, '#605346');
        for (let i = 0; i < 7; i++) {
            const a = i * 2.4;
            this.box(p, .025, .55, .025, Math.cos(a) * .12, .62, Math.sin(a) * .12, palette.green);
            const leaf = this.ball(p, .24, Math.cos(a) * .19, .75 + (i % 3) * .1, Math.sin(a) * .19, flowers ? (i % 2 ? '#e9c891' : '#d4a2a2') : (i % 2 ? '#6c9259' : '#8da76d'), flowers ? .7 : 1.3, flowers ? .7 : .22, .65);
            leaf.rotation.set(.3 * Math.sin(a), a, .35 * Math.cos(a));
        }
    }
    monitor(g: T.Object3D, x = 0, y = .92, z = -.08) { this.box(g, .08, .25, .08, x, y - .08, z, palette.dark); this.box(g, .45, .025, .24, x, y - .2, z, palette.dark); this.box(g, .73, .46, .065, x, y + .14, z, palette.dark); this.box(g, .65, .37, .012, x, y + .14, z + .04, '#a2c8c3'); this.box(g, .37, .018, .14, x, y - .17, z + .27, '#d9ddd4'); }
    create(o: Obj, dims: [
        number,
        number
    ] = FOOTPRINT[o] ?? [1, 1], options: {
        wallDepth?: number;
        liveDevices?: boolean;
    } = {}) {
        const g = new T.Group();
        g.name = o;
        const [w, d] = dims, lower = o.toLowerCase(), seat = SEATS[o];
        const box = (a: number, b: number, c: number, x: number, y: number, z: number, col: string) => this.box(g, a, b, c, x, y, z, col);
        const legs = (width: number, depth: number, height = .73) => {
            for (const x of [-width / 2 + .12, width / 2 - .12])
                for (const z of [-depth / 2 + .12, depth / 2 - .12])
                    box(.07, height, .07, x, height / 2, z, palette.oak);
        };
        if (o === 'leatherArmchair') {
            buildSeat(this, g, o, 1);
        }
        else if (o === 'standingDesk' || o === 'dualMonitorDesk' || o === 'glassMeetingTable' || o === 'gardenPicnicTable' || o === 'parkBench' || o === 'kitchenIsland' || o === 'shoeRack' || o === 'waterStation') {
            const base: Obj = o === 'standingDesk' || o === 'dualMonitorDesk' ? 'workDesk' : o === 'glassMeetingTable' || o === 'gardenPicnicTable' ? 'conferenceTable' : o === 'parkBench' ? 'gardenBenchSouth' : o === 'kitchenIsland' ? 'counter' : o === 'shoeRack' ? 'bookshelf' : 'waterCooler';
            const model = this.create(base, dims, options);
            g.add(model);
            if (o === 'standingDesk')
                model.scale.y = 1.32;
            if (o === 'dualMonitorDesk' && !options.liveDevices) {
                this.monitor(g, -.52, 1.01, -.12);
                this.monitor(g, .52, 1.01, -.12);
            }
            if (o === 'glassMeetingTable') {
                box(w - .12, .07, d - .12, 0, .86, 0, '#9cbfba');
                this.cylinder(g, .13, .12, 0, .95, 0, '#d5c7a5');
            }
            if (o === 'gardenPicnicTable')
                for (const z of [-.72, .72])
                    box(w - .3, .12, .28, 0, .46, z, palette.oak);
            if (o === 'kitchenIsland') {
                box(w - .05, .12, d - .05, 0, .95, 0, palette.cream);
                box(.65, .025, .5, -.6, 1.03, 0, palette.dark);
                this.cylinder(g, .17, .2, .7, 1.08, 0, '#9eac8c');
            }
            if (o === 'shoeRack')
                model.scale.y = .42;
        }
        else if (['acousticPanel', 'lowPartition', 'planterDivider', 'woodFence', 'hedgeDivider'].includes(o)) {
            const height = o === 'acousticPanel' ? 1.7 : 1.05;
            box(w - .08, height, .22, 0, height / 2, 0, o === 'acousticPanel' ? '#92a39a' : o === 'hedgeDivider' ? palette.green : palette.oak);
            for (const x of [-w * .4, w * .4])
                box(.12, .06, .65, x, .03, 0, palette.dark);
            if (o === 'planterDivider' || o === 'hedgeDivider')
                for (let i = 0; i < w * 3; i++)
                    this.ball(g, .2, -w / 2 + .2 + i * .3, 1.14, 0, i % 2 ? '#809b6e' : '#64845e', 1, .8, .75);
            if (o === 'woodFence')
                for (let i = 0; i < w * 6; i++)
                    box(.04, .9, .04, -w / 2 + .1 + i * .16, .58, .14, '#ddbd92');
            if (o === 'acousticPanel')
                for (let i = 0; i < 9; i++)
                    box(.02, height - .2, .01, -w * .4 + i * w * .1, height / 2, .12, '#72867d');
        }
        else if (o === 'pergola') {
            for (const x of [-1.25, 1.25])
                for (const z of [-1.25, 1.25])
                    box(.14, 2.6, .14, x, 1.3, z, palette.oak);
            for (let i = 0; i < 7; i++)
                box(2.95, .12, .12, 0, 2.65, -1.3 + i * .43, palette.oak);
        }
        else if (o === 'fountain' || o === 'firepit') {
            const radius = o === 'fountain' ? 1.25 : .75;
            this.cylinder(g, radius, .2, 0, .1, 0, palette.stone);
            this.cylinder(g, radius - .14, .03, 0, .22, 0, o === 'fountain' ? '#7db4b7' : '#645343');
            if (o === 'fountain') {
                this.cylinder(g, .15, 1.1, 0, .7, 0, palette.stone);
                this.cylinder(g, .55, .12, 0, 1.05, 0, '#b8c5b2');
                this.cylinder(g, .4, .03, 0, 1.13, 0, '#8bc0bc');
                this.ball(g, .16, 0, 1.36, 0, '#d9e5d4');
            }
            else
                for (let i = 0; i < 6; i++)
                    this.ball(g, .16, Math.cos(i) * .27, .33, Math.sin(i) * .27, i % 2 ? '#db9967' : '#e4bb76', .7, 1.5, .7);
        }
        else if (o === 'bikeRack') {
            for (let i = 0; i < 4; i++) {
                const x = -.72 + i * .48;
                box(.04, .65, .04, x, .325, -.25, palette.dark);
                box(.04, .65, .04, x, .325, .25, palette.dark);
                box(.04, .04, .54, x, .65, 0, palette.dark);
            }
        }
        else if (o === 'lockerBank' || o === 'serverRack') {
            const cols = o === 'lockerBank' ? 3 : 1;
            for (let i = 0; i < cols; i++) {
                const width = (w - .12) / cols, x = (i - (cols - 1) / 2) * width;
                box(width - .04, 1.8, .7, x, .9, 0, o === 'lockerBank' ? palette.sage : palette.dark);
                for (let j = 0; j < 8; j++)
                    box(width - .15, .025, .025, x, .3 + j * .17, .37, o === 'lockerBank' ? '#bdc9b3' : '#8aa9a0');
                box(.045, .13, .04, x + width * .28, .95, .39, palette.oak);
            }
        }
        else if (o === 'rollingCart') {
            for (const h of [.25, .65, .95])
                box(.68, .05, .65, 0, h, 0, palette.oak);
            for (const x of [-.3, .3])
                for (const z of [-.28, .28]) {
                    box(.035, .9, .035, x, .5, z, palette.dark);
                    this.ball(g, .07, x, .08, z, palette.dark);
                }
        }
        else if (o === 'taskLamp') {
            this.cylinder(g, .17, .05, 0, .025, 0, palette.dark);
            box(.035, .7, .035, 0, .37, 0, palette.dark);
            box(.3, .1, .3, .1, .73, 0, '#e8d7a8');
        }
        else if (o === 'sculpture') {
            box(.65, .5, .65, 0, .25, 0, palette.stone);
            const art = this.ball(g, .37, 0, 1, 0, '#c9a57e', .65, 1.4, .7);
            art.rotation.z = .4;
        }
        else if (o === 'wallSign') {
            box(w - .08, .65, .1, 0, 1.35, 0, palette.oak);
            box(w - .2, .5, .025, 0, 1.35, .065, '#80977b');
            for (let i = 0; i < 3; i++)
                box(.7 - i * .15, .04, .015, 0, 1.5 - i * .14, .09, palette.cream);
            for (const x of [-w * .35, w * .35])
                box(.045, 1.1, .045, x, .55, 0, palette.dark);
        }
        else if (o === 'wallWindow' || o === 'window') {
            const revealDepth = options.wallDepth ?? .16;
            box(w - .05, .1, revealDepth, 0, .66, 0, palette.cream);
            box(w - .05, .1, revealDepth, 0, 2.15, 0, palette.cream);
            for (let i = 0; i <= w; i++)
                box(.065, 1.39, revealDepth, -w / 2 + i, 1.405, 0, palette.dark);
            box(w - .1, .045, revealDepth, 0, 1.42, 0, palette.dark);
            const glass = box(w - .12, 1.4, .035, 0, 1.42, 0, '#b4d7d0');
            glass.material = new T.MeshStandardMaterial({ color: '#b4d7d0', transparent: true, opacity: .36, roughness: .15, metalness: .08 });
            glass.castShadow = false;
        }
        else if (o === 'koiPond') {
            this.cylinder(g, 1.65, .12, 0, .01, 0, '#5dabad');
            for (let i = 0; i < 23; i++) {
                const a = i / 23 * Math.PI * 2;
                this.ball(g, .27, Math.cos(a) * 1.67, .1, Math.sin(a) * 1.67, i % 2 ? '#a9b3a3' : '#899888', 1, .65, 1);
            }
            for (let i = 0; i < 6; i++) {
                const a = i * 2.3;
                this.cylinder(g, .2, .015, Math.cos(a) * 1.1, .085, Math.sin(a) * 1.1, '#81a86a');
                const fish = this.ball(g, .11, Math.cos(a) * .85, .08, Math.sin(a) * .7, i % 2 ? '#f0bb79' : '#f4efe1', 1.9, .3, .7);
                fish.rotation.y = a;
            }
        }
        else if (o === 'tree' || o === 'pine') {
            this.cylinder(g, .16, 1.9, 0, .95, 0, palette.oak);
            if (o === 'pine')
                for (let i = 0; i < 3; i++) {
                    const m = new T.Mesh(this.geometry(`pine${i}`, () => new T.ConeGeometry(1 - i * .22, 1.5, 9)), this.material('#587b62'));
                    m.position.y = 1.5 + i * .65;
                    m.castShadow = true;
                    g.add(m);
                }
            else
                for (let i = 0; i < 5; i++)
                    this.ball(g, .75, Math.sin(i * 2.3) * .5, 2.1 + (i % 2) * .45, Math.cos(i * 2.3) * .5, i % 2 ? '#95ad77' : '#799767');
        }
        else if (o === 'gardenFlowers' || o === 'gardenLavender') {
            box(.85, .2, .65, 0, .1, 0, '#b5aa8b');
            for (let i = 0; i < 9; i++) {
                const x = (i % 3 - 1) * .23, z = (Math.floor(i / 3) - 1) * .18;
                this.box(g, .025, .36, .025, x, .32, z, palette.green);
                this.ball(g, .1, x, .52 + (i % 2) * .06, z, o === 'gardenLavender' ? '#a99dbe' : '#f8edcc', 1, o === 'gardenLavender' ? 1.8 : .55, 1);
            }
        }
        else if (o === 'gardenFern' || o === 'gardenShrub' || o === 'bush' || o === 'hedge') {
            for (let i = 0; i < 7; i++) {
                const a = i * 2.4;
                const leaf = this.ball(g, .27, Math.cos(a) * .2, .22 + i % 2 * .06, Math.sin(a) * .2, i % 2 ? '#809d6a' : '#60835e', 1, .35, .6);
                leaf.rotation.y = a;
            }
        }
        else if (/plant|fern|bamboo|monstera|flowers|flower|lavender|shrub|bush|hedge|gardenpot/.test(lower) && o !== 'cabinetPlant' && o !== 'sideTablePlant') {
            if (w > 1) {
                box(w - .12, .32, .55, 0, .16, 0, '#bdb09a');
                for (let i = 0; i < w; i++)
                    this.plant(g, i - (w - 1) / 2, 0, .65, true);
            }
            else
                this.plant(g, 0, 0, /big|bamboo|monstera/.test(lower) ? 1.4 : 1, /flower|lavender|pot/.test(lower));
        }
        else if (seat) {
            const sw = Math.max(w,d);
            const body = new T.Group();
            g.add(body);
            body.rotation.y = facing[seat.dir === 'any' ? 'down' : seat.dir];
            buildSeat(this, body, o, sw);
        }
        else if (o === 'huddleTable' || o === 'meetingRound' || o === 'roundSmall') {
            const dims=tableDimensions(o,w,d);
            const top=o==='huddleTable'?this.box(g,dims.width,.09,dims.depth,0,.795,0,'#e0dfd5',.18):this.cylinder(g,dims.width/2,.085,0,.795,0,'#e0dfd5');top.name='meeting-tabletop';
            this.cylinder(g,.10,.73,0,.365,0,'#6c7d7c');
            this.cylinder(g,.34,.055,0,.028,0,'#475857');
        }
        else if (o === 'conferenceTable' || o === 'loungeTableLarge' || o === 'loungeTableWide') {
            const meeting=o==='conferenceTable',height=meeting?.79:.59;
            const {width,depth}=tableDimensions(o,w,d);
            this.box(g,width,.085,depth,0,height,0,meeting?'#e4e3d8':'#d3b28a',.19);
            this.box(g,width-.10,.035,depth-.10,0,height-.06,0,'#a58665',.12);
            for(const x of [-width*.27,width*.27]){
                this.box(g,.20,height-.12,.62,x,(height-.12)/2,0,'#6c7d7c',.055);
                this.box(g,.63,.055,.82,x,.028,0,'#475857',.045);
            }
        }
        else if (/desk|table|reception|counter|pingpong|parasol/.test(lower) && !['deskPhone'].includes(o)) {
            const lounge = o === 'loungeTable';
            const small = /coffee|side/.test(lower), round = /round|cafe|gardenTable|meeting/.test(o), height = lounge ? .72 : small ? .48 : .79;
            if (round)
                this.cylinder(g, Math.min(w, d) * .45, .09, 0, height, 0, palette.cream);
            else
                box(w - (lounge ? .04 : .16), .1, d - (lounge ? .04 : .16), 0, height, 0, /oak|counter|reception/.test(lower) ? palette.oak : palette.cream);
            legs(w - .2, d - .2, height);
            if (/desk|reception/.test(lower)) {
                box(.47, height - .1, d - .25, -w / 2 + .36, (height - .1) / 2, 0, '#d2d7cf');
                for (let i = 0; i < 3; i++)
                    box(.15, .025, .02, -w / 2 + .36, .18 + i * .18, d / 2 - .11, palette.dark);
            }
            if (/furnished|monitor|workdesk/.test(lower) && !options.liveDevices)
                this.monitor(g, 0, height + .22);
            if (o === 'parasol') {
                this.cylinder(g, .035, 2.2, 0, 1.1, 0, palette.oak);
                const m = new T.Mesh(new T.ConeGeometry(1, .45, 12), this.material('#dfc18b'));
                m.position.y = 2.3;
                g.add(m);
            }
            if (o === 'sideTablePlant') {
                const p = new T.Group();
                p.position.y = height;
                g.add(p);
                this.plant(p, 0, 0, .55);
            }
        }
        else if (/shelf|bookshelf|magazine/.test(lower)) {
            const depth=Math.min(.42,d*.7),width=w-.12,hasPlant=/study|trailing/.test(lower);
            for (const x of [-w / 2 + .07, w / 2 - .07])
                box(.065, 1.6, depth, x, .8, 0, palette.oak).name='shelf-side';
            for (let row = 0; row < 4; row++) {
                const level=.1+row*.45,count=Math.max(3,Math.floor((width-.2)/.15));
                box(width, .055, depth, 0, level, 0, palette.oak).name='shelf-board';
                box(width,.045,.025,0,level+.19,-depth/2+.015,palette.oak);
                for (let i = 0; i < count; i++) {
                    const x=(i-(count-1)/2)*.15;
                    if(hasPlant&&row===3&&Math.abs(x)<.25)continue;
                    const color = ['#79938f', '#d5b986', '#be8f7e', '#8a8ca4'][i % 4];
                    const height=.25+(i%3)*.03;
                    box(.105,height,.23,x,level+.0275+height/2,0,color).name='shelf-book';
                }
            }
            if (hasPlant) {
                const p = new T.Group();
                p.position.y = 1.4775;
                g.add(p);
                this.plant(p, 0, 0, .55);
            }
        }
        else if (o === 'pantryUnit' || o === 'coffee' || o === 'fridge' || o === 'waterCooler' || /vending|arcade/.test(lower)) {
            const tall = /fridge|vending|arcade|watercooler/.test(lower);
            box(w - .08, tall ? 1.65 : .82, d - .15, 0, tall ? .825 : .41, 0, palette.sage);
            box(w, .08, d, 0, tall ? 1.7 : .87, 0, palette.oak);
            if (tall) {
                box(w - .23, 1.03, .045, 0, 1, .45, /arcade/.test(lower) ? '#354754' : '#a5c9c5');
                for (let i = 0; i < 3; i++)
                    box(w - .3, .035, .03, 0, .6 + i * .3, .48, '#eff0dd');
            }
            else {
                box(.5, .5, .45, -w * .25, 1.14, -.1, palette.dark);
                box(.3, .15, .13, -w * .25, .99, .16, '#d5c5a7');
                for (let i = 0; i < 2; i++)
                    this.cylinder(g, .09, .17, w * .2 + i * .22, .99, .13, '#dcd4c1');
            }
        }
        else if (o === 'gardenBirdbath') {
            this.cylinder(g, .3, .08, 0, .04, 0, palette.stone);
            this.cylinder(g, .1, .6, 0, .35, 0, palette.stone);
            this.cylinder(g, .38, .1, 0, .7, 0, palette.stone);
            this.cylinder(g, .31, .015, 0, .76, 0, '#86b7b4');
        }
        else if (o === 'coatRack') {
            this.cylinder(g, .025, 1.8, 0, .9, 0, palette.oak);
            for (let i = 0; i < 4; i++) {
                const a = i * Math.PI / 2;
                const arm = box(.06, .06, .36, Math.cos(a) * .13, 1.5, Math.sin(a) * .13, palette.oak);
                arm.rotation.y = -a;
                box(.04, .04, .5, 0, .05, 0, palette.dark).rotation.y = a;
            }
            box(.32, .55, .15, .16, 1.14, 0, palette.blue);
        }
        else if (o === 'recycleStation' || o === 'trash') {
            const count = o === 'trash' ? 1 : 3;
            for (let i = 0; i < count; i++) {
                const x = (i - (count - 1) / 2) * .56;
                box(.5, .75, .64, x, .375, 0, ['#96a590', '#83a2a3', '#c1ac79'][i]);
                box(.52, .08, .66, x, .77, 0, palette.dark);
                box(.25, .025, .3, x, .817, 0, '#263d37');
            }
        }
        else if (o === 'notebooks') {
            box(.65, .07, .75, 0, .76, 0, palette.oak);
            legs(.65, .75);
            for (let i = 0; i < 3; i++)
                box(.45, .065, .58, .03 * i, .83 + i * .07, 0, ['#9ca988', '#c1a28b', '#76939f'][i]);
        }
        else if (o === 'deskPhone') {
            box(.65, .07, .7, 0, .76, 0, palette.oak);
            legs(.65, .7);
            box(.45, .08, .4, 0, .84, 0, palette.dark);
            box(.44, .08, .13, 0, .93, -.1, '#64766d');
            box(.18, .02, .1, 0, .9, .04, '#b3d1c0');
        }
        else if (o === 'clock') {
            const face = this.cylinder(g, .34, .065, 0, 1.6, .02, palette.cream);
            face.rotation.x = Math.PI / 2;
            box(.015, .23, .015, 0, 1.68, .065, palette.dark);
            box(.17, .015, .015, .07, 1.6, .065, palette.dark);
        }
        else if (o === 'airConditioner') {
            box(w - .1, .4, .26, 0, 1.98, .02, palette.cream);
            box(w - .23, .06, .02, 0, 1.86, .16, palette.dark);
            for (let i = 0; i < 4; i++)
                box(w - .24, .012, .02, 0, 1.83 + i * .025, .17, '#b2bbac');
        }
        else if (o === 'monitor' || o === 'laptop') {
            box(.83,.055,.73,0,.79,0,palette.cream);
            legs(.76,.66,.76);
            if(o==='monitor')this.monitor(g,0,1.04,-.10);
            else {
                box(.43,.018,.29,0,.835,.04,'#586767');
                for(let row=0;row<4;row++)box(.32,.003,.018,0,.847,-.045+row*.028,'#a6b4b2');
                box(.12,.003,.06,0,.847,.12,'#a6b4b2');
                const lid=box(.43,.255,.018,0,.965,-.11,'#586767');lid.rotation.x=-.13;
                const panel=box(.39,.22,.003,0,.965,-.098,'#8eb2bb');panel.rotation.x=-.13;
            }
        }
        else if (/whiteboard|chart|tv|painting|poster|Poster|firstAid/.test(o)) {
            const wall = /painting|Poster|poster|firstAid|clock|airConditioner/.test(o), screen = /tv|monitor|laptop/.test(o), height = wall ? 1.55 : 1.15;
            box(w - .13, .85, .09, 0, height, 0, screen ? palette.dark : palette.oak);
            box(w - .25, .69, .012, 0, height, .055, screen ? '#496a74' : palette.cream);
            if (!wall) {
                for (const x of [-w * .32, w * .32])
                    box(.05, .8, .05, x, .4, 0, palette.dark);
            }
            if (!screen)
                for (let i = 0; i < 4; i++)
                    box(.12, .15 + i * .1, .014, -w * .28 + i * .22, height - .25 + (i * .05), .07, ['#84a8a1', '#ccac78', '#b59aac', '#79938f'][i]);
        }
        else if (o === 'gardenLamp') {
            this.cylinder(g, .16, .68, 0, .34, 0, palette.dark);
            this.cylinder(g, .17, .08, 0, .65, 0, '#f3e5bb');
            this.cylinder(g, .18, .04, 0, .71, 0, palette.dark);
        }
        else if (/lamp|Lamp/.test(o)) {
            this.cylinder(g, .22, .06, 0, .03, 0, palette.dark);
            this.cylinder(g, .025, 1.75, 0, .9, 0, palette.dark);
            this.cylinder(g, .3, .3, 0, 1.8, 0, '#e9ddbd', .2);
        }
        else if (o === 'rock' || o === 'lily')
            this.ball(g, .4, 0, .18, 0, o === 'lily' ? '#8ba575' : palette.stone, 1, .5, 1);
        else if (o === 'fishTank') {
            box(w - .1, .55, d - .1, 0, .28, 0, palette.sage);
            box(w - .12, .8, d - .12, 0, .95, 0, '#99c4bf');
            for (let i = 0; i < 4; i++)
                this.ball(g, .1, -.6 + i * .4, 1, 0, '#e6b57b', 1.5, .6, .6);
        }
        else {
            box(w - .16, .85, d - .16, 0, .425, 0, palette.sage);
            for (let i = 0; i < 3; i++) {
                box(w - .22, .02, .02, 0, .2 + i * .23, d / 2 - .07, palette.dark);
                box(.15, .025, .035, 0, .3 + i * .23, d / 2 - .05, palette.oak);
            }
            if (/Plant/.test(o)) {
                const p = new T.Group();
                p.position.y = .85;
                g.add(p);
                this.plant(p, 0, 0, .7);
            }
        }
        return g;
    }
    dispose() {
        for (const m of this.materials.values())
            m.dispose();
        for (const g of this.geometries.values())
            g.dispose();
        this.materials.clear();
        this.geometries.clear();
    }
}
