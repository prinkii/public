// Plays the small phone and kiosk screens in the "How it works" section.
// data-seq lists "phase:seconds" pairs; canvases in one figure share the same clock.
import { PHONE, KIOSK, drawPhone, drawKiosk, loadArt } from './screens.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const figures = [...document.querySelectorAll('[data-seq]')].map(el => {
    const seq = el.dataset.seq.split(',').map(s => s.split(':').map(Number));
    return {
        el, seq, on: false, begun: 0,
        total: seq.reduce((n, s) => n + s[1], 0),
        screens: [...el.querySelectorAll('canvas')].map(cv => {
            const phone = cv.dataset.screen === 'phone', size = phone ? PHONE : KIOSK, k = phone ? 1.6 : .7;
            cv.width = size.w * k; cv.height = size.h * k;
            const c = cv.getContext('2d');
            c.scale(k, k);
            return { c, draw: phone ? drawPhone : drawKiosk };
        })
    };
});

function paint(f, s) {
    let t = calm ? f.total * .9 : (s - f.begun) % f.total, i = 0;
    while (t > f.seq[i][1]) t -= f.seq[i++][1];
    f.screens.forEach(({ c, draw }) => draw(c, f.seq[i][0], t / f.seq[i][1], s));
}

loadArt().then(() => {
    let running = false, n = 0;
    const loop = ms => {
        const live = figures.filter(f => f.on);
        if (!live.length) { running = false; return; }
        requestAnimationFrame(loop);
        if (n++ % 2 === 0) live.forEach(f => paint(f, ms / 1000));
    };
    figures.forEach(f => paint(f, 0));
    if (calm) return;
    const io = new IntersectionObserver(entries => {
        entries.forEach(e => {
            const f = figures.find(x => x.el === e.target);
            if (e.isIntersecting && !f.on) f.begun = performance.now() / 1000;
            f.on = e.isIntersecting;
        });
        if (!running && figures.some(f => f.on)) { running = true; requestAnimationFrame(loop); }
    }, { threshold: .15 });
    figures.forEach(f => io.observe(f.el));
});
