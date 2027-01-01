(() => {
    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

    /* Mobile menu */
    const menuBtn = $('#mobile-menu-btn');
    const menu = $('#mobile-menu');
    const setMenu = open => {
        menu.classList.toggle('open', open);
        menuBtn.setAttribute('aria-expanded', open);
    };
    menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
    menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

    /* Sliding highlight behind the nav links */
    const links = $('.nav-links');
    const pill = $('.nav-pill');
    const movePill = a => {
        if (!a) { pill.style.opacity = 0; return; }
        pill.style.opacity = 1;
        pill.style.width = a.offsetWidth + 'px';
        pill.style.transform = `translateX(${a.offsetLeft}px)`;
    };
    const current = () => $('a[aria-current]', links);
    $$('a', links).forEach(a => a.addEventListener('pointerenter', () => movePill(a)));
    links.addEventListener('pointerleave', () => movePill(current()));
    document.fonts.ready.then(() => movePill(current()));

    /* Scroll-driven effects */
    const nav = $('.nav');
    const progress = $('.progress');
    const feed = $('.feed');
    const feedNum = $('.printhead b');
    const words = $$('.statement span');
    const spied = $$('a[data-spy]', links).map(a => [a, document.getElementById(a.dataset.spy)]).filter(p => p[1]);
    const tocLinks = $$('.toc a');
    let lastY = scrollY;
    let ticking = false;

    function onScroll() {
        ticking = false;
        const y = scrollY;
        const max = document.documentElement.scrollHeight - innerHeight;
        progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
        document.body.classList.toggle('scrolled', y > 30);

        // Hide the nav on the way down, bring it back on the way up
        if (Math.abs(y - lastY) > 6) {
            nav.classList.toggle('hide', y > lastY && y > 500 && !menu.classList.contains('open'));
            lastY = y;
        }

        if (feed) {     // the print head travels down the page and reveals the sheet above it
            const r = feed.getBoundingClientRect();
            const p = calm ? 1 : clamp((innerHeight * .74 - r.top) / r.height);
            feed.style.setProperty('--p', p);
            feed.classList.toggle('done', p >= 1);
            const head = r.top + r.height * p;
            const n = $$('.job', feed).filter(j => j.getBoundingClientRect().top < head - 40).length;
            feedNum.textContent = Math.max(1, n);
        }
        if (words.length) {
            const r = words[0].parentElement.getBoundingClientRect();
            const p = clamp((innerHeight * .85 - r.top) / (r.height + innerHeight * .3));
            words.forEach((w, i) => w.classList.toggle('on', i < p * words.length));
        }
        if (spied.length) {
            const hit = spied.find(([, s]) => {
                const r = s.getBoundingClientRect();
                return r.top < innerHeight * .4 && r.bottom > innerHeight * .4;
            });
            const before = current();
            spied.forEach(([a]) => a.removeAttribute('aria-current'));
            if (hit) hit[0].setAttribute('aria-current', 'location');
            if (current() !== before && !links.matches(':hover')) movePill(current());
        }
        if (tocLinks.length) {
            let active = tocLinks[0];
            tocLinks.forEach(a => {
                if (document.getElementById(a.hash.slice(1)).getBoundingClientRect().top < 160) active = a;
            });
            tocLinks.forEach(a => a.classList.toggle('on', a === active));
        }
    }
    addEventListener('scroll', () => {
        if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
    }, { passive: true });
    addEventListener('resize', () => { onScroll(); movePill(current()); });
    onScroll();

    /* Reveal on scroll */
    const io = new IntersectionObserver(entries => entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
    }), { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(el => io.observe(el));

    /* Launch price counts down from the regular price when it comes into view */
    const price = $('[data-count-to]');
    if (price && !calm) {
        const { countFrom, countTo } = price.dataset;
        const show = v => { price.textContent = '₹' + Math.round(v).toLocaleString('en-IN'); };
        new IntersectionObserver(([e], io) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            let start;
            const step = now => {
                start ??= now;
                const k = clamp((now - start) / 1400);
                show(+countFrom + (countTo - countFrom) * (1 - (1 - k) ** 4));
                if (k < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        }, { threshold: .6 }).observe(price);
    }

    /* Rotating headline word; the slot resizes so the line stays centred */
    const slot = $('.rotator');
    if (slot) slot.dataset.words.split(',').forEach(w => {
        const b = document.createElement('b');
        b.textContent = w;
        b.setAttribute('aria-hidden', 'true');
        slot.append(b);
    });
    const rot = $$('.rotator b');
    if (rot.length && !calm) {
        let i = 0;
        const fit = () => { rot[i].parentElement.style.width = rot[i].offsetWidth + 'px'; };
        document.fonts.ready.then(fit);
        addEventListener('resize', fit);
        setInterval(() => {
            rot[i].classList.remove('on');
            i = (i + 1) % rot.length;
            rot[i].classList.add('on');
            fit();
        }, 2400);
    }

    /* 3D kiosks load only when they are about to be seen; a photo stands in if 3D is unavailable */
    const viewerIO = new IntersectionObserver(entries => entries.forEach(async e => {
        if (!e.isIntersecting) return;
        const el = e.target;
        viewerIO.unobserve(el);
        try {
            const mini = el.dataset.viewer === 'mini';
            const [{ mountViewer }, { loadArt }, model] = await Promise.all([import('./kiosk3d.js'), import('./screens.js'), mini && import('./mini3d.js')]);
            await loadArt();
            if (mini) mountViewer(el, model.buildMini, model.MINI_VIEW); else mountViewer(el);
        } catch (err) {
            console.warn('3D kiosk unavailable, showing photo', err);
            const img = new Image();
            img.src = el.dataset.fallback;
            img.alt = el.dataset.alt;
            el.prepend(img);
            el.classList.add('ready', 'flat');
        }
    }), { rootMargin: '300px' });
    $$('[data-viewer]').forEach(el => viewerIO.observe(el));

    /* Pointer effects */
    if (fine && !calm) {
        $$('.card, .hero, .page-hero').forEach(el => el.addEventListener('pointermove', e => {
            const r = el.getBoundingClientRect();
            el.style.setProperty('--mx', e.clientX - r.left + 'px');
            el.style.setProperty('--my', e.clientY - r.top + 'px');
        }));

        $$('.btn').forEach(b => {
            b.addEventListener('pointermove', e => {
                const r = b.getBoundingClientRect();
                b.style.setProperty('--bx', (e.clientX - r.left - r.width / 2) * .12 + 'px');
                b.style.setProperty('--by', (e.clientY - r.top - r.height / 2) * .22 + 'px');
            });
            b.addEventListener('pointerleave', () => {
                b.style.setProperty('--bx', '0px');
                b.style.setProperty('--by', '0px');
            });
        });
    }

    /* Contact form with a simple human check */
    const form = $('#contact-form');
    if (form) {
        const msg = $('#form-msg');
        const btn = $('#contact-submit-btn');
        const label = $('#captcha-question');
        const input = $('#captcha-input');
        let answer = 0;

        const newCaptcha = () => {
            let a = Math.ceil(Math.random() * 20);
            let b = Math.ceil(Math.random() * 20);
            const plus = Math.random() < .5;
            if (!plus && b > a) [a, b] = [b, a];
            answer = plus ? a + b : a - b;
            label.textContent = `What is ${a} ${plus ? '+' : '−'} ${b}?`;
            input.value = '';
        };
        const show = (ok, html) => {
            msg.hidden = false;
            msg.className = 'form-msg full ' + (ok ? 'ok' : 'err');
            msg.innerHTML = html;
        };
        newCaptcha();

        form.addEventListener('submit', async e => {
            e.preventDefault();
            if (Number(input.value) !== answer) {
                show(false, 'Incorrect security answer. Please try the new question.');
                newCaptcha();
                return;
            }
            const original = btn.innerHTML;
            btn.textContent = 'Sending message…';
            btn.disabled = true;
            msg.hidden = true;
            try {
                const data = Object.fromEntries(new FormData(form));
                delete data['captcha-answer'];
                const res = await fetch(form.action, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify(data)
                });
                const body = await res.json();
                if (!res.ok || String(body.success) === 'false') throw new Error(body.message || res.status);
                show(true, '✓ Thank you! Your message has been sent to contact@prinkii.com.');
                form.reset();
            } catch (err) {
                show(false, 'Sorry, your message could not be sent. Please email us at <a href="mailto:contact@prinkii.com">contact@prinkii.com</a>.');
            } finally {
                newCaptcha();
                btn.innerHTML = original;
                btn.disabled = false;
            }
        });
    }
})();
