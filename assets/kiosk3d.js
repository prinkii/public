// The 3D PrinKii kiosk, plus a drag-to-rotate viewer. Dimensions are in metres, front faces +z.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { KIOSK, art, box, text, logo, qr, sheet, drawKiosk, clamp } from './screens.js';

const FRONT = .34, KNEE = 1.29, TOP = 1.8, HEAD_Z = .16, W = .78;
const SLANT = Math.atan2(FRONT - HEAD_Z, TOP - KNEE);

export function canvasTexture(w, h, draw) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'));
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}

export function createRenderer(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    return r;
}

// Lowers the render resolution step by step when a device cannot keep up
export function autoQuality(renderer, resize) {
    let n = 0, total = 0;
    return dt => {
        if (dt > .2) return;
        total += dt;
        if (++n < 40) return;
        const avg = total / n, ratio = renderer.getPixelRatio();
        n = total = 0;
        if (avg > .022 && ratio > .8) {
            renderer.setPixelRatio(Math.max(.8, ratio * .8));
            resize();
        }
    };
}

export function studio(scene, renderer, env = .55) {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
    scene.environmentIntensity = env;
    pm.dispose();
    const key = new THREE.DirectionalLight(0xfff4e6, 2.1);
    key.position.set(2.2, 4, 3.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 12 });
    key.shadow.bias = -.0004;
    key.shadow.normalBias = .02;
    key.shadow.radius = 5;
    const rim = new THREE.DirectionalLight(0x4a7dff, 2.4);
    rim.position.set(-3, 2.2, -2.6);
    scene.add(key, rim);
    return { key, rim };
}

/* ---------- printed panels ---------- */
function hand(c, x, y, s) {
    c.save();
    c.translate(x, y); c.scale(s, s);
    ['#ffc93d', '#12b76a', '#ff4d5e'].forEach((k, i) => { c.save(); c.rotate(.42 - i * .14); box(c, -26, -92, 60, 84, 6, k); c.restore(); });
    sheet(c, -38, -100, 62, 86);
    c.fillStyle = '#fff';
    c.beginPath(); c.moveTo(-60, -2); c.quadraticCurveTo(-24, -14, 4, 2); c.lineTo(28, 4); c.quadraticCurveTo(34, 14, 18, 16);
    c.lineTo(50, 6); c.quadraticCurveTo(84, -14, 82, 0); c.quadraticCurveTo(62, 30, 24, 38); c.lineTo(-60, 34); c.fill();
    box(c, -88, -8, 22, 48, 5, '#fff');
    c.restore();
}
function drawSteps(c) {
    const w = 1420, h = 386;
    box(c, 0, 0, w, h, 26, '#17191f');
    const card = (x, cw) => box(c, x, 22, cw, h - 44, 20, '#fbfbfa');
    card(20, 172);
    logo(c, art.dark, 106, 58, 124);
    text(c, '4', 106, 122, 62, '#17191f', 700, 'Sora, sans-serif', 'center');
    text(c, 'EASY', 106, 184, 40, '#17191f', 700, 'Sora, sans-serif', 'center');
    text(c, 'STEPS', 106, 232, 40, '#17191f', 700, 'Sora, sans-serif', 'center');
    text(c, 'TO GET YOUR', 106, 284, 18, '#17191f', 600, 'Inter, sans-serif', 'center');
    text(c, 'PRINT OUT', 106, 314, 20, '#e02b33', 700, 'Inter, sans-serif', 'center');
    [['#e02b33', 'DOWNLOAD', 'APP', 'Available on', 'Play Store / App Store'], ['#138a4b', 'UPLOAD', 'DOCUMENTS', 'Upload easily', 'in app or website'],
     ['#1f4fd1', 'SCAN QR', 'TO CONNECT', 'Use QR or enter', 'code to connect'], ['#b98a12', 'PAY &', 'COLLECT', 'Make payment and', 'collect your prints']]
        .forEach(([k, a, b, d, e], i) => {
            const x = 212 + i * 216, m = x + 96;
            card(x, 192);
            c.beginPath(); c.arc(m, 30, 26, 0, 7); c.fillStyle = k; c.fill();
            text(c, String(i + 1), m, 31, 30, '#fff', 700, 'Sora, sans-serif', 'center');
            if (i === 0) { box(c, m - 34, 74, 68, 118, 13, '#17191f'); box(c, m - 27, 82, 54, 102, 7, '#fff'); c.fillStyle = k; c.fillRect(m - 7, 102, 14, 36); c.beginPath(); c.moveTo(m - 21, 134); c.lineTo(m + 21, 134); c.lineTo(m, 160); c.fill(); }
            if (i === 1) { box(c, m - 26, 74, 74, 104, 8, k); sheet(c, m - 46, 86, 74, 104); }
            if (i === 2) qr(c, m - 52, 82, 104, '#17191f');
            if (i === 3) { box(c, m - 60, 94, 120, 78, 11, '#17191f'); box(c, m - 60, 112, 120, 15, 0, k); c.beginPath(); c.arc(m + 42, 166, 25, 0, 7); c.fillStyle = '#ffc93d'; c.fill(); text(c, '₹', m + 42, 168, 29, '#17191f', 700, 'Inter, sans-serif', 'center'); }
            text(c, a, m, 228, 26, k, 700, 'Sora, sans-serif', 'center');
            text(c, b, m, 260, 24, '#17191f', 700, 'Sora, sans-serif', 'center');
            text(c, d, m, 304, 17, '#17191f', 600, 'Inter, sans-serif', 'center');
            text(c, e, m, 328, 16, '#17191f', 600, 'Inter, sans-serif', 'center');
        });
    card(1076, 324);
    text(c, 'Download Now', 1238, 62, 36, '#17191f', 700, 'Sora, sans-serif', 'center');
    qr(c, 1152, 96, 230, '#17191f');
    ['#12b76a', '#2f8cff', '#1f4fd1'].forEach((k, i) => { c.beginPath(); c.arc(1114, 134 + i * 76, 23, 0, 7); c.fillStyle = k; c.fill(); });
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(1107, 122); c.lineTo(1127, 134); c.lineTo(1107, 146); c.fill();
    text(c, 'A', 1114, 211, 26, '#fff', 700, 'Sora, sans-serif', 'center');
    c.lineWidth = 3; c.strokeStyle = '#fff';
    c.beginPath(); c.arc(1114, 286, 12, 0, 7); c.moveTo(1102, 286); c.lineTo(1126, 286); c.ellipse(1114, 286, 5, 12, 0, Math.PI * .0, Math.PI * 2); c.stroke();
}

/* ---------- model ---------- */
// screenScale < 1 makes the live screen texture cheaper to update every few frames
export function buildKiosk({ screenScale = 1 } = {}) {
    const kiosk = new THREE.Group();
    const shell = new THREE.MeshPhysicalMaterial({ color: 0xeeece6, roughness: .42, clearcoat: .35, clearcoatRoughness: .4 });
    const black = new THREE.MeshPhysicalMaterial({ color: 0x0c0d11, roughness: .3, clearcoat: .6 });
    const seam = new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: .7 });
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.castShadow = m.receiveShadow = true;
        parent.add(m);
        return m;
    };
    const rbox = (w, h, d, r = .008) => new RoundedBoxGeometry(w, h, d, 4, r);
    const print = (parent, w, h, x, y, z, px, draw) => {
        const map = canvasTexture(px, Math.round(px * h / w), draw);
        const m = add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: .5 }), x, y, z);
        m.castShadow = false;
        return m;
    };

    // Cabinet: a side profile extruded across the width
    const extrude = (pts, width, bevel) => {
        const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: width - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 12 });
        g.rotateY(-Math.PI / 2);
        g.translate(width / 2 - bevel, 0, 0);
        return g;
    };
    const b = .012;
    // rotateY(-90deg) maps shape x to +z and extrusion depth to -x
    add(kiosk, extrude([[-FRONT + b, .095 + b], [FRONT - b, .095 + b], [FRONT - b, KNEE - .003], [HEAD_Z - b, TOP - b], [-FRONT + b, TOP - b]], W, b), shell);
    [-1, 1].forEach(s => [-1, 1].forEach(d => {
        add(kiosk, rbox(.15, .1, .1, .01), shell, s * .305, .05, d * .28);
    }));
    add(kiosk, new THREE.BoxGeometry(W * .9, .05, .5), black, 0, .085, 0);

    // Slanted head: local x/y lie on its surface
    const head = new THREE.Group();
    head.position.set(0, (KNEE + TOP) / 2, (FRONT + HEAD_Z) / 2);
    head.rotation.x = -SLANT;
    kiosk.add(head);

    const pill = add(head, new THREE.CapsuleGeometry(.035, .28, 6, 24), black, -.17, .218, 0);
    pill.rotation.z = Math.PI / 2;
    pill.scale.z = .32;
    print(head, .24, .24 * 192 / 800, -.17, .218, .0125, 800, c => logo(c, art.light, 400, 96, 620)).renderOrder = 1;

    add(head, rbox(.504, .386, .014, .006), black, -.085, -.018, 0);
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = KIOSK.w * screenScale; screenCanvas.height = KIOSK.h * screenScale;
    const ctx = screenCanvas.getContext('2d');
    ctx.scale(screenScale, screenScale);
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = 8;
    if (screenScale < 1) { screenTex.generateMipmaps = false; screenTex.minFilter = THREE.LinearFilter; }
    const screen = add(head, new THREE.PlaneGeometry(.48, .365), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), -.085, -.018, .0078);
    screen.castShadow = screen.receiveShadow = false;

    const plate = (y, h, draw) => {
        add(head, rbox(.122, h + .008, .01, .004), seam, .285, y, 0);
        print(head, .114, h, .285, y, .0056, 456, draw);
    };
    plate(.104, .145, c => {
        box(c, 0, 0, 456, 580, 14, '#fafaf8');
        c.beginPath(); c.arc(228, 110, 74, 0, 7); c.fillStyle = '#d9dbe0'; c.fill();
        c.beginPath(); c.arc(228, 110, 42, 0, 7); c.fillStyle = '#2a2d36'; c.fill();
        c.beginPath(); c.arc(214, 96, 12, 0, 7); c.fillStyle = '#7f9bd8'; c.fill();
        logo(c, art.dark, 228, 268, 340);
        text(c, 'मुद्रणम्', 228, 392, 92, '#17191f', 600, '"Nirmala UI", "Noto Sans Devanagari", sans-serif', 'center');
        ['#ff4d5e', '#12b76a', '#2f6bff', '#ffc93d'].forEach((k, i) => box(c, 124 + i * 54, 494, 44, 16, 8, k));
    });
    plate(-.115, .148, c => {
        box(c, 0, 0, 456, 592, 14, '#fafaf8');
        [['#d3202b', 'r', 'Reset'], ['#1f56c9', 'w', 'Wake Up']].forEach(([k, l, t], i) => {
            box(c, 128, 36 + i * 276, 200, 178, 26, k);
            text(c, l, 228, 116 + i * 276, 150, '#fff', 700, 'Sora, sans-serif', 'center');
            text(c, t, 228, 246 + i * 276, 48, k, 700, 'Inter, sans-serif', 'center');
        });
    });

    // Front: steps panel, label and tray
    print(kiosk, .71, .193, 0, 1.153, FRONT + .0025, 1420, drawSteps);
    add(kiosk, rbox(.42, .046, .012, .005), shell, 0, 1.006, FRONT + .004);
    print(kiosk, .4, .04, 0, 1.006, FRONT + .0106, 1000, c => { text(c, 'COLLECT PRINT HERE', 500, 53, 78, '#d3202b', 800, 'Sora, sans-serif', 'center'); });
    add(kiosk, new THREE.PlaneGeometry(.37, .165), new THREE.MeshBasicMaterial({ color: 0x020203 }), 0, .895, FRONT + .001);
    const flap = new THREE.Group();
    flap.position.set(0, .9775, FRONT + .004);
    kiosk.add(flap);
    add(flap, rbox(.372, .165, .008, .0035), black, 0, -.0825, .002);
    print(flap, .165, .11, 0, -.066, .0066, 480, c => hand(c, 250, 214, 1.95));
    add(flap, rbox(.1, .046, .034, .012), shell, 0, -.147, .02);

    // Back service door with vents
    const back = -FRONT - .001;
    add(kiosk, rbox(.62, 1.42, .008, .003), shell, 0, .95, back);
    [[.625, .004, 1.663], [.625, .004, .237]].forEach(([w, h, y]) => add(kiosk, new THREE.BoxGeometry(w, h, .006), seam, 0, y, back));
    [-.312, .312].forEach(x => add(kiosk, new THREE.BoxGeometry(.004, 1.43, .006), seam, x, .95, back));
    for (let i = 0; i < 9; i++) add(kiosk, rbox(.34, .012, .006, .0028), black, 0, 1.36 + i * .026, back - .004);
    add(kiosk, new THREE.CylinderGeometry(.016, .016, .012, 24), black, .25, .95, back - .006).rotation.x = Math.PI / 2;

    kiosk.userData = {
        flap, screen, head,
        draw(phase, p, s, o) { drawKiosk(ctx, phase, p, s, o); screenTex.needsUpdate = true; },
        // Named points used by the hotspots: position, outward normal, view that shows it best
        anchors: {
            access: { pos: new THREE.Vector3(.285, 1.67, .24), n: new THREE.Vector3(0, .33, .94), yaw: -.62, pitch: .1, zoom: 1.24, y: 1.12 },
            secure: { pos: new THREE.Vector3(-.085, 1.53, .275), n: new THREE.Vector3(0, .33, .94), yaw: .42, pitch: .16, zoom: 1.28, y: 1.12 },
            instant: { pos: new THREE.Vector3(.12, .9, .37), n: new THREE.Vector3(0, 0, 1), yaw: .5, pitch: .1, zoom: 1.28, y: .95 },
            wallet: { pos: new THREE.Vector3(.17, 1.153, .35), n: new THREE.Vector3(0, 0, 1), yaw: -.4, pitch: .05, zoom: 1.32, y: 1.05 }
        }
    };
    kiosk.userData.draw(0, 0, 0);
    return kiosk;
}

/* ---------- drag-to-rotate viewer ---------- */
// How the viewer frames a model: centre height, half height and half width to fit, starting angle, glow size
const FULL_VIEW = { y: .85, tall: 1.12, wide: .62, home: -.5, pitch: .08, glow: 1, label: '3D model of the PrinKii kiosk. Drag, or use the arrow keys, to rotate it.' };

export function mountViewer(el, build = buildKiosk, view = FULL_VIEW) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', view.label);
    const renderer = createRenderer(canvas);
    el.prepend(canvas);

    const scene = new THREE.Scene();
    studio(scene, renderer);
    const camera = new THREE.PerspectiveCamera(24, 1, .1, 30);
    const kiosk = build();
    const pivot = new THREE.Group();
    pivot.add(kiosk);
    scene.add(pivot);

    const ground = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.ShadowMaterial({ opacity: .34 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        map: canvasTexture(256, 256, c => {
            const g = c.createRadialGradient(128, 128, 20, 128, 128, 128);
            g.addColorStop(0, 'rgba(70,120,255,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            c.fillStyle = g; c.fillRect(0, 0, 256, 256);
        })
    }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -.004;
    glow.scale.setScalar(view.glow);
    scene.add(glow, ground);

    const spots = [...el.querySelectorAll('[data-point]')].map(b => ({ b, a: kiosk.userData.anchors[b.dataset.point] }));
    const HOME = view.home;
    const now = { yaw: calm ? HOME : HOME - 2.4, pitch: view.pitch, zoom: 1, y: view.y };
    const goal = { yaw: HOME, pitch: view.pitch, zoom: 1, y: view.y };
    let vel = 0, drag = null, touched = false, hover = 0, w = 0, h = 0;

    canvas.addEventListener('pointerdown', e => {
        drag = { x: e.clientX, y: e.clientY };
        touched = true; vel = 0;
        goal.yaw = now.yaw; goal.zoom = 1; goal.y = view.y;
        canvas.setPointerCapture(e.pointerId);
        el.classList.add('dragging', 'used');
    });
    canvas.addEventListener('pointermove', e => {
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag = { x: e.clientX, y: e.clientY };
        goal.yaw += dx * .0095;
        vel = clamp(dx * .0095, -.09, .09);
        goal.pitch = clamp(goal.pitch + dy * .004, -.12, .55);
    });
    const end = () => { drag = null; el.classList.remove('dragging'); };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('keydown', e => {
        const k = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[e.key];
        if (!k) return;
        e.preventDefault();
        touched = true;
        goal.yaw += k[0]; goal.pitch = clamp(goal.pitch + k[1], -.12, .55);
        el.classList.add('used');
    });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') hover = (e.clientX / innerWidth - .5); }, { passive: true });

    el.addEventListener('kiosk-focus', e => {
        const a = kiosk.userData.anchors[e.detail];
        if (!a) return;
        touched = true; vel = 0;
        // Turn the short way round, however far the user has spun it
        goal.yaw = a.yaw + Math.round((now.yaw - a.yaw) / (Math.PI * 2)) * Math.PI * 2;
        goal.pitch = a.pitch; goal.zoom = a.zoom; goal.y = a.y;
    });

    const resize = () => {
        w = el.clientWidth; h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(el);
    resize();

    const v = new THREE.Vector3(), n = new THREE.Vector3(), toCam = new THREE.Vector3();
    let last = 0;
    const tune = autoQuality(renderer, resize);
    function render(ms) {
        const s = ms / 1000, dt = Math.min(.05, s - last || .016);
        tune(s - last);
        last = s;
        if (drag) vel *= Math.exp(-dt * 14);
        else { goal.yaw += vel; vel *= Math.exp(-dt * 3.2); if (Math.abs(vel) < 1e-4) vel = 0; }
        const sway = touched || calm ? 0 : Math.sin(s * .55) * .22;
        const k = 1 - Math.exp(-dt * (drag ? 22 : 3.6));
        now.yaw += (goal.yaw + sway - now.yaw) * k;
        ['pitch', 'zoom', 'y'].forEach(q => now[q] += (goal[q] - now[q]) * k);
        pivot.rotation.y = now.yaw + (drag || calm ? 0 : hover * .16);

        const tan = Math.tan(THREE.MathUtils.degToRad(12));
        const dist = Math.max(view.tall / tan, view.wide / (tan * camera.aspect)) / now.zoom;
        camera.position.set(0, now.y + Math.sin(now.pitch) * dist, Math.cos(now.pitch) * dist);
        camera.lookAt(0, now.y, 0);
        renderer.render(scene, camera);

        spots.forEach(({ b, a }) => {
            v.copy(a.pos).applyMatrix4(kiosk.matrixWorld);
            n.copy(a.n).transformDirection(kiosk.matrixWorld);
            const facing = n.dot(toCam.copy(camera.position).sub(v).normalize()) > .2;
            v.project(camera);
            b.style.translate = `${(v.x * .5 + .5) * w}px ${(-v.y * .5 + .5) * h}px`;
            b.classList.toggle('away', !facing);
        });
    }

    let visible = false;
    const sync = () => { last = performance.now() / 1000; renderer.setAnimationLoop(visible && !document.hidden ? render : null); };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(el);
    document.addEventListener('visibilitychange', sync);
    render(performance.now());
    el.classList.add('ready');
    performance.mark('kiosk-ready');
}
