// Funnel online koučinku (prosinec 2026): dotazník po jedné otázce v okně, křivka váhy, telefon s týdnem
// a měření bez cookies. Formulář odesílá main.js, co je po něm (souhrn a platba), má na starosti objednavka.js.
(function () {
    var $ = function (s, k) { return (k || document).querySelector(s); };
    var $$ = function (s, k) { return Array.prototype.slice.call((k || document).querySelectorAll(s)); };
    var klidne = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- měření: nic se neukládá do telefonu, jen počty (návštěva, klik, krok dotazníku) ----------
    var mer = (function () {
        if (!/(^|\.)adamjirsa\.cz$/.test(location.hostname) || !navigator.sendBeacon) return function () {};
        var q = new URLSearchParams(location.search);
        var ref = '';
        try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
        if (ref === location.hostname) ref = '';
        var zdroj = q.get('utm_source') ? q.get('utm_source') + (q.get('utm_medium') ? '/' + q.get('utm_medium') : '')
            : q.get('fbclid') ? 'meta-ad' : ref || 'direct';
        var sid = Math.random().toString(36).slice(2) + Date.now().toString(36);   // platí jen do zavření stránky
        var bylo = {};
        return function (typ, co) {
            if (co) { if (bylo[typ + co]) return; bylo[typ + co] = 1; }            // každou věc jen jednou za návštěvu
            navigator.sendBeacon('https://webzitra.cz/api/client-analytics', JSON.stringify({
                s: 'adam-jirsa', p: location.pathname, r: ref || 'direct', sid: sid, src: zdroj, t: typ, l: co,
                d: innerWidth < 768 ? 'm' : innerWidth < 1100 ? 't' : 'd'
            }));
        };
    })();
    mer('pageview');

    // ---------- co je vidět, to se spustí jednou ----------
    function azUvidi(el, prah, fn) {
        if (!el) return;
        if (!('IntersectionObserver' in window)) return fn(el);
        var o = new IntersectionObserver(function (z) {
            z.forEach(function (e) { if (e.isIntersecting) { o.unobserve(e.target); fn(e.target); } });
        }, typeof prah === 'string' ? { rootMargin: prah } : { threshold: prah });
        o.observe(el);
    }
    $$('main > section[id]').forEach(function (s) {
        azUvidi(s, '-40% 0px -40% 0px', function () { mer('section', s.id); });
    });

    // ---------- video: kolik lidí ho pustí a kam se dostanou ----------
    var v = $('#vsl-video');
    if (v) {
        $$('.vsl-zvuk, .vsl-znovu', $('#vsl')).forEach(function (b) { b.addEventListener('click', function () { mer('click', 'video-zvuk'); }); });
        v.addEventListener('timeupdate', function () {
            if (v.muted || !v.duration) return;
            [25, 50, 75].forEach(function (p) { if (100 * v.currentTime / v.duration >= p) mer('click', 'video-' + p); });
        });
        v.addEventListener('ended', function () { if (!v.muted) mer('click', 'video-konec'); });
    }

    // ---------- po zaplacení: kolik lidí jde rovnou založit účet ----------
    var ucet = $('[data-ucet-odkaz]');
    if (ucet) ucet.addEventListener('click', function () { mer('click', 'zalozit-ucet'); });

    // ---------- Milošova váha: čára se dokreslí a číslo skáče po skutečných měřeních ----------
    $$('[data-krivka]').forEach(function (k) {
        if (klidne) return;
        var opona = $('.f-krivka-opona', k), body = $$('.f-bod', k), kg = $('[data-krivka-kg]', k), den = $('[data-krivka-den]', k);
        var ukaz = function (b) { b.classList.add('je'); b.style.opacity = 1; b.style.transform = 'none'; kg.textContent = b.dataset.kg; den.textContent = b.dataset.den; };
        k.classList.add('ceka');
        opona.setAttribute('width', 0);
        kg.textContent = body[0].dataset.kg; den.textContent = body[0].dataset.den;
        azUvidi(k, 0.55, function () {
            var t0 = null, DOBA = 2600;
            requestAnimationFrame(function krok(t) {
                if (t0 === null) t0 = t;
                var p = Math.min(1, (t - t0) / DOBA), x = p * 556;
                opona.setAttribute('width', x);
                body.forEach(function (b) { if (!b.classList.contains('je') && x >= +b.dataset.x) ukaz(b); });
                if (p < 1) requestAnimationFrame(krok);
            });
        });
    });

    // ---------- recenze v telefonu: celé znění na ťuknutí ----------
    $$('.f-rec-vic').forEach(function (b) {
        b.addEventListener('click', function () {
            var r = b.closest('.f-rec'), cela = $('blockquote', r);
            r.classList.add('cela');
            b.setAttribute('aria-expanded', 'true');
            cela.tabIndex = -1; cela.focus({ preventScroll: true });      // čtečka pokračuje v celém znění
            mer('click', 'recenze-cela');
        });
    });

    // ---------- měsíc: dny se vybarví jeden po druhém ----------
    $$('[data-mesice]').forEach(function (m) {
        if (klidne) return;
        m.classList.add('ceka');
        azUvidi(m, 0.4, function () { m.classList.remove('ceka'); });
    });

    // ---------- tvůj týden: na počítači projede kroky jednou sám, v mobilu se řídí posunem; ťuknutím si je člověk vybírá ----------
    $$('[data-tyden]').forEach(function (t) {
        var kroky = $$('.f-tyden-krok', t), obr = $$('.f-telefon img', t), i = 0, hodiny = [], DOBA = 4200;
        var ukaz = function (jmeno) { obr.forEach(function (o) { o.classList.toggle('je', o.dataset.obr === jmeno); }); };
        var uklid = function () { hodiny.forEach(clearTimeout); hodiny = []; };
        var nastav = function (n) {
            i = n;
            kroky.forEach(function (b, k) { b.setAttribute('aria-pressed', k === n ? 'true' : 'false'); });
            ukaz(String(n));
            if (n === 1 && !klidne) ['1b', '1c'].forEach(function (d, k) { hodiny.push(setTimeout(function () { ukaz(d); }, 1100 * (k + 1))); });
        };
        var dal = function () {
            uklid();
            nastav(i);
            hodiny.push(setTimeout(function () {
                if (i + 1 < kroky.length) { i++; dal(); } else { t.classList.remove('hraje'); }
            }, DOBA));
        };
        var stop = function () { uklid(); t.classList.remove('hraje'); };
        t.style.setProperty('--f-doba', DOBA + 'ms');
        kroky.forEach(function (b, k) { b.addEventListener('click', function () { stop(); nastav(k); mer('click', 'tyden-' + (k + 1)); }); });
        t.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) stop(); });
        if (window.matchMedia && matchMedia('(max-width: 860px)').matches && 'IntersectionObserver' in window) {
            // v telefonu ukázka drží nahoře a mění se podle kroku, který je právě pod ní
            var linka = new IntersectionObserver(function (z) {
                z.forEach(function (e) {
                    var k = kroky.indexOf(e.target);
                    if (e.isIntersecting && k !== i) { uklid(); nastav(k); }
                });
            }, { rootMargin: '-60% 0px -39% 0px' });
            kroky.forEach(function (b) { linka.observe(b); });
        } else if (!klidne) {
            azUvidi(t, 0.35, function () { t.classList.add('hraje'); dal(); });
        }
    });

    // ---------- plovoucí tlačítko ustoupí, když je vidět stejné tlačítko na stránce ----------
    if ('IntersectionObserver' in window) {
        var videt = [];
        var hlidac = new IntersectionObserver(function (z) {
            z.forEach(function (e) {
                videt = videt.filter(function (x) { return x !== e.target; });
                if (e.isIntersecting) videt.push(e.target);
            });
            document.body.classList.toggle('f-ma-tlacitko', videt.length > 0);
        }, { rootMargin: '0px 0px 40px 0px' });
        $$('.f-akce .btn, .f-cenovka .btn').forEach(function (b) { hlidac.observe(b); });
    }

    // ---------- dotazník po jedné otázce ----------
    var obsah = $('#dotaznik-obsah'), form = $('.f-form'), prvni = $('.f-prvni-otazka');
    if (!obsah || !form || typeof HTMLDialogElement !== 'function' || !HTMLDialogElement.prototype.showModal) return;   // starý prohlížeč: formulář zůstane na stránce

    var okno = document.createElement('dialog');
    okno.className = 'f-okno';
    okno.setAttribute('aria-label', 'Dotazník');
    okno.innerHTML = '<div class="f-lista"><button type="button" class="f-zpet" hidden>Zpět</button><div class="f-postup" aria-hidden="true"></div>'
        + '<button type="button" class="f-zavrit">Zavřít</button></div><div class="f-okno-obsah"></div>';
    document.body.appendChild(okno);
    $('.f-okno-obsah', okno).appendChild(obsah);

    var otazky = $$('.f-otazka', form), zpet = $('.f-zpet', okno), postup = $('.f-postup', okno), n = 0;
    var objednavka = $('#objednavka');                               // po odeslání je v okně místo dotazníku
    otazky.forEach(function () { postup.appendChild(document.createElement('i')); });

    // po výběru cíle ukážeme člověka se stejným cílem
    var DUKAZY = {
        'hubnout': ['milos-po', 'Miloš přišel se stejným cílem a shodil 40 kilo.'],
        'nabrat-svaly': ['julca-po', 'Julča za rok přibrala 2 kila a zpevnila postavu.']
    };
    var dukaz = document.createElement('p');
    dukaz.className = 'f-dukaz'; dukaz.hidden = true;

    function krok(kam, tise) {
        n = Math.max(0, Math.min(otazky.length - 1, kam));
        otazky.forEach(function (f, k) { f.classList.toggle('je', k === n); });
        $$('i', postup).forEach(function (c, k) { c.classList.toggle('je', k <= n); });
        zpet.hidden = n === 0;
        okno.scrollTop = 0;
        mer('click', 'dotaznik-' + otazky[n].dataset.krok);
        if (tise) return;
        var nadpis = $('legend', otazky[n]);
        nadpis.tabIndex = -1;
        nadpis.focus({ preventScroll: true });     // čtečka přečte otázku, klávesnice na telefonu nevyskočí
    }

    function volbyZeSelectu(sel, kliknuto) {
        var d = document.createElement('div');
        d.className = 'f-volby';
        $$('option', sel).forEach(function (o) {
            if (!o.value) return;
            var b = document.createElement('button');
            b.type = 'button'; b.className = 'f-volba'; b.textContent = o.textContent; b.dataset.hodnota = o.value;
            b.setAttribute('aria-pressed', 'false');
            b.addEventListener('click', function () { kliknuto(o.value); });
            d.appendChild(b);
        });
        return d;
    }
    function vyber(sel, hodnota) {
        sel.value = hodnota;
        $$('.f-volba', sel.parentNode).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.hodnota === hodnota ? 'true' : 'false'); });
        if (sel.name === 'goal') {
            var d = DUKAZY[hodnota];
            dukaz.hidden = !d;
            if (d) { dukaz.innerHTML = '<img src="../img/funnel/' + d[0] + '.webp" alt=""><span></span>'; $('span', dukaz).textContent = d[1]; }
        }
    }
    otazky.forEach(function (f, k) {
        var sel = $('select', f);
        if (!sel) return;
        f.appendChild(volbyZeSelectu(sel, function (h) { vyber(sel, h); setTimeout(function () { krok(k + 1); }, 160); }));
        if (sel.name === 'zkusenosti') f.appendChild(dukaz);
    });

    // první otázka je rovnou na stránce, ťuknutí otevře okno na druhé
    var cil = $('#goal');
    if (prvni && cil) {
        prvni.appendChild(volbyZeSelectu(cil, function (h) { vyber(cil, h); otevri('posledni-otazka', 1); }));
        prvni.hidden = false;
    }

    var odkudFokus = null;
    function otevri(odkud, kam) {
        if (okno.open) return;
        odkudFokus = document.activeElement;
        if (v && !v.paused) v.pause();
        okno.showModal();
        document.documentElement.classList.add('f-zamek');
        if (!(history.state && history.state.dotaznik)) history.pushState({ dotaznik: 1 }, '');      // tlačítko Zpět v telefonu zavře okno, ne stránku
        mer('click', 'otevreno-' + odkud);
        if (!form.hidden) return krok(kam === undefined ? n : kam);
        var nadpis = $$('.f-titulek', okno).filter(function (h) { return h.offsetParent; })[0];
        if (nadpis) { nadpis.tabIndex = -1; nadpis.focus({ preventScroll: true }); }
    }
    okno.addEventListener('close', function () {
        document.documentElement.classList.remove('f-zamek');
        if (history.state && history.state.dotaznik) history.back();
        if (odkudFokus && odkudFokus.focus) odkudFokus.focus({ preventScroll: true });
    });
    window.addEventListener('popstate', function () { if (okno.open) okno.close(); });
    $('.f-zavrit', okno).addEventListener('click', function () { okno.close(); });
    zpet.addEventListener('click', function () {
        if (!form.hidden) return krok(n - 1);
        form.dispatchEvent(new CustomEvent('zpet-na-dotaznik'));      // ze souhrnu zpátky ke kontaktu, vyplněné zůstane
        $$('select', form).forEach(function (s) { if (s.value) vyber(s, s.value); });
        krok(otazky.length - 1);
    });
    okno.addEventListener('mousedown', function (e) { if (e.target === okno) okno.close(); });      // klik vedle okna

    // ochrana údajů se musí otevřít nad oknem, Esc pak zavře jen ji
    var soukromi = $('#ochrana-udaju-modal');
    function soukromiOtevrene() { return soukromi && soukromi.classList.contains('visible'); }
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || !okno.open || !soukromiOtevrene()) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        $('.privacy-modal-close', soukromi).click();
    }, true);
    okno.addEventListener('cancel', function (e) {                    // gesto Zpět na Androidu
        if (soukromiOtevrene()) { e.preventDefault(); $('.privacy-modal-close', soukromi).click(); }
    });

    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a');
        if (!a) return;
        if (a.getAttribute('href') === '#ochrana-udaju' && soukromi) return void (okno.open ? okno : document.body).appendChild(soukromi);
        if (a.getAttribute('href') !== '#cta') return;
        e.preventDefault();
        e.stopPropagation();                                          // main.js by jinak odroloval na konec stránky
        otevri(a.dataset.odkud || 'konec-videa');
    }, true);

    function vsechnyKroky() { $$('i', postup).forEach(function (c) { c.classList.add('je'); }); }
    form.addEventListener('lead-odesilam', function () { zpet.hidden = true; });
    form.addEventListener('lead-chyba', function () { zpet.hidden = n === 0; });
    form.addEventListener('lead-odeslan', function () { zpet.hidden = true; vsechnyKroky(); mer('click', 'dotaznik-odeslan'); });
    form.addEventListener('objednavka', function () { zpet.hidden = false; mer('click', 'objednavka'); });
    form.addEventListener('platba', function (e) { mer('click', 'platba-' + e.detail); });

    // vyplněný dotazník bez platby: okno čeká na souhrnu, po návratu ze Stripe se samo otevře
    if (objednavka && !objednavka.hidden) {
        zpet.hidden = false;
        vsechnyKroky();
        var zPlatby = /[?&]platba=zpet\b/.test(location.search);
        if (zPlatby) history.replaceState(null, '', location.pathname);
        if (zPlatby || (history.state && history.state.dotaznik)) otevri('zpet-z-platby');
    }
    if (location.hash === '#dotaznik') otevri('primy-odkaz');
})();
