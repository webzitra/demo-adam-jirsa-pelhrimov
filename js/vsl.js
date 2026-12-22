// Online koučink jako funnel (prosinec 2026): nahoře video Adama (VSL), pod ním „Chci začít“ → krátký dotazník,
// po odeslání se ukáže, co se předává, pak poděkování s videem a potvrzení e-mailem (/api/potvrzeni).
(function () {
    var SVG_ZVUK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    var SVG_TICHO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

    // --- VSL: tiše hraje s titulky, „Pustit video se zvukem“ ho pustí od začátku
    var box = document.getElementById('vsl');
    var v = document.getElementById('vsl-video');
    if (box && v) {
        var zvuk = box.querySelector('.vsl-zvuk');
        var pruh = box.querySelector('.vsl-pruh span');
        var konec = box.querySelector('.vsl-konec');
        var ztlumit = box.querySelector('.vsl-ztlumit');
        var seZvukem = false;
        var ikona = function () { ztlumit.innerHTML = v.muted ? SVG_TICHO : SVG_ZVUK; };
        var pustitSeZvukem = function () {
            seZvukem = true;
            konec.hidden = true;
            zvuk.hidden = true;
            ztlumit.hidden = false;
            box.classList.add('hraje');
            v.muted = false;
            v.currentTime = 0;
            var p = v.play();
            if (p && p.catch) p.catch(function () { v.muted = true; v.play(); });
            ikona();
        };
        zvuk.addEventListener('click', pustitSeZvukem);
        box.querySelector('.vsl-znovu').addEventListener('click', pustitSeZvukem);
        v.addEventListener('click', function () {
            if (!seZvukem) return pustitSeZvukem();
            if (v.paused) v.play(); else v.pause();
        });
        ztlumit.addEventListener('click', function (e) {
            e.stopPropagation();
            v.muted = !v.muted;
            ikona();
        });
        v.addEventListener('timeupdate', function () {
            if (v.duration) pruh.style.width = (100 * v.currentTime / v.duration) + '%';
        });
        v.addEventListener('ended', function () {
            if (seZvukem) { konec.hidden = false; box.classList.remove('hraje'); }
            else { v.currentTime = 0; v.play(); }          // tichá ukázka jede dokola, dokud si ji člověk nepustí
        });
    }

    // --- po dotazníku: nejdřív se zapíšou odpovědi, pak přijde poděkování s videem
    var form = document.querySelector('.contact-form');
    var predani = document.getElementById('predani');
    var dek = document.getElementById('dekuji');
    var dv = document.getElementById('dekuji-video');
    if (!form || !predani || !dek || !dv) return;

    var pustit = dek.querySelector('.dekuji-zvuk');
    var chyba = form.querySelector('.f-chyba');
    var klidne = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    var RADEK = klidne ? 300 : 650;      // jak dlouho se zapisuje jedna odpověď
    var NADECH = klidne ? 500 : 1000;    // Adam mluví hned od první desetiny vteřiny, tak ať je nejdřív chvilku jen vidět
    var FAJFKA = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg>';
    var beh = null;                      // probíhající předání, chyba ho zruší
    var hraje = false;
    var cekej = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };

    // iPhone pustí video se zvukem jen během kliknutí: při odeslání ho na okamžik spustíme a zastavíme,
    // ať může po předání hrát i se zvukem (hlasitost 0 = jinde to necvakne, iPhone ji nemění)
    form.addEventListener('submit', function () {
        var odemceno = function () {
            if (!hraje) { dv.pause(); dv.currentTime = 0; }     // na pomalé síti se odemkne až při skutečném spuštění, to nezastavovat
            dv.volume = 1;
        };
        try {
            dv.preload = 'auto';
            dv.muted = false;
            dv.volume = 0;
            var p = dv.play();
            if (p && p.then) p.then(odemceno, odemceno);
        } catch (e) {}
    }, true);

    function vymen(pryc, sem) {          // vymění obsah okna a výšku okna přejede plynule
        var okno = form.closest('dialog');
        var pred = okno ? okno.offsetHeight : 0;
        pryc.hidden = true;
        sem.hidden = false;
        if (!okno) { sem.scrollIntoView({ behavior: klidne ? 'auto' : 'smooth', block: 'center' }); return; }
        okno.scrollTop = 0;
        var po = okno.offsetHeight;
        if (klidne || !okno.animate || Math.abs(po - pred) < 4) return;
        okno.animate([{ height: pred + 'px', overflow: 'hidden' }, { height: po + 'px', overflow: 'hidden' }],
            { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
    }
    function naNadpis(blok) {            // čtečka obrazovky přečte, co se stalo
        var h = blok.querySelector('.dekuji-titulek');
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
    }

    function radky() {                   // jen to, co člověk opravdu vyplnil
        var seznam = predani.querySelector('ul');
        var volba = function (j) { var s = form.querySelector('select[name="' + j + '"]'); return s && s.value ? s.options[s.selectedIndex].text : ''; };
        var pole = function (j) { return (form.querySelector('[name="' + j + '"]') || {}).value || ''; };
        seznam.textContent = '';
        return [['Cíl', volba('goal')], ['Zkušenosti', volba('zkusenosti')], ['Telefon', pole('phone')], ['E-mail', pole('email')]]
            .filter(function (r) { return r[1].trim(); })
            .map(function (r) {
                var li = document.createElement('li');
                li.innerHTML = '<span></span><b></b>' + FAJFKA;
                li.querySelector('span').textContent = r[0];
                li.querySelector('b').textContent = r[1].trim();
                seznam.appendChild(li);
                return li;
            });
    }

    function predej() {
        var ja = beh = { od: Date.now() };
        var odeslano = new Promise(function (ok) { ja.odeslano = ok; });
        predani.style.setProperty('--f-radek', RADEK + 'ms');
        predani.classList.remove('pryc');
        if (chyba) chyba.hidden = true;
        if (v && !v.paused) v.pause();
        var li = radky();
        vymen(form, predani);
        naNadpis(predani);
        var s = cekej(klidne ? 0 : 300);
        li.forEach(function (r, k) {
            s = s.then(function () {
                if (beh !== ja) return;
                r.classList.add('bezi');
                // poslední řádek se dokončí, až server potvrdí, že poptávka opravdu odešla
                return Promise.all([cekej(RADEK), k === li.length - 1 ? odeslano : null]);
            }).then(function () { if (beh === ja) r.classList.add('hotovo'); });
        });
        s.then(function () { return odeslano; }).then(function () { return cekej(550); }).then(function () {
            if (beh !== ja) return;
            predani.classList.add('pryc');
            return cekej(klidne ? 0 : 260).then(podekuj);
        });
    }

    function podekuj() {
        vymen(predani, dek);
        dek.classList.add('nastup');
        naNadpis(dek);
        return cekej(NADECH).then(function () {
            if (!dek.getClientRects().length) { pustit.hidden = false; return; }     // okno mezitím zavřel: nic nehraje, tlačítko počká
            pustVideo();
        });
    }
    function pustVideo() {
        hraje = true;
        pustit.hidden = true;
        dv.currentTime = 0;
        dv.volume = 1;
        dv.muted = false;
        var p = dv.play();
        if (p && p.catch) p.catch(function () {
            dv.muted = true;
            dv.play().catch(function () {});
            pustit.hidden = false;
        });
    }
    pustit.addEventListener('click', pustVideo);
    dv.addEventListener('click', function () { if (dv.paused) dv.play(); else dv.pause(); });

    form.addEventListener('lead-odesilam', predej);
    form.addEventListener('lead-chyba', function () {
        var ja = beh;
        beh = null;
        cekej(ja ? Math.max(0, 700 - (Date.now() - ja.od)) : 0).then(function () {
            vymen(predani, form);
            if (chyba) chyba.hidden = false;
        });
    });
    form.addEventListener('lead-odeslan', function (e) {
        var d = e.detail || {};
        if (!beh) predej();
        beh.odeslano();
        if (d.robot || !d.email) return;
        fetch('/api/potvrzeni', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jmeno: d.jmeno, email: d.email })
        }).then(function (r) { return r.json(); }).then(function (j) {
            if (j && j.odeslano) {
                var m = dek.querySelector('.dekuji-mail');
                m.querySelector('strong').textContent = d.email;
                m.hidden = false;
            }
        }).catch(function () {});
    });
})();
