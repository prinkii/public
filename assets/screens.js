// Draws the phone and kiosk screens onto 2D canvases.
// The same drawings are used flat on the page and as textures on the 3D models.

export const KIOSK = { w: 1052, h: 800 };
export const PHONE = { w: 360, h: 760 };

const BLUE = '#2f6bff', GREEN = '#12b76a', RED = '#ff4d5e', YELLOW = '#ffc93d', INK = '#11131c', GREY = '#6b7183';
const SORA = 'Sora, system-ui, sans-serif', INTER = 'Inter, system-ui, sans-serif';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (v, a = 0, b = 1) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };

const loadImg = name => new Promise(done => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = new URL('../images/' + name, import.meta.url).href;
});

export const art = {};
export async function loadArt() {
    const fonts = ['700 20px Sora', '600 20px Sora', '500 20px Inter', '600 20px Inter'].map(f => document.fonts.load(f).catch(() => {}));
    [art.dark, art.light] = await Promise.all([loadImg('logo-dark.webp'), loadImg('logo-light.webp')]);
    // Slow web fonts must never hold up the kiosk
    await Promise.race([Promise.all(fonts), new Promise(r => setTimeout(r, 1500))]);
}

/* ---------- helpers ---------- */
export function box(c, x, y, w, h, r, fill, stroke, lw = 2) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
export function text(c, s, x, y, size, color = INK, weight = 600, family = INTER, align = 'left') {
    c.font = `${weight} ${size}px ${family}`;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(s, x, y);
}
export function logo(c, img, cx, cy, w) {
    if (img) { const h = w * img.height / img.width; c.drawImage(img, cx - w / 2, cy - h / 2, w, h); }
    else text(c, 'PrinKii', cx, cy, w * .24, img === art.light ? '#fff' : INK, 700, SORA, 'center');
}
export function line(c, pts, color, lw) {
    c.beginPath();
    pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.strokeStyle = color; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round';
    c.stroke();
}
export function tick(c, x, y, r, p = 1, color = GREEN) {
    const s = smooth(p) * r;
    if (s <= 0) return;
    c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = color; c.fill();
    line(c, [[x - s * .4, y + s * .02], [x - s * .1, y + s * .32], [x + s * .42, y - s * .28]], '#fff', s * .17);
}
export function ring(c, x, y, r, p, lw, track, color) {
    c.lineWidth = lw; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, r, 0, 7); c.strokeStyle = track; c.stroke();
    if (p > 0) { c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.strokeStyle = color; c.stroke(); }
}
export function bar(c, x, y, w, h, p, track = '#e6e9f2') {
    box(c, x, y, w, h, h / 2, track);
    if (p <= 0) return;
    const g = c.createLinearGradient(x, 0, x + w, 0);
    [RED, YELLOW, GREEN, BLUE].forEach((k, i) => g.addColorStop(i / 3, k));
    box(c, x, y, Math.max(h, w * p), h, h / 2, g);
}
// Decorative QR-style pattern (not a working code)
const QR = (() => {
    const n = 25, cells = [];
    let s = 41;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const finder = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!finder(x, y) && rnd() < .48) cells.push([x, y]);
    return { n, cells };
})();
export function qr(c, x, y, size, color = INK) {
    const u = size / QR.n;
    c.fillStyle = color;
    QR.cells.forEach(([a, b]) => c.fillRect(x + a * u, y + b * u, u + .4, u + .4));
    [[0, 0], [QR.n - 7, 0], [0, QR.n - 7]].forEach(([a, b]) => {
        c.lineWidth = u; c.strokeStyle = color;
        c.strokeRect(x + (a + .5) * u, y + (b + .5) * u, 6 * u, 6 * u);
        c.fillRect(x + (a + 2) * u, y + (b + 2) * u, 3 * u, 3 * u);
    });
}
export function sheet(c, x, y, w, h) {
    c.save();
    c.shadowColor = 'rgba(17,19,28,.18)'; c.shadowBlur = w * .12; c.shadowOffsetY = w * .04;
    box(c, x, y, w, h, w * .05, '#fff');
    c.restore();
    box(c, x + w * .12, y + h * .1, w * .5, h * .06, 3, BLUE);
    for (let i = 0; i < 6; i++) box(c, x + w * .12, y + h * (.24 + i * .075), w * (i % 3 === 2 ? .5 : .76), h * .025, 2, '#c9cedb');
    box(c, x + w * .12, y + h * .73, w * .34, h * .17, 4, '#dfe8ff');
    box(c, x + w * .54, y + h * .73, w * .34, h * .17, 4, '#ffe9b3');
}
function tap(c, x, y, p) {           // finger tap ripple, p runs 0..1
    if (p <= 0 || p >= 1) return;
    c.beginPath(); c.arc(x, y, 12 + 26 * p, 0, 7);
    c.fillStyle = `rgba(47,107,255,${.38 * (1 - p)})`; c.fill();
}
const at = (p, start, len = .16) => (p - start) / len;

/* ---------- kiosk ---------- */
function kioskFrame(c) {
    const { w, h } = KIOSK;
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#f7faff'); g.addColorStop(1, '#dbe7ff');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    [['#c4d8ff', 560], ['#a5c2ff', 640]].forEach(([k, y]) => {
        c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(180, y + 30, 260, h - 10, 460, h); c.lineTo(0, h);
        c.fillStyle = k; c.globalAlpha = .55; c.fill(); c.globalAlpha = 1;
    });
    const now = new Date();
    text(c, now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), 48, 56, 26);
    text(c, now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), 48, 92, 26, INK, 600);
    logo(c, art.dark, w - 165, 72, 236);
}
function kioskIdle(c, s) {
    const x = KIOSK.w / 2;
    text(c, 'Scan the QR using the PrinKii app or website', x, 172, 28, GREY, 500, INTER, 'center');
    const pulse = 1 + Math.sin(s * 2.4) * .012;
    box(c, x - 160 * pulse, 370 - 160 * pulse, 320 * pulse, 320 * pulse, 32, '#fff', '#c7d7ff', 4);
    qr(c, x - 122, 248, 244);
    text(c, 'Your Code', x, 584, 26, GREY, 500, INTER, 'center');
    text(c, '8284', x, 632, 50, INK, 700, SORA, 'center');
    text(c, "Don't refresh or close this screen", x, 700, 22, GREY, 500, INTER, 'center');
}
function kioskTitle(c, title, sub) {
    text(c, title, KIOSK.w / 2, 560, 52, INK, 700, SORA, 'center');
    text(c, sub, KIOSK.w / 2, 624, 28, GREY, 500, INTER, 'center');
}
// o: optional details of a real choice { file, note, pages, colour, copies }
export function drawKiosk(c, phase = 0, p = 0, s = 0, o = null) {
    const x = KIOSK.w / 2;
    kioskFrame(c);
    if (phase <= 1 || (phase === 2 && p < .72) || (phase === 7 && p > .6)) return kioskIdle(c, s);
    if (phase === 2) {
        tick(c, x, 350, 100, (p - .72) / .12);
        kioskTitle(c, 'Phone connected', o?.note ?? 'College_Assignment.pdf');
    } else if (phase === 3) {
        c.save();
        if (o && o.colour !== 'Colour') c.filter = 'grayscale(1)';
        sheet(c, 170, 220, 270, 372);
        c.restore();
        text(c, 'Choose your settings', 510, 250, 42, INK, 700, SORA);
        text(c, 'on your phone', 510, 300, 42, BLUE, 700, SORA);
        [['Pages', o?.pages ?? 'All'], ['Colour mode', o?.colour ?? (p > .3 ? 'Colour' : 'B & W')], ['Copies', o?.copies ?? (p > .6 ? '2' : '1')]].forEach(([a, b], i) => {
            box(c, 510, 356 + i * 82, 400, 66, 18, '#fff');
            text(c, a, 536, 390 + i * 82, 26, GREY, 500);
            text(c, b, 884, 390 + i * 82, 28, INK, 700, SORA, 'right');
        });
    } else if (phase === 4) {
        if (p < .68) {
            ring(c, x, 350, 92, 0, 16, '#d5e0fb');
            c.beginPath(); c.arc(x, 350, 92, s * 3, s * 3 + 1.7); c.strokeStyle = BLUE; c.lineWidth = 16; c.stroke();
            kioskTitle(c, 'Waiting for payment', 'Complete it on your phone');
        } else {
            tick(c, x, 350, 100, (p - .68) / .12);
            kioskTitle(c, 'Payment received', o?.note ?? 'Your print is starting');
        }
    } else if (phase === 5) {
        const k = clamp(p / .9);
        c.save();
        c.beginPath(); c.rect(0, 306, KIOSK.w, 260); c.clip();
        sheet(c, x - 90, 306 - 240 + 240 * ((k * 3) % 1), 180, 240);
        c.restore();
        box(c, x - 160, 226, 320, 92, 26, INK);
        [RED, GREEN, BLUE, YELLOW].forEach((q, i) => { c.beginPath(); c.arc(x - 120 + i * 24, 272, 7, 0, 7); c.fillStyle = q; c.fill(); });
        text(c, 'Printing…', x, 612, 48, INK, 700, SORA, 'center');
        bar(c, x - 240, 664, 480, 18, k);
        text(c, Math.round(k * 100) + '%', x + 268, 674, 24, GREY, 600);
        if (o) text(c, o.file, x, 724, 24, GREY, 500, INTER, 'center');
    } else if (phase === 6) {
        tick(c, x, 300, 84, p / .1);
        text(c, 'Print ready', x, 452, 52, INK, 700, SORA, 'center');
        text(c, 'Collect your print from the tray below', x, 512, 28, GREY, 500, INTER, 'center');
        const y = 616 + Math.sin(s * 5) * 14;
        line(c, [[x, y - 46], [x, y + 40]], BLUE, 14);
        line(c, [[x - 34, y + 8], [x, y + 42], [x + 34, y + 8]], BLUE, 14);
    } else if (phase === 8) {
        sheet(c, x - 82, 200, 164, 226);
        kioskTitle(c, 'Select a document', 'Choose what to print on your phone');
    } else {
        text(c, 'Thank you!', x, 380, 78, INK, 700, SORA, 'center');
        text(c, 'See you at the next print.', x, 456, 32, GREY, 500, INTER, 'center');
        bar(c, x - 110, 520, 220, 10, 1);
    }
}

/* ---------- phone ---------- */
function button(c, label, y, on = true) {
    box(c, 24, y, 312, 56, 18, on ? BLUE : '#26304f');
    text(c, label, 180, y + 29, 17, on ? '#fff' : '#8d95ab', 600, INTER, 'center');
}
function rowItem(c, y, label, right, active, h = 58) {
    box(c, 24, y, 312, h, 16, active ? 'rgba(47,107,255,.2)' : 'rgba(255,255,255,.06)', active ? BLUE : 'rgba(255,255,255,.1)', 1.5);
    text(c, label, 42, y + h / 2 + 1, 15, '#f3f4f8', 500);
    if (right) text(c, right, 318, y + h / 2 + 1, 15, '#8fb0ff', 600, INTER, 'right');
}
export function drawPhone(c, phase = 0, p = 0, s = 0) {
    const { w, h } = PHONE, M = '#a0a6b8', W = '#f3f4f8';
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1b2550'); g.addColorStop(.6, '#0a0d18');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    text(c, '9:41', 44, 31, 14, W, 600);
    box(c, 298, 25, 24, 12, 4, null, W, 1.5); box(c, 300.500, 27.500, 16, 7, 2, W);
    box(c, 130, 16, 100, 28, 14, '#000');
    const title = (a, b) => { text(c, a, 24, 92, 26, W, 700, SORA); text(c, b, 24, 124, 14, M, 500); };
    const centre = (a, b, y = 430) => { text(c, a, 180, y, 25, W, 700, SORA, 'center'); text(c, b, 180, y + 34, 14, M, 500, INTER, 'center'); };

    if (phase === 0 || (phase === 7 && p > .6)) {
        logo(c, art.light, 100, 92, 152);
        text(c, 'Ready to print?', 24, 160, 26, W, 700, SORA);
        const k = c.createLinearGradient(24, 190, 336, 340);
        k.addColorStop(0, '#3d7bff'); k.addColorStop(1, '#1c3fb8');
        box(c, 24, 196, 312, 146, 24, k);
        text(c, 'WALLET BALANCE', 46, 228, 11, '#cfdcff', 600);
        text(c, '25.00 Pi', 46, 268, 34, '#fff', 700, SORA);
        bar(c, 46, 308, 268, 5, 1);
        text(c, 'RECENT FILES', 24, 380, 11, M, 600);
        rowItem(c, 400, 'College_Assignment.pdf'); rowItem(c, 468, 'Resume_Final.pdf'); rowItem(c, 536, 'ID_Scan.jpg');
        button(c, 'Upload document', 676);
        if (phase === 0) tap(c, 180, 704, at(p, .84));
    } else if (phase === 1) {
        title('Upload', 'Choose what you want to print');
        const picked = p > .3, k = smooth(p, .34, .74);
        rowItem(c, 156, 'College_Assignment.pdf', picked ? '12 pages' : '', picked); rowItem(c, 224, 'Resume_Final.pdf'); rowItem(c, 292, 'ID_Scan.jpg');
        tap(c, 180, 185, at(p, .2));
        if (picked) {
            box(c, 24, 386, 312, 150, 22, 'rgba(255,255,255,.06)', 'rgba(255,255,255,.1)', 1.5);
            text(c, k < 1 ? 'Uploading…' : 'Uploaded', 46, 424, 18, W, 700, SORA);
            text(c, Math.round(k * 100) + '%', 314, 424, 15, '#8fb0ff', 600, INTER, 'right');
            bar(c, 46, 458, 268, 9, k, 'rgba(255,255,255,.12)');
            text(c, 'College_Assignment.pdf', 46, 500, 13, M, 500);
            tick(c, 300, 500, 13, (p - .74) / .08);
        }
        button(c, 'Scan kiosk QR', 676, k === 1);
        tap(c, 180, 704, at(p, .86, .14));
    } else if (phase === 2) {
        const hit = p > .72;
        title(hit ? 'Connected' : 'Scan QR', hit ? 'You are linked to this kiosk' : 'Point at the code on the kiosk screen');
        box(c, 24, 160, 312, 420, 26, '#05070d');
        const z = .75 + .25 * smooth(p, .15, .5), q = 190 * z;
        box(c, 180 - q * .68, 370 - q * .68, q * 1.36, q * 1.36, 14, '#eef3ff');
        qr(c, 180 - q / 2, 370 - q / 2, q);
        const k = hit ? '#2fe08a' : '#8fb0ff';
        [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b]) => line(c, [[180 - a * 128, 370 - b * 90], [180 - a * 128, 370 - b * 128], [180 - a * 90, 370 - b * 128]], k, 5));
        if (!hit) { const y = 370 + Math.sin(s * 3.2) * 116; line(c, [[60, y], [300, y]], '#2fe08a', 3); }
        tick(c, 180, 370, 54, (p - .72) / .1);
        button(c, hit ? 'Continue' : 'Looking for QR…', 676, hit);
    } else if (phase === 3) {
        title('Print settings', 'College_Assignment.pdf');
        const colour = p > .3, two = p > .6;
        text(c, 'COLOUR MODE', 24, 170, 11, M, 600);
        [['B & W', !colour], ['Colour', colour]].forEach(([l, on], i) => {
            box(c, 24 + i * 160, 188, 152, 56, 16, on ? BLUE : 'rgba(255,255,255,.06)');
            text(c, l, 100 + i * 160, 217, 15, W, 600, INTER, 'center');
        });
        tap(c, 260, 216, at(p, .2));
        text(c, 'COPIES', 24, 282, 11, M, 600);
        box(c, 24, 300, 312, 62, 16, 'rgba(255,255,255,.06)');
        box(c, 32, 308, 46, 46, 13, 'rgba(255,255,255,.1)'); text(c, '−', 55, 332, 24, W, 500, INTER, 'center');
        box(c, 282, 308, 46, 46, 13, BLUE); text(c, '+', 305, 332, 24, '#fff', 500, INTER, 'center');
        text(c, two ? '2' : '1', 180, 332, 24, W, 700, SORA, 'center');
        tap(c, 305, 331, at(p, .5));
        text(c, 'PAGES', 24, 400, 11, M, 600);
        rowItem(c, 418, 'All pages', '12', true);
        sheet(c, 128, 512, 104, 142);
        button(c, 'Continue to payment', 676);
        tap(c, 180, 704, at(p, .84));
    } else if (phase === 4) {
        const paid = p > .68;
        if (paid) {
            tick(c, 180, 310, 62, (p - .68) / .12);
            centre('Payment successful', 'Your document is on its way');
        } else {
            title('Choose how you pay', 'Pay per job or use your wallet');
            const wal = p > .24;
            rowItem(c, 160, 'Pay per print job', '', !wal, 72); rowItem(c, 244, 'PrinKii wallet', '25.00 Pi', wal, 72);
            tap(c, 180, 280, at(p, .14));
            sheet(c, 118, 372, 124, 168);
            text(c, '12 pages · Colour · 2 copies', 180, 580, 14, M, 500, INTER, 'center');
            button(c, p > .54 ? 'Processing…' : 'Pay with wallet', 676, p < .54);
            tap(c, 180, 704, at(p, .44));
        }
    } else if (phase === 5) {
        const k = clamp(p / .9);
        ring(c, 180, 310, 84, k, 13, 'rgba(255,255,255,.1)', '#3d7bff');
        text(c, Math.round(k * 100) + '%', 180, 312, 36, W, 700, SORA, 'center');
        centre('Printing your pages', 'Stay close to the kiosk', 450);
        rowItem(c, 540, 'College_Assignment.pdf', '2 copies');
    } else if (phase === 6) {
        tick(c, 180, 310, 62, p / .1);
        centre('Ready to collect', 'Take your print from the tray');
        rowItem(c, 540, 'College_Assignment.pdf', 'Done');
    } else {
        logo(c, art.light, 180, 290, 190);
        centre('All done!', 'Thanks for printing with PrinKii', 400);
    }
}
