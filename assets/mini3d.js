// The mini PrinKii: a countertop kiosk, 600 mm wide, 700 mm deep and 700 mm high.
// Dimensions are in metres, the base stands on y = 0 and the front faces +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { art, box, text, logo, bar, line } from './screens.js';
import { canvasTexture } from './kiosk3d.js';

const W = .6, H = .7, D = .7, FOOT = .016;
const BODY = H - FOOT, CY = FOOT + BODY / 2, FZ = D / 2;
const SORA = 'Sora, sans-serif', INTER = 'Inter, sans-serif';

function drawTouch(c) {
    const w = 420, h = 860;
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#eef7fb'); g.addColorStop(1, '#cfe3ee');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    text(c, '10:30', 40, 46, 22, '#4a5563', 600);
    text(c, 'mini', 40, 146, 50, '#2b323d', 500, SORA);
    text(c, 'PrinKii', 40, 214, 72, '#1d232c', 700, SORA);
    const ink = '#3b4655';
    const icons = [
        (x, y) => { line(c, [[x, y + 18], [x, y - 20]], ink, 6); line(c, [[x - 15, y - 6], [x, y - 21], [x + 15, y - 6]], ink, 6); line(c, [[x - 24, y + 10], [x - 24, y + 26], [x + 24, y + 26], [x + 24, y + 10]], ink, 6); },
        (x, y) => { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => line(c, [[x + a * 24, y + b * 10], [x + a * 24, y + b * 24], [x + a * 10, y + b * 24]], ink, 6)); box(c, x - 9, y - 9, 18, 18, 3, ink); },
        (x, y) => { [-12, 12].forEach((d, i) => { line(c, [[x - 24, y + d], [x + 24, y + d]], ink, 6); c.beginPath(); c.arc(x + (i ? -9 : 9), y + d, 8, 0, 7); c.fillStyle = ink; c.fill(); }); },
        (x, y) => { box(c, x - 26, y - 19, 52, 38, 8, null, ink, 6); line(c, [[x - 24, y - 5], [x + 24, y - 5]], ink, 6); }
    ];
    ['Upload', 'Scan QR', 'Settings', 'Wallet'].forEach((t, i) => {
        const x = 34 + (i % 2) * 182, y = 300 + Math.floor(i / 2) * 194;
        box(c, x, y, 170, 180, 20, 'rgba(255,255,255,.62)');
        icons[i](x + 85, y + 70);
        text(c, t, x + 85, y + 142, 25, '#3b4655', 600, INTER, 'center');
    });
    box(c, 34, 726, 352, 86, 18, '#222a35');
    text(c, 'Tap to start', 210, 770, 32, '#fff', 600, INTER, 'center');
    bar(c, 34, 834, 352, 6, 1);
}

// Fan grille: rings of slots cut by eight spokes, as on the rear panel
function drawVent(c) {
    c.translate(256, 256);
    [[232, 30], [186, 26], [144, 24], [104, 22]].forEach(([r, lw]) => {
        c.lineWidth = lw; c.strokeStyle = '#07080a'; c.lineCap = 'butt';
        for (let i = 0; i < 8; i++) {
            const gap = 9 / r, a = i * Math.PI / 4 + gap;
            c.beginPath(); c.arc(0, 0, r, a, a + Math.PI / 4 - gap * 2); c.stroke();
        }
    });
}

const roundRect = (Shape, w, h, r, cx = 0, cy = 0) => {
    const s = new Shape(), x = cx - w / 2, y = cy - h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
};

export function buildMini() {
    const kiosk = new THREE.Group();
    const std = (color, roughness = .6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const shell = new THREE.MeshPhysicalMaterial({ color: 0xf1f0ec, roughness: .28, clearcoat: .9, clearcoatRoughness: .12 });
    const black = new THREE.MeshPhysicalMaterial({ color: 0x0b0c10, roughness: .22, clearcoat: 1, clearcoatRoughness: .08 });
    const rubber = std(0x101114, .85), plastic = std(0x17181c, .55), steel = std(0xb9bdc4, .3, .85), gap = std(0x2c2d30, .9);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.castShadow = m.receiveShadow = shadow;
        parent.add(m);
        return m;
    };
    const rbox = (w, h, d, r = .002) => new RoundedBoxGeometry(w, h, d, 3, r);
    const decal = (parent, w, h, x, y, z, px, draw, transparent = true) => {
        const m = add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTexture(px, Math.round(px * h / w), draw), transparent, roughness: .45 }), x, y, z, false);
        m.receiveShadow = true;
        return m;
    };

    /* Cabinet: a front slab with a real opening for the paper window, and the box behind it */
    const slab = .15, b = .004;
    const win = { x: -.03, y: H - .344 * H, w: .218, h: .086 };
    const face = roundRect(THREE.Shape, W - b * 2, BODY - b * 2, .004, 0, CY);
    face.holes.push(roundRect(THREE.Path, win.w + b * 2, win.h + b * 2, .012, win.x, win.y));
    const front = new THREE.ExtrudeGeometry(face, { depth: slab - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 8 });
    front.translate(0, 0, FZ - slab + b);
    add(kiosk, front, shell);
    add(kiosk, new RoundedBoxGeometry(W, BODY, D - slab + .02, 4, b), shell, 0, CY, -slab / 2 + .01);
    [-1, 1].forEach(x => [-1, 1].forEach(z => add(kiosk, new THREE.CylinderGeometry(.021, .019, FOOT + .004, 28), rubber, x * (W / 2 - .06), FOOT / 2 + .001, z * (D / 2 - .06))));

    /* Paper window: dark interior, output tray with sheets, clear flap with a handle */
    const bay = new THREE.Group();
    bay.position.set(win.x, win.y, 0);
    kiosk.add(bay);
    const depth = slab - .024;
    const inner = add(bay, new THREE.BoxGeometry(win.w + .002, win.h + .002, depth), new THREE.MeshStandardMaterial({ color: 0x4a4e56, roughness: .8, side: THREE.BackSide }), 0, 0, FZ - .005 - depth / 2, false);
    inner.receiveShadow = true;
    add(bay, rbox(win.w * .98, .02, .03), plastic, 0, .03, FZ - .1);
    add(bay, new THREE.CylinderGeometry(.007, .007, win.w * .94, 20), steel, 0, .012, FZ - .085).rotation.z = Math.PI / 2;
    [-.06, 0, .06].forEach(x => add(bay, new THREE.CylinderGeometry(.0095, .0095, .022, 20), rubber, x, .012, FZ - .085).rotation.z = Math.PI / 2);
    const tray = add(bay, rbox(win.w * .97, .004, .1), std(0x8c9098, .5, .3), 0, -.031, FZ - .068);
    tray.rotation.x = .12;
    const sheetMat = std(0xffffff, .85);
    [[0, 0, .02], [.006, .0022, -.03]].forEach(([x, y, r]) => {
        const p = add(bay, new THREE.BoxGeometry(.18, .0012, .095), sheetMat, x, -.0265 + y, FZ - .068);
        p.rotation.set(.12, r, 0);
    });
    const next = add(bay, new THREE.BoxGeometry(.176, .001, .05), sheetMat, 0, .001, FZ - .07);
    next.rotation.x = .22;
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .13, roughness: .04, clearcoat: 1, depthWrite: false });
    const clear = new THREE.MeshPhysicalMaterial({ color: 0xf4f8ff, transparent: true, opacity: .5, roughness: .1, clearcoat: 1, depthWrite: false });
    add(bay, rbox(win.w - .001, win.h - .001, .003, .0014), glass, 0, 0, FZ - .003, false);
    add(bay, rbox(.078, .014, .02, .003), clear, 0, -win.h / 2 + .004, FZ + .009, false);
    [-.032, .032].forEach(x => add(bay, rbox(.014, .018, .022, .003), clear, x, -win.h / 2 + .004, FZ + .01, false));

    /* Touch screen and vertical logo */
    add(kiosk, rbox(.09, .174, .008, .0038), black, -.228, H - .184 * H, FZ);
    const screen = add(kiosk, new THREE.PlaneGeometry(.068, .068 * 860 / 420), new THREE.MeshBasicMaterial({ map: canvasTexture(420, 860, drawTouch), toneMapped: false }), -.228, H - .184 * H, FZ + .0043, false);
    const mark = decal(kiosk, .384, .098, .193, H - .35 * H, FZ + .0008, 1200, c => logo(c, art.dark, 600, 153, 1180));
    mark.rotation.z = -Math.PI / 2;
    // Unlit, so the brand colours stay true whatever the lighting
    mark.material = new THREE.MeshBasicMaterial({ map: mark.material.map, transparent: true, toneMapped: false, color: 0xd4d4d4 });

    /* Service door on the right, with its lock near the front edge */
    const side = new THREE.Group();
    side.position.set(W / 2, 0, 0);
    side.rotation.y = Math.PI / 2;            // local +z points out, local -x is towards the front
    kiosk.add(side);
    const dw = D - .05, dh = BODY - .07, dy = CY - .008;
    add(side, rbox(dw + .005, dh + .005, .002, .0009), gap, 0, dy, 0, false);
    add(side, rbox(dw, dh, .005, .002), shell, 0, dy, .0005);
    add(side, rbox(.034, .046, .005, .002), shell, -dw / 2 + .034, dy, .0045);
    const cyl = (r, d, mat, z) => { const m = add(side, new THREE.CylinderGeometry(r, r, d, 32), mat, -dw / 2 + .034, dy, z); m.rotation.x = Math.PI / 2; return m; };
    cyl(.0098, .005, steel, .0085);
    cyl(.0075, .0056, std(0x8f949c, .35, .8), .0088);
    add(side, new THREE.BoxGeometry(.0022, .01, .001), black, -dw / 2 + .034, dy, .0118, false);

    /* Rear panel: fan grille, power inlet and network port */
    const rear = new THREE.Group();
    rear.position.set(0, 0, -D / 2);
    rear.rotation.y = Math.PI;                // local axes read as seen from behind
    kiosk.add(rear);
    const vent = decal(rear, .122, .122, -.03, CY, .0008, 512, drawVent);
    vent.receiveShadow = false;
    const px = .145, py = FOOT + .042;
    add(rear, rbox(.05, .034, .006, .0025), plastic, px, py, .002);
    [-1, 1].forEach(s => {
        const ear = add(rear, new THREE.CylinderGeometry(.012, .012, .0055, 28), plastic, px + s * .029, py, .002);
        ear.rotation.x = Math.PI / 2;
        add(rear, new THREE.CylinderGeometry(.0042, .0042, .001, 20), steel, px + s * .031, py, .0052, false).rotation.x = Math.PI / 2;
    });
    add(rear, rbox(.034, .023, .002, .0009), black, px, py, .0052, false);
    [[-.008, -.002], [0, .004], [.008, -.002]].forEach(([x, y]) => add(rear, new THREE.BoxGeometry(.0018, .006, .003), steel, px + x, py + y, .0062, false));
    const nx = .232;
    add(rear, rbox(.026, .046, .005, .002), plastic, nx, py, .002);
    add(rear, rbox(.018, .02, .004, .0008), steel, nx, py, .0045, false);
    add(rear, new THREE.BoxGeometry(.0125, .0105, .001), black, nx, py - .002, .0068, false);
    add(rear, new THREE.BoxGeometry(.006, .004, .001), black, nx, py - .0085, .0068, false);
    [-1, 1].forEach(s => { add(rear, new THREE.CylinderGeometry(.0026, .0026, .001, 16), steel, nx, py + s * .0175, .0048, false).rotation.x = Math.PI / 2; });

    kiosk.userData = { screen };
    return kiosk;
}

// How the viewer should frame this model
export const MINI_VIEW = { y: .29, tall: .64, wide: .56, home: -.52, pitch: .2, glow: .66, label: '3D model of the mini PrinKii countertop kiosk. Drag, or use the arrow keys, to rotate it.' };
