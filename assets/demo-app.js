// The interactive phone app in the "Try Kiosk" demo.
// Holds the visitor's choices, decides which screen comes next, and draws the phone screen.
import { PHONE, art, box, text, logo, line, tick, ring, bar, qr, sheet, clamp, smooth } from './screens.js';

const BLUE = '#2f6bff', M = '#a0a6b8', W = '#f3f4f8', SKY = '#8fb0ff';
const SORA = 'Sora, system-ui, sans-serif', INTER = 'Inter, system-ui, sans-serif';

export const FILES = [
    { name: 'College_Assignment.pdf', pages: 12 },
    { name: 'Resume_Final.pdf', pages: 2 },
    { name: 'ID_Scan.jpg', pages: 1 }
];
export const STEPS = ['Upload', 'Walk up', 'Scan', 'Select', 'Configure', 'Pay', 'Print', 'Collect', 'Done'];

// Each view: step it belongs to, device to highlight, scene time it plays up to,
// optional length and following view (views without "next" wait for the visitor)
export const VIEWS = {
    home:       { step: 0, on: 'phone', to: 0, text: 'Start on your phone. Press Upload document.' },
    sheet:      { step: 0, on: 'phone', to: 0, text: 'Choose the document you want to upload.' },
    uploading:  { step: 0, on: 'phone', to: 0, dur: 2.4, next: 'uploaded', text: 'Your document is uploading.' },
    uploaded:   { step: 1, on: 'phone', to: 0, text: 'Uploaded. Now walk to the kiosk, or add another document.' },
    walking:    { step: 1, on: 'both', to: 5, dur: 5, next: 'aim', text: 'Walking to the kiosk and holding the phone up to its screen.' },
    aim:        { step: 2, on: 'both', to: 5, text: 'The phone is pointing at the kiosk QR code. Press Scan.' },
    scanning:   { step: 2, on: 'both', to: 5.2, dur: 2.2, next: 'connected', text: 'Scanning the QR code.' },
    connected:  { step: 2, on: 'both', to: 6.2, dur: 1.6, next: 'select', text: 'Connected. Your phone is now linked to this kiosk.' },
    select:     { step: 3, on: 'phone', to: 6.6, text: 'Select the document you want to print.' },
    config:     { step: 4, on: 'phone', to: 6.6, text: 'Set colour, copies and pages, then press Continue.' },
    pay:        { step: 5, on: 'phone', to: 6.6, text: 'Choose how you want to pay, then press Pay.' },
    paying:     { step: 5, on: 'both', to: 6.6, dur: 1.5, next: 'paid', text: 'Processing your payment.' },
    paid:       { step: 6, on: 'both', to: 7.6, text: 'Payment received. Press Start printing.' },
    printing:   { step: 6, on: 'kiosk', to: 13.2, dur: 5.6, next: 'ready', text: 'The kiosk is printing your document.' },
    ready:      { step: 7, on: 'kiosk', to: 13.2, text: 'Your print is in the tray. Press Collect print.' },
    collecting: { step: 7, on: 'kiosk', to: 18.2, dur: 5, next: 'done', text: 'Lifting the flap and taking the pages.' },
    done:       { step: 8, on: 'both', to: 24, text: 'That is it. Print in hand and on your way.' }
};
export const END = 24;
const ORDER = Object.keys(VIEWS);
const STEP_START = ['home', 'uploaded', 'aim', 'select', 'config', 'pay', 'paid', 'ready', 'done'];

export function createApp() {
    const app = { t: 0, view: 'home', since: 0, rev: 0, auto: false, ripple: null };
    const fresh = () => Object.assign(app, { files: [], picking: 0, file: null, colour: false, copies: 1, allPages: true, wallet: true });
    fresh();

    app.go = view => { app.view = view; app.since = 0; app.rev++; };
    app.restart = () => { fresh(); app.t = 0; app.go('home'); };
    // Jump to a step, filling in anything the visitor skipped
    app.jump = step => {
        if (step === 0) return app.restart();
        if (!app.files.length) app.files = [0];
        if (app.file === null) app.file = app.files[0];
        const view = STEP_START[step], before = VIEWS[ORDER[ORDER.indexOf(view) - 1]];
        app.t = before.to;
        app.go(view);
    };
    app.info = () => {
        const f = FILES[app.file ?? app.picking];
        return { file: f.name, pages: app.allPages ? 'All' : 'First', colour: app.colour ? 'Colour' : 'B & W', copies: String(app.copies), count: app.allPages ? f.pages : 1 };
    };

    // Buttons available right now. "main" marks the suggested one.
    app.actions = () => {
        const a = (id, label, o = {}) => ({ id, label, ...o });
        switch (app.view) {
            case 'home': return [a('open', 'Upload document', { main: true })];
            case 'sheet': return FILES.map((f, i) => a('file:' + i, f.name, { note: app.files.includes(i) ? 'Uploaded' : f.pages + (f.pages > 1 ? ' pages' : ' page'), off: app.files.includes(i), row: true }));
            case 'uploaded': return [a('walk', 'Walk to the kiosk', { main: true }), ...(app.files.length < FILES.length ? [a('open', 'Upload another')] : [])];
            case 'aim': return [a('scan', 'Scan', { main: true })];
            case 'select': return app.files.map(i => a('pick:' + i, FILES[i].name, { note: 'Print this', row: true }));
            case 'config': return [
                a('bw', 'Black & White', { group: 'Colour', on: !app.colour }), a('colour', 'Colour', { group: 'Colour', on: app.colour }),
                a('less', '−', { group: 'Copies', name: 'Fewer copies', off: app.copies < 2 }), a('more', '+', { group: 'Copies', name: 'More copies', off: app.copies > 8, value: app.copies }),
                ...(FILES[app.file].pages > 1 ? [a('all', 'All pages', { group: 'Pages', on: app.allPages }), a('first', 'First page', { group: 'Pages', on: !app.allPages })] : []),
                a('next', 'Continue', { main: true })];
            case 'pay': return [
                a('job', 'Per print job', { group: 'Pay with', on: !app.wallet }), a('wallet', 'PrinKii wallet', { group: 'Pay with', on: app.wallet }),
                a('pay', app.wallet ? 'Pay with wallet' : 'Pay for this print', { main: true })];
            case 'paid': return [a('print', 'Start printing', { main: true })];
            case 'ready': return [a('collect', 'Collect print', { main: true })];
            case 'done': return [a('again', 'Print again', { main: true })];
            default: return [];
        }
    };
    app.act = id => {
        const found = app.actions().find(x => x.id === id);
        if (!found || found.off) return false;
        const [name, n] = id.split(':');
        const set = o => { Object.assign(app, o); app.rev++; };
        ({
            open: () => app.go('sheet'),
            file: () => { app.picking = +n; app.go('uploading'); },
            walk: () => app.go('walking'),
            scan: () => app.go('scanning'),
            pick: () => { app.file = +n; app.allPages = true; app.go('config'); },
            bw: () => set({ colour: false }), colour: () => set({ colour: true }),
            less: () => set({ copies: app.copies - 1 }), more: () => set({ copies: app.copies + 1 }),
            all: () => set({ allPages: true }), first: () => set({ allPages: false }),
            next: () => app.go('pay'),
            job: () => set({ wallet: false }), wallet: () => set({ wallet: true }),
            pay: () => app.go('paying'),
            print: () => app.go('printing'),
            collect: () => app.go('collecting'),
            again: () => app.restart()
        })[name]();
        return true;
    };

    // What the demo presses for itself when "Play for me" is on
    const autoPick = () => ({ home: 'open', sheet: 'file:' + FILES.findIndex((_, i) => !app.files.includes(i)), uploaded: 'walk', aim: 'scan', select: 'pick:' + app.files[0], config: !app.colour ? 'colour' : app.copies < 2 ? 'more' : 'next', pay: 'pay', paid: 'print', ready: 'collect' })[app.view];
    let wait = 0;
    app.tick = dt => {
        const v = VIEWS[app.view];
        app.since += dt;
        app.t = Math.min(v.to, app.t + dt);
        if (v.next) {
            wait = 0;
            if (app.since >= v.dur && app.t >= v.to) {
                if (app.view === 'uploading') { app.files.push(app.picking); }
                app.go(v.next);
            }
            return null;
        }
        wait = app.auto ? wait + dt : 0;
        if (wait < 1.7) return null;
        wait = app.view === 'config' ? .7 : 0;
        const id = autoPick();
        if (!id) app.auto = false;
        return id || 'stop';
    };
    app.p = () => { const v = VIEWS[app.view]; return v.dur ? clamp(app.since / v.dur) : 1; };
    app.moving = () => !!VIEWS[app.view].next || app.t < VIEWS[app.view].to || app.since < .8;

    // Matching kiosk screen: [phase, progress, details] for drawKiosk
    app.kiosk = () => {
        const p = app.p(), o = app.info();
        switch (app.view) {
            case 'connected': return [2, .72 + p * .28, { ...o, note: 'Ready for your document' }];
            case 'select': return [8, 1, o];
            case 'config': return [3, 1, o];
            case 'pay': case 'paying': return [4, .2, o];
            case 'paid': return [4, .68 + clamp(app.since) * .32, { ...o, note: 'Press Start printing on your phone' }];
            case 'printing': return [5, p, o];
            case 'ready': case 'collecting': return [6, app.view === 'ready' ? clamp(app.since / 5) : 1, o];
            case 'done': return [7, app.since < 5 ? .2 : 1, o];
            default: return [0, 0, o];
        }
    };
    return app;
}

/* ---------- phone screen ---------- */
// Returns the tappable areas so the page can place real buttons on top of them.
export function drawApp(c, app, s) {
    const { w, h } = PHONE, zones = [], e = app.since, p = app.p(), o = app.info();
    const zone = (id, x, y, zw, zh) => zones.push({ id, x, y, w: zw, h: zh });
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1b2550'); g.addColorStop(.6, '#0a0d18');
    c.fillStyle = g; c.fillRect(0, 0, w, h);

    const title = (a, b) => { text(c, a, 24, 92, 26, W, 700, SORA); text(c, b, 24, 124, 14, M, 500); };
    const centre = (a, b, y = 430) => { text(c, a, 180, y, 25, W, 700, SORA, 'center'); text(c, b, 180, y + 34, 14, M, 500, INTER, 'center'); };
    const label = (a, y) => text(c, a, 24, y, 11, M, 600);
    const glow = (x, y, bw, bh, r) => { const k = (s * .8) % 1; box(c, x - 7 * k, y - 7 * k, bw + 14 * k, bh + 14 * k, r + 7 * k, null, `rgba(143,176,255,${1 - k})`, 3); };
    const button = (id, t, y, main = true) => {
        if (main) glow(24, y, 312, 56, 18);
        box(c, 24, y, 312, 56, 18, main ? BLUE : 'rgba(255,255,255,.1)');
        text(c, t, 180, y + 29, 17, '#fff', 600, INTER, 'center');
        zone(id, 24, y, 312, 56);
    };
    const row = (y, t, right, active, rh = 58) => {
        box(c, 24, y, 312, rh, 16, active ? 'rgba(47,107,255,.24)' : 'rgba(255,255,255,.06)', active ? BLUE : 'rgba(255,255,255,.12)', 1.5);
        text(c, t, 42, y + rh / 2 + 1, 15, W, 500);
        if (right) text(c, right, 318, y + rh / 2 + 1, 14, SKY, 600, INTER, 'right');
    };
    const choice = (id, t, x, y, cw, on) => {
        box(c, x, y, cw, 54, 16, on ? BLUE : 'rgba(255,255,255,.07)', on ? null : 'rgba(255,255,255,.12)', 1.5);
        text(c, t, x + cw / 2, y + 28, 15, W, 600, INTER, 'center');
        zone(id, x, y, cw, 54);
    };

    const homeScreen = live => {
        logo(c, art.light, 100, 92, 152);
        text(c, 'Ready to print?', 24, 160, 26, W, 700, SORA);
        const k = c.createLinearGradient(24, 190, 336, 340);
        k.addColorStop(0, '#3d7bff'); k.addColorStop(1, '#1c3fb8');
        box(c, 24, 196, 312, 146, 24, k);
        text(c, 'WALLET BALANCE', 46, 228, 11, '#cfdcff', 600);
        text(c, '25.00 Pi', 46, 268, 34, '#fff', 700, SORA);
        bar(c, 46, 308, 268, 5, 1);
        label('YOUR DOCUMENTS', 380);
        if (app.files.length) app.files.forEach((f, i) => row(400 + i * 68, FILES[f].name, 'Uploaded'));
        else text(c, 'Nothing uploaded yet', 180, 470, 15, M, 500, INTER, 'center');
        if (live) button('open', 'Upload document', 676);
    };

    switch (app.view) {
        case 'home': homeScreen(true); break;
        case 'sheet': {
            homeScreen(false);
            const k = smooth(e, 0, .4), y = h - 420 * k;
            c.fillStyle = `rgba(3,5,12,${.65 * k})`; c.fillRect(0, 0, w, h);
            box(c, 0, y, w, 470, 30, '#1a2342', 'rgba(255,255,255,.14)', 1.5);
            box(c, 155, y + 14, 50, 5, 3, 'rgba(255,255,255,.3)');
            text(c, 'Select Document', 24, y + 58, 24, W, 700, SORA);
            text(c, 'Tap the file you want to upload', 24, y + 90, 14, M, 500);
            FILES.forEach((f, i) => {
                const ry = y + 120 + i * 82, used = app.files.includes(i);
                c.globalAlpha = used ? .45 : 1;
                box(c, 24, ry, 312, 70, 18, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.16)', 1.5);
                sheet(c, 38, ry + 11, 34, 47);
                text(c, f.name, 88, ry + 27, 15, W, 600);
                text(c, used ? 'Already uploaded' : f.pages + (f.pages > 1 ? ' pages' : ' page'), 88, ry + 49, 13, M, 500);
                c.globalAlpha = 1;
                if (!used && k > .95) zone('file:' + i, 24, ry, 312, 70);
            });
            break;
        }
        case 'uploading': {
            const k = smooth(p, .05, .92), f = FILES[app.picking];
            title('Uploading', f.name);
            sheet(c, 110, 210, 140, 192);
            ring(c, 180, 306, 46, k, 9, 'rgba(17,19,28,.35)', BLUE);
            text(c, Math.round(k * 100) + '%', 180, 308, 18, '#11131c', 700, SORA, 'center');
            bar(c, 46, 470, 268, 9, k, 'rgba(255,255,255,.12)');
            text(c, 'Stored encrypted', 180, 510, 14, M, 500, INTER, 'center');
            break;
        }
        case 'uploaded':
            title('Uploaded', 'Your documents are ready');
            tick(c, 180, 230, 50, e / .4);
            label('YOUR DOCUMENTS', 324);
            app.files.forEach((f, i) => row(344 + i * 68, FILES[f].name, 'Uploaded'));
            if (app.files.length < FILES.length) button('open', 'Upload another', 608, false);
            button('walk', 'Walk to the kiosk', 676);
            break;
        case 'walking':
            title('Find the kiosk', 'Hold your phone up to its screen');
            app.files.forEach((f, i) => row(160 + i * 68, FILES[f].name, 'Uploaded'));
            for (let i = 0; i < 3; i++) { c.globalAlpha = .25 + .75 * Math.max(0, Math.sin(s * 5 - i * .8)); c.beginPath(); c.arc(156 + i * 24, 500, 7, 0, 7); c.fillStyle = SKY; c.fill(); }
            c.globalAlpha = 1;
            text(c, 'Walking to the kiosk', 180, 540, 15, M, 500, INTER, 'center');
            break;
        case 'aim': case 'scanning': case 'connected': {
            const hit = app.view === 'connected', busy = app.view === 'scanning';
            title(hit ? 'Connected' : 'Scan QR', hit ? 'You are linked to this kiosk' : 'Point at the code on the kiosk screen');
            box(c, 24, 160, 312, 420, 26, '#05070d');
            const z = busy ? .85 + .15 * smooth(p, 0, .5) : hit ? 1 : .85 + Math.sin(s * 1.7) * .015, q = 190 * z;
            box(c, 180 - q * .68, 370 - q * .68, q * 1.36, q * 1.36, 14, '#eef3ff');
            qr(c, 180 - q / 2, 370 - q / 2, q);
            [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b]) => line(c, [[180 - a * 132, 370 - b * 94], [180 - a * 132, 370 - b * 132], [180 - a * 94, 370 - b * 132]], hit ? '#2fe08a' : SKY, 5));
            if (busy) { const y = 370 + Math.sin(e * 5) * 116; line(c, [[56, y], [304, y]], '#2fe08a', 4); text(c, 'Scanning…', 180, 650, 17, W, 600, INTER, 'center'); }
            if (hit) tick(c, 180, 370, 54, e / .3);
            if (app.view === 'aim') {
                const k = smooth(e, .1, .5), y = h - 172 * k;
                box(c, 0, y, w, 220, 28, '#1a2342', 'rgba(255,255,255,.14)', 1.5);
                text(c, 'Kiosk QR code found', 180, y + 38, 17, W, 600, INTER, 'center');
                if (k > .95) button('scan', 'Scan', y + 74); else box(c, 24, y + 74, 312, 56, 18, BLUE);
            }
            break;
        }
        case 'select':
            title('Select a document', 'Which one do you want to print?');
            app.files.forEach((f, i) => {
                const y = 164 + i * 96;
                glow(24, y, 312, 82, 20);
                box(c, 24, y, 312, 82, 20, 'rgba(47,107,255,.2)', BLUE, 1.5);
                sheet(c, 40, y + 13, 40, 56);
                text(c, FILES[f].name, 98, y + 32, 15, W, 600);
                text(c, FILES[f].pages + (FILES[f].pages > 1 ? ' pages' : ' page'), 98, y + 55, 13, M, 500);
                zone('pick:' + f, 24, y, 312, 82);
            });
            break;
        case 'config':
            title('Print settings', o.file);
            label('COLOUR MODE', 170);
            choice('bw', 'Black & White', 24, 188, 152, !app.colour); choice('colour', 'Colour', 184, 188, 152, app.colour);
            label('COPIES', 280);
            box(c, 24, 298, 312, 62, 16, 'rgba(255,255,255,.06)');
            [['less', '−', 32, app.copies > 1], ['more', '+', 274, app.copies < 9]].forEach(([id, t, x, on]) => {
                box(c, x, 304, 54, 50, 14, on ? BLUE : 'rgba(255,255,255,.08)');
                text(c, t, x + 27, 330, 26, on ? '#fff' : '#667', 500, INTER, 'center');
                if (on) zone(id, x, 302, 54, 54);
            });
            text(c, o.copies, 180, 330, 26, W, 700, SORA, 'center');
            label('PAGES', 396);
            if (FILES[app.file].pages > 1) { choice('all', 'All pages', 24, 414, 152, app.allPages); choice('first', 'First page', 184, 414, 152, !app.allPages); }
            else row(414, '1 page', '', true, 54);
            c.save();
            if (!app.colour) c.filter = 'grayscale(1)';
            sheet(c, 128, 500, 104, 142);
            c.restore();
            button('next', 'Continue', 676);
            break;
        case 'pay': case 'paying': {
            const live = app.view === 'pay';
            title('Choose how you pay', 'Pay per job or use your wallet');
            row(160, 'Pay per print job', '', !app.wallet, 72); row(244, 'PrinKii wallet', '25.00 Pi', app.wallet, 72);
            if (live) { zone('job', 24, 160, 312, 72); zone('wallet', 24, 244, 312, 72); }
            label('YOUR PRINT', 362);
            row(382, o.file);
            text(c, `${o.count} ${o.count > 1 ? 'pages' : 'page'} · ${app.colour ? 'Colour' : 'Black & White'} · ${o.copies} ${app.copies > 1 ? 'copies' : 'copy'}`, 180, 470, 14, M, 500, INTER, 'center');
            if (live) button('pay', app.wallet ? 'Pay with wallet' : 'Pay for this print', 676);
            else { box(c, 24, 676, 312, 56, 18, '#26304f'); text(c, 'Processing…', 180, 705, 17, SKY, 600, INTER, 'center'); }
            break;
        }
        case 'paid': tick(c, 180, 310, 62, e / .3); centre('Payment successful', 'Your document is ready to print'); button('print', 'Start printing', 676); break;
        case 'printing': {
            const k = clamp(p / .9);
            ring(c, 180, 310, 84, k, 13, 'rgba(255,255,255,.1)', '#3d7bff');
            text(c, Math.round(k * 100) + '%', 180, 312, 36, W, 700, SORA, 'center');
            centre('Printing your pages', 'Stay close to the kiosk', 450);
            row(540, o.file, o.copies + (app.copies > 1 ? ' copies' : ' copy'));
            break;
        }
        case 'ready': case 'collecting':
            tick(c, 180, 290, 62, app.view === 'ready' ? e / .3 : 1);
            centre('Ready to collect', 'Take your print from the tray', 410);
            row(500, o.file, 'Done');
            if (app.view === 'ready') button('collect', 'Collect print', 676);
            break;
        default:
            logo(c, art.light, 180, 290, 190);
            centre('All done!', 'Thanks for printing with PrinKii', 400);
            button('again', 'Print again', 676);
    }

    // Status bar sits above everything
    text(c, '9:41', 44, 31, 14, W, 600);
    box(c, 298, 25, 24, 12, 4, null, W, 1.5); box(c, 300.5, 27.5, 16, 7, 2, W);
    box(c, 130, 16, 100, 28, 14, '#000');

    if (app.ripple) {
        const k = (s - app.ripple.at) / .45;
        if (k < 1) { c.beginPath(); c.arc(app.ripple.x, app.ripple.y, 12 + 40 * k, 0, 7); c.fillStyle = `rgba(143,176,255,${.45 * (1 - k)})`; c.fill(); }
        else app.ripple = null;
    }
    return zones;
}
