// "Try Kiosk" demo: the visitor presses the buttons and the 3D scene acts it out.
// demo-app.js decides what happens next. Every pose here is a pure function of scene
// time, which plays forward to the current step and then waits.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PHONE, KIOSK, drawKiosk, sheet, loadArt, clamp, smooth } from './screens.js';
import { STEPS, VIEWS, END, createApp, drawApp } from './demo-app.js';
import { buildKiosk, createRenderer, studio, canvasTexture, autoQuality } from './kiosk3d.js';

const $ = s => document.querySelector(s);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t;

// Scene marks in seconds: print starts, collect starts, leaving starts
const PRINT = 7.6, COLLECT = 13.2, LEAVE = 18.2;

/* ---------- person ---------- */
function buildPerson(phoneCanvas) {
    const g = new THREE.Group();
    const mat = (color, roughness = .75) => new THREE.MeshStandardMaterial({ color, roughness });
    const skin = mat(0xb97a56, .6), hoodie = mat(0x2f6bff), hoodieDark = mat(0x2457d6), denim = mat(0x232a40), hair = mat(0x1b1412, .85),
        shoe = mat(0xf4f4f1, .5), sole = mat(0xff4d5e), bag = mat(0xffc93d, .65), dark = mat(0x14161e, .4);
    const add = (parent, geo, m, x = 0, y = 0, z = 0) => {
        const o = new THREE.Mesh(geo, m);
        o.position.set(x, y, z);
        o.castShadow = true; o.receiveShadow = true;
        parent.add(o);
        return o;
    };
    const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r);

    const hips = add(g, new THREE.CapsuleGeometry(.118, .1, 8, 24), denim);
    hips.rotation.z = Math.PI / 2;

    const torso = new THREE.Group();       // pivots at the hips
    g.add(torso);
    const body = add(torso, new THREE.LatheGeometry([[0, -.03], [.13, -.03], [.158, 0], [.16, .06], [.153, .2], [.172, .36], [.176, .44], [.15, .51], [.09, .555], [.055, .57], [0, .57]].map(p => new THREE.Vector2(...p)), 40), hoodie);
    body.scale.z = .74;
    add(torso, new THREE.TorusGeometry(.158, .017, 10, 40), hoodieDark, 0, -.012, 0).rotation.x = Math.PI / 2;
    torso.children[1].scale.y = .74;
    const hood = add(torso, new THREE.TorusGeometry(.083, .036, 12, 32), hoodieDark, 0, .545, -.022);
    hood.rotation.x = Math.PI / 2 - .35;
    add(torso, rbox(.19, .1, .03, .014), hoodieDark, 0, .1, .108);
    add(torso, rbox(.27, .37, .13, .05), bag, 0, .3, -.175);
    add(torso, rbox(.2, .15, .05, .022), mat(0xf0b521, .65), 0, .21, -.245);
    [-1, 1].forEach(s => {
        const strap = add(torso, new THREE.TorusGeometry(.17, .014, 8, 28, Math.PI * 1.05), mat(0xe2a614, .65), s * .115, .34, -.03);
        strap.rotation.set(0, -Math.PI / 2, 0);
        strap.rotation.order = 'YXZ';
        strap.scale.set(1, .8, 1);
        strap.rotation.z = -Math.PI / 2 + .1;
    });

    const head = new THREE.Group();
    head.position.set(0, .6, .005);
    torso.add(head);
    add(head, new THREE.CylinderGeometry(.047, .052, .1, 24), skin, 0, .0, 0);
    const skull = add(head, new THREE.SphereGeometry(.105, 40, 32), skin, 0, .132, .012);
    skull.scale.set(.88, 1.12, .98);
    const cap = add(head, new THREE.SphereGeometry(.114, 40, 24, 0, Math.PI * 2, 0, Math.PI * .54), hair, 0, .148, -.004);
    cap.scale.set(.92, 1.08, 1.02); cap.rotation.x = -.42;
    const fringe = add(head, new THREE.SphereGeometry(.07, 24, 16), hair, .012, .218, .036);
    fringe.scale.set(1.2, .52, .95);
    [-1, 1].forEach(s => {
        add(head, new THREE.SphereGeometry(.021, 16, 12), skin, s * .093, .128, .005).scale.set(.5, 1, .8);
        add(head, new THREE.SphereGeometry(.0095, 12, 10), dark, s * .034, .143, .108).scale.set(1, 1.25, .5);
        add(head, rbox(.028, .006, .006, .0025), hair, s * .035, .17, .106);
    });
    add(head, new THREE.SphereGeometry(.013, 12, 10), skin, 0, .12, .115);
    const smile = add(head, new THREE.TorusGeometry(.02, .0032, 6, 16, Math.PI), mat(0x7a3f30), 0, .098, .103);
    smile.rotation.z = Math.PI;

    // Limbs are capsules stretched between joints found by two-bone IK
    const limb = (len, r1, r2, m) => {
        const geo = new THREE.CapsuleGeometry(1, 1, 8, 20);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const y = pos.getY(i), up = y > 0, r = up ? r1 : r2, cap = y - (up ? .5 : -.5);
            pos.setXYZ(i, pos.getX(i) * r, (up ? len / 2 : -len / 2) + cap * r, pos.getZ(i) * r);
        }
        geo.computeVertexNormals();
        return add(g, geo, m);
    };
    const UP = V(0, 1, 0), dir = V(), perp = V();
    const span = (m, a, b) => {
        m.position.addVectors(a, b).multiplyScalar(.5);
        m.quaternion.setFromUnitVectors(UP, dir.subVectors(a, b).normalize());
    };
    const solve = (a, target, l1, l2, pole, mid, tip) => {
        dir.subVectors(target, a);
        const d = clamp(dir.length(), .08, l1 + l2 - .002);
        dir.normalize();
        perp.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
        const x = (d * d + l1 * l1 - l2 * l2) / (2 * d);
        mid.copy(a).addScaledVector(dir, x).addScaledVector(perp, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
        tip.copy(a).addScaledVector(dir, d);
    };
    const ARM = [.285, .265], LEG = [.415, .41];
    const arm = s => ({
        s, up: limb(ARM[0], .054, .045, hoodie), low: limb(ARM[1], .046, .036, hoodie),
        hand: add(g, new THREE.SphereGeometry(.041, 20, 16), skin), root: V(), mid: V(), tip: V(), target: V(), pole: V(s * .55, -.7, -.6)
    });
    const leg = s => {
        const foot = new THREE.Group();
        g.add(foot);
        add(foot, rbox(.092, .07, .235, .032), shoe, 0, -.026, .052);
        add(foot, rbox(.096, .022, .24, .01), sole, 0, -.062, .052);
        return { s, up: limb(LEG[0], .082, .062, denim), low: limb(LEG[1], .062, .047, denim), foot, root: V(), mid: V(), tip: V(), target: V(), pole: V(0, 0, 1) };
    };
    const left = arm(1), right = arm(-1), legs = [leg(1), leg(-1)];

    const phone = new THREE.Group();
    g.add(phone);
    add(phone, rbox(.078, .16, .01, .0045), dark);
    const small = document.createElement('canvas');
    small.width = 144; small.height = 304;
    const phoneTex = new THREE.CanvasTexture(small);
    phoneTex.generateMipmaps = false;
    phoneTex.minFilter = THREE.LinearFilter;
    phoneTex.colorSpace = THREE.SRGBColorSpace;
    add(phone, new THREE.PlaneGeometry(.071, .15), new THREE.MeshBasicMaterial({ map: phoneTex, toneMapped: false }), 0, 0, .0056).castShadow = false;

    return {
        g, left, right, phone, head,
        syncPhone() { small.getContext('2d').drawImage(phoneCanvas, 0, 0, 144, 304); phoneTex.needsUpdate = true; },
        // lean: forward pitch, dist: metres walked, w: how much of the walk cycle applies
        pose({ lean, dist, w, nod, look, breathe }) {
            const cyc = dist / 1.28;
            const bob = w * Math.cos(cyc * Math.PI * 4) * .013;
            const hipY = .872 + bob - lean * .07;
            hips.position.set(0, hipY + .01, -lean * .1);
            torso.position.set(0, hipY + .06, -lean * .1);
            torso.rotation.set(lean + w * .045, w * Math.sin(cyc * Math.PI * 2) * .07, 0);
            torso.scale.setScalar(1 + breathe * .004);
            head.rotation.set(nod, look, 0);
            torso.updateMatrix();
            [left, right].forEach(a => {
                a.root.set(a.s * .165, .47, 0).applyMatrix4(torso.matrix);
                solve(a.root, a.target, ARM[0], ARM[1], a.pole, a.mid, a.tip);
                span(a.up, a.root, a.mid); span(a.low, a.mid, a.tip);
                a.hand.position.copy(a.tip).addScaledVector(dir.subVectors(a.tip, a.mid).normalize(), .024);
            });
            legs.forEach((l, i) => {
                const ph = ((cyc + i * .5) % 1 + 1) % 1, A = .36;
                let z, y = 0, tilt = 0;
                if (ph < .58) { z = mix(A, -A, ph / .58); tilt = ph < .1 ? -.3 * (1 - ph / .1) : smooth(ph, .42, .58) * .5; }
                else { const q = (ph - .58) / .42; z = mix(-A, A, smooth(q)); y = Math.sin(q * Math.PI) * .1; tilt = mix(.5, -.3, q); }
                const heel = tilt > 0 ? tilt * .1 : 0;
                l.root.set(l.s * .088, hipY, -lean * .1);
                l.target.set(l.s * .092, .074 + (y + heel) * w, z * w + (1 - w) * (i ? .04 : -.03));
                solve(l.root, l.target, LEG[0], LEG[1], l.pole, l.mid, l.tip);
                span(l.up, l.root, l.mid); span(l.low, l.mid, l.tip);
                l.foot.position.copy(l.tip);
                l.foot.rotation.x = tilt * w;
            });
        },
        rightArm: () => right
    };
}

/* ---------- scene ---------- */
function buildWorld(canvas, phoneCanvas) {
    const renderer = createRenderer(canvas);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1022);
    scene.fog = new THREE.Fog(0x0b1022, 8, 18);
    const { key } = studio(scene, renderer, .5);
    key.position.set(3.4, 4.6, 3.6);
    key.target.position.set(0, .6, .8);
    scene.add(key.target);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x1a2240, roughness: .55, metalness: .1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(40, 5.4, .1), new THREE.MeshStandardMaterial({ color: 0x1d274b, roughness: .9 }));
    wall.position.set(0, 2.7, -.75);
    wall.receiveShadow = true;
    scene.add(floor, wall);
    [[0xff4d5e, 2.62], [0x2fe08a, 2.52], [0x2f6bff, 2.42], [0xffc93d, 2.32]].forEach(([k, y], i) => {
        const strip = new THREE.Mesh(new RoundedBoxGeometry(40, .035, .02, 3, .009), new THREE.MeshBasicMaterial({ color: k, toneMapped: false }));
        strip.position.set(i % 2 ? .3 : 0, y, -.69);
        scene.add(strip);
    });
    const pad = new THREE.Mesh(new THREE.RingGeometry(.92, .935, 96), new THREE.MeshBasicMaterial({ color: 0x5e8dff, transparent: true, opacity: .8 }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, .003, .15);
    scene.add(pad);
    const lamp = new THREE.PointLight(0x6f9bff, 5, 5);
    lamp.position.set(-1.4, 2.1, .2);
    scene.add(lamp);

    const kiosk = buildKiosk({ screenScale: .5 });
    scene.add(kiosk);
    const person = buildPerson(phoneCanvas);
    scene.add(person.g);

    const paper = new THREE.Group();
    const top = new THREE.Mesh(new THREE.PlaneGeometry(.205, .29), new THREE.MeshStandardMaterial({ map: canvasTexture(410, 580, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 410, 580); sheet(c, 0, 0, 410, 580); }), roughness: .8 }));
    top.position.z = .0024;
    const stack = new THREE.Mesh(new THREE.BoxGeometry(.21, .297, .004), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 }));
    stack.castShadow = true;
    const under = top.clone();
    under.position.z = -.0024;
    under.rotation.y = Math.PI;
    paper.add(stack, top, under);
    scene.add(paper);

    // Scan beam: a four-sided cone from the phone to the QR code
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(15), 3));
    beamGeo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0x4de8a0, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.frustumCulled = false;
    scene.add(beam);

    return { renderer, scene, camera: new THREE.PerspectiveCamera(30, 1, .1, 40), kiosk, person, paper, beam };
}

// Camera moves: time, azimuth, elevation, distance, target y, target z
const SHOTS = [
    [0, 1.2, .13, 5.2, .98, 1.85], [3.4, 1.0, .14, 4.1, 1.05, .6], [5, .98, .2, 2.9, 1.34, .5], [5.3, .98, .2, 2.9, 1.34, .5],
    [6.6, 1.0, .15, 3.5, 1.2, .5], [PRINT, 1.0, .13, 3.7, 1.08, .5], [PRINT + 1.5, .86, .2, 2.7, 1.02, .42], [COLLECT + .8, .9, .18, 2.9, 1.02, .5],
    [LEAVE, 1.0, .14, 3.9, 1.0, .7], [LEAVE + 1.8, 1.02, .14, 4.3, 1.0, .8], [END - .4, 1.16, .15, 5.6, .95, 1.6], [END, 1.16, .15, 5.6, .95, 1.6]
];
function shot(t) {
    let i = 0;
    while (i < SHOTS.length - 2 && t > SHOTS[i + 1][0]) i++;
    const a = SHOTS[i], b = SHOTS[i + 1], k = smooth(t, a[0], b[0]);
    return a.map((v, j) => mix(v, b[j], k));
}

const FAR = 3.2, STAND = .9, AWAY = 3.5;
// Distance covered while walking: gentle start, steady middle, soft stop
const stride = u => (u < .15 ? u * u / .3 : u < .75 ? u - .075 : .675 + (u - .75) - (u - .75) ** 2 / .5) / .8;
const walking = u => smooth(u, 0, .16) * (1 - smooth(u, .84, 1));
const PAPER_FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + .22, 0, 0));

// t: scene time. s: real time, for breathing and other idle movement. scanning: show the beam
function poseWorld(world, t, s, scanning) {
    const { person, kiosk, paper, beam } = world;
    const { g, left, right, phone } = person;
    const { flap } = kiosk.userData;

    // Walk in, turn round, walk out
    const leaving = t >= LEAVE, inU = clamp(t / 3.6), outU = clamp((t - LEAVE - 1.1) / (END - LEAVE - 1.1));
    const z = leaving ? mix(STAND, AWAY, stride(outU)) : mix(FAR, STAND, stride(inU));
    const dist = leaving ? (AWAY - STAND) * stride(outU) : (FAR - STAND) * stride(inU);
    const walk = walking(leaving ? outU : inU);
    const turn = smooth(t, LEAVE + .1, LEAVE + 1.7);
    g.position.set(.02 + Math.sin(turn * Math.PI) * .08, 0, z);
    g.rotation.y = Math.PI * (1 - turn);

    const reach = smooth(t, COLLECT + .3, COLLECT + 1.3) - smooth(t, COLLECT + 2.6, COLLECT + 3.7);
    const scan = smooth(t, 3.7, 5) - smooth(t, 5.3, 6.2);
    const screenLook = smooth(t, 7, 7.8) - smooth(t, COLLECT, COLLECT + .4);
    const usePhone = 1 - smooth(t, 6.9, 7.7);
    const swing = Math.sin(dist / 1.28 * Math.PI * 2);

    // Left hand holds the phone: reading, scanning, or at the side
    const read = V(.09, 1.16, .33);
    left.target.copy(V(.25, .83, .03 - swing * .2 * walk).lerp(read, usePhone));
    left.target.lerp(V(.1, 1.36, .4), scan);

    // Right hand: swings, taps the phone, takes the paper, then carries it
    right.target.set(-.25, .82, .03 + swing * .22 * walk);
    const busy = 1 - smooth(t, 0, .5) + smooth(t, 6, 6.6) - smooth(t, 6.7, 7.3);
    const jab = Math.pow(Math.max(0, Math.sin(s * 3)), 8);
    right.target.lerp(V(.035, 1.15 + Math.sin(s * 1.3) * .012, .285 + jab * .022), busy);

    const lean = reach * .5;
    person.pose({
        lean, dist, w: walk, breathe: Math.sin(s * 1.9),
        nod: mix(mix(.08, .42, usePhone * (1 - scan)), .1, scan) * (1 - screenLook) + reach * .12 + smooth(t, LEAVE, LEAVE + 1) * .12,
        look: -Math.sin(turn * Math.PI) * .25
    });
    g.updateMatrixWorld(true);

    // Paper: slides out under the flap, is pulled free, then carried
    const printed = clamp((t - PRINT - .4) / 5);
    const steps = (Math.floor(printed * 4) + smooth(printed * 4 % 1, 0, .7)) / 4;
    const slide = printed >= 1 ? 1 : steps;
    const trayPos = V(0, mix(.862, .832, slide), mix(.13, .3, slide));
    const grab = smooth(t, COLLECT + 1.3, COLLECT + 1.5), pull = smooth(t, COLLECT + 1.6, COLLECT + 3.6);
    const edge = trayPos.clone().add(V(.06, -.028, .13));      // front edge the hand takes hold of
    const carry = V(-.12, 1.12, .33);
    if (reach > 0 || pull > 0) {
        const local = g.worldToLocal(edge.clone());
        right.target.lerp(local, smooth(t, COLLECT + .3, COLLECT + 1.3));
        right.target.lerp(carry, pull);
    }
    if (t >= LEAVE) right.target.copy(carry).add(V(0, Math.sin(dist * 9) * .006 * walk, 0));
    if (reach > 0 || pull > 0 || t >= LEAVE) {
        person.pose({
            lean, dist, w: walk, breathe: Math.sin(s * 1.9),
            nod: .1 + reach * .3 + pull * .22 * (1 - smooth(t, LEAVE + 1.6, LEAVE + 2.6)), look: 0
        });
        g.updateMatrixWorld(true);
    }
    paper.visible = t > PRINT + .3;
    paper.position.copy(trayPos);
    paper.quaternion.copy(PAPER_FLAT);
    if (grab > 0) {
        const heldQ = g.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.75, Math.PI, 0, 'YXZ')));
        paper.quaternion.slerp(heldQ, pull);
        // Keep the gripped point under the hand while the sheet swings up
        const grip = V(.06, -.13, 0).lerp(V(.085, -.09, 0), pull).applyQuaternion(paper.quaternion);
        const handPos = g.localToWorld(right.hand.position.clone());
        paper.position.lerp(handPos.sub(grip), Math.max(grab, pull));
    }

    flap.rotation.x = -(.42 * smooth(slide, 0, .3) * (t > PRINT ? 1 : 0) + .45 * smooth(t, COLLECT + .5, COLLECT + 1.3)) * (1 - smooth(t, COLLECT + 2.9, COLLECT + 3.7));

    // Phone sits in the left hand, tilted to the eyes; upright while scanning
    const hold = left.hand.position;
    phone.position.copy(hold).add(V(-.022, mix(.055, .07, scan), .018));
    phone.rotation.set(mix(mix(.35, -.95, usePhone), -.12, scan), Math.PI, 0, 'YXZ');
    phone.updateMatrixWorld(true);

    beam.visible = scanning;
    if (beam.visible) {
        const p = beam.geometry.attributes.position, o = phone.localToWorld(V(0, .06, -.006));
        p.setXYZ(0, o.x, o.y, o.z);
        const r = .06;
        [[-r, r], [r, r], [r, -r], [-r, -r]].forEach(([x, y], i) => {
            const q = kiosk.userData.screen.localToWorld(V(x, y + .014, .002));
            p.setXYZ(i + 1, q.x, q.y, q.z);
        });
        p.needsUpdate = true;
        beam.material.opacity = .12 + .08 * Math.sin(s * 9);
    }
}

/* ---------- page ---------- */
async function start() {
    const stage = $('#demo-stage'), phoneCv = $('#phone-canvas'), kioskCv = $('#kiosk-canvas');
    await loadArt();
    phoneCv.width = PHONE.w * 2; phoneCv.height = PHONE.h * 2;
    kioskCv.width = KIOSK.w; kioskCv.height = KIOSK.h;
    const pc = phoneCv.getContext('2d'), kc = kioskCv.getContext('2d');
    pc.scale(2, 2);

    const app = createApp();
    const panel = $('#actions'), taps = $('#taps'), autoBtn = $('#auto'), chapters = $('#chapters');
    let orbit = 0, orbitGoal = 0, drag = null, dirty = true, frame = 0, last = 0, visible = true, uploaded = 0, side = 0;
    let shownRev = -1, sceneRev = -1, zones = [], zoneKey = '';

    /* Buttons: the same actions appear on the phone itself and in the panel beside it */
    const press = (id, byVisitor) => {
        if (byVisitor) setAuto(false);
        const z = zones.find(q => q.id === id);
        if (!app.act(id)) return;
        app.ripple = z ? { x: z.x + z.w / 2, y: z.y + z.h / 2, at: performance.now() / 1000 } : null;
        dirty = true;
    };
    const setAuto = v => {
        app.auto = v;
        autoBtn.setAttribute('aria-pressed', v);
        autoBtn.querySelector('span').textContent = v ? 'Stop auto play' : 'Play it for me';
    };
    [panel, taps].forEach(el => el.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (b) press(b.dataset.act, true);
    }));
    autoBtn.addEventListener('click', () => {
        if (!app.auto && app.view === 'done') app.restart();
        setAuto(!app.auto);
    });
    $('#replay').addEventListener('click', () => { setAuto(false); app.restart(); dirty = true; });

    STEPS.forEach((name, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = `<i></i><span>${i + 1}. ${name}</span>`;
        b.setAttribute('aria-label', `Go to step ${i + 1}, ${name}`);
        b.addEventListener('click', () => { setAuto(false); app.jump(i); dirty = true; });
        chapters.append(b);
    });
    const marks = [...chapters.children];

    const make = a => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.act = a.id;
        b.className = 'act' + (a.main ? ' main' : '') + (a.row ? ' row' : '') + (a.on ? ' on' : '');
        b.disabled = !!a.off;
        if (a.name) b.setAttribute('aria-label', a.name);
        if (a.on !== undefined) b.setAttribute('aria-pressed', a.on);
        const t = document.createElement('span');
        t.textContent = a.label;
        b.append(t);
        if (a.note) { const n = document.createElement('small'); n.textContent = a.note; b.append(n); }
        return b;
    };
    function renderPanel() {
        const held = panel.contains(document.activeElement) ? document.activeElement.dataset.act || 'x' : null;
        const list = app.actions(), groups = {};
        panel.replaceChildren();
        list.forEach(a => {
            if (!a.group) { panel.append(make(a)); return; }
            if (!groups[a.group]) {
                const box = document.createElement('div');
                box.className = 'act-group';
                box.setAttribute('role', 'group');
                box.setAttribute('aria-label', a.group);
                box.innerHTML = `<b>${a.group}</b>`;
                panel.append(groups[a.group] = box);
            }
            if (a.value) { const v = document.createElement('output'); v.textContent = a.value; groups[a.group].append(v); }
            groups[a.group].append(make(a));
        });
        if (!list.length) {
            const w = document.createElement('p');
            w.className = 'act-wait';
            w.textContent = 'One moment…';
            panel.append(w);
        }
        // Keep keyboard users where they were
        if (held) (panel.querySelector(`[data-act="${held}"]:not(:disabled)`) || panel.querySelector('.main, .act:not(:disabled)') || panel).focus({ preventScroll: true });
    }
    function placeTaps() {
        const key = JSON.stringify(zones);
        if (key === zoneKey) return;
        zoneKey = key;
        taps.replaceChildren(...zones.map(z => {
            const b = document.createElement('button');
            b.type = 'button';
            b.tabIndex = -1;               // the panel holds the keyboard and screen reader version
            b.dataset.act = z.id;
            b.style.cssText = `left:${z.x / PHONE.w * 100}%;top:${z.y / PHONE.h * 100}%;width:${z.w / PHONE.w * 100}%;height:${z.h / PHONE.h * 100}%`;
            return b;
        }));
    }

    // Phone, kiosk screen, caption and buttons work even if WebGL does not
    function paint(s) {
        zones = drawApp(pc, app, s);
        drawKiosk(kc, ...app.kiosk().slice(0, 2), s, app.kiosk()[2]);
        placeTaps();
        if (app.rev === shownRev) return;
        shownRev = app.rev;
        const v = VIEWS[app.view];
        const put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
        put($('#step-count'), `Step ${v.step + 1} of ${STEPS.length}`);
        put($('#step-title'), STEPS[v.step]);
        put($('#step-text'), v.text);
        $('#phone-panel').classList.toggle('live', v.on !== 'kiosk');
        $('#kiosk-panel').classList.toggle('live', v.on !== 'phone');
        marks.forEach((m, k) => {
            m.classList.toggle('past', k < v.step);
            m.classList.toggle('on', k === v.step);
            if (k === v.step) m.setAttribute('aria-current', 'step'); else m.removeAttribute('aria-current');
        });
        renderPanel();
    }

    let world = null, tune = () => {};
    try {
        const canvas = document.createElement('canvas');
        world = buildWorld(canvas, phoneCv);
        stage.prepend(canvas);
        const resize = () => {
            const w = stage.clientWidth, h = stage.clientHeight;
            if (!w || !h) return;
            world.renderer.setSize(w, h, false);
            world.camera.aspect = w / h;
            world.camera.updateProjectionMatrix();
            dirty = true;
        };
        new ResizeObserver(resize).observe(stage);
        resize();
        tune = autoQuality(world.renderer, resize);
        canvas.addEventListener('pointerdown', e => { drag = e.clientX; stage.classList.add('used'); canvas.setPointerCapture(e.pointerId); });
        canvas.addEventListener('pointermove', e => {
            if (drag === null) return;
            orbitGoal = clamp(orbitGoal - (e.clientX - drag) * .006, -.95, .5);
            drag = e.clientX;
        });
        ['pointerup', 'pointercancel'].forEach(k => canvas.addEventListener(k, () => { drag = null; }));
    } catch (err) {
        console.warn('3D scene unavailable, showing screens only', err);
        stage.classList.add('no3d');
    }
    stage.classList.add('ready');

    function tick(ms) {
        requestAnimationFrame(tick);
        const s = ms / 1000, raw = s - last, dt = Math.min(.25, raw);   // stay close to real time on slow devices
        last = s;
        if (!visible || document.hidden) return;
        tune(raw);
        const auto = app.tick(dt);
        if (auto === 'stop') setAuto(false); else if (auto) press(auto, false);

        // Page screens refresh at half rate. The small in-scene copies refresh far less
        // often, one at a time, because uploading textures is the slowest part of a frame.
        if (frame++ % 2 === 0 || dirty) {
            paint(s);
            const fresh = app.rev !== sceneRev;
            const turn = fresh ? 2 : app.moving() && s - uploaded > .16 ? (side = 1 - side) : -1;
            if (world && turn >= 0) {
                const [i, p, o] = app.kiosk();
                if (turn !== 1) world.kiosk.userData.draw(i, p, s, o);
                if (turn !== 0) world.person.syncPhone();
                uploaded = s; sceneRev = app.rev;
            }
        }
        dirty = false;
        if (!world) return;
        orbit += (orbitGoal - orbit) * (1 - Math.exp(-dt * 8));
        poseWorld(world, app.t, s, app.view === 'scanning');
        const [, az, el, dist, y, z] = shot(app.t), { camera } = world;
        const d = dist * Math.max(1, 1.2 / camera.aspect), a = az + orbit;
        camera.position.set(Math.sin(a) * Math.cos(el) * d, y + Math.sin(el) * d, z + Math.cos(a) * Math.cos(el) * d);
        camera.lookAt(0, y, z);
        world.renderer.render(world.scene, camera);
    }
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe($('.demo'));
    requestAnimationFrame(ms => { last = ms / 1000; tick(ms); });
}
start();
