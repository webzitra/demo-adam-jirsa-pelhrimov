// Po dotazníku (prosinec 2026): zapíšou se odpovědi, pak souhrn objednávky a tlačítko, které otevře platbu na Stripe.
// Okno, ve kterém se to děje, má na starosti funnel.js, server api/platba.js, poděkování po zaplacení /online-koucink/dekuji/.
(function () {
    var form = document.querySelector('.f-form');
    var predani = document.getElementById('predani');
    var obj = document.getElementById('objednavka');
    if (!form || !predani || !obj) return;

    var zaplatit = obj.querySelector('.btn');
    var napis = zaplatit.textContent;
    var zprava = obj.querySelector('.f-zprava');
    var chyba = form.querySelector('.f-chyba');
    var klidne = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    var RADEK = klidne ? 300 : 650;      // jak dlouho se zapisuje jedna odpověď
    var FAJFKA = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg>';
    var beh = null;                      // probíhající předání, chyba ho zruší
    var cekej = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
    var rekniOknu = function (co, detail) { form.dispatchEvent(new CustomEvent(co, { detail: detail })); };      // funnel.js: Zpět, měření

    // Co člověk vyplnil, si do zaplacení pamatuje jen tahle karta prohlížeče: vrátí-li se z platby, nemusí psát znovu.
    var KLIC = 'aj-objednavka';
    var POLE = ['goal', 'zkusenosti', 'name', 'phone', 'email'];
    var udaje = null;
    try { udaje = JSON.parse(sessionStorage.getItem(KLIC)); } catch (e) {}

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
        var h = blok.querySelector('.f-titulek');
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
    }

    // ---------- odpovědi se jedna po druhé zapíšou, poslední čeká, až poptávka opravdu odejde ----------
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
        var li = radky();
        vymen(form, predani);
        naNadpis(predani);
        var s = cekej(klidne ? 0 : 300);
        li.forEach(function (r, k) {
            s = s.then(function () {
                if (beh !== ja) return;
                r.classList.add('bezi');
                return Promise.all([cekej(RADEK), k === li.length - 1 ? odeslano : null]);
            }).then(function () { if (beh === ja) r.classList.add('hotovo'); });
        });
        s.then(function () { return odeslano; }).then(function () { return cekej(550); }).then(function () {
            if (beh !== ja) return;
            predani.classList.add('pryc');
            return cekej(klidne ? 0 : 260).then(function () {
                if (beh !== ja) return;
                vymen(predani, obj);
                obj.classList.add('nastup');
                naNadpis(obj);
                rekniOknu('objednavka');
            });
        });
    }

    form.addEventListener('lead-odesilam', predej);
    form.addEventListener('lead-chyba', function () {
        var ja = beh;
        beh = null;
        cekej(ja ? Math.max(0, 700 - (Date.now() - ja.od)) : 0).then(function () {
            vymen(predani, form);
            if (chyba) chyba.hidden = false;
        });
    });
    form.addEventListener('lead-odeslan', function () {              // main.js formulář hned potom vymaže
        udaje = {};
        POLE.forEach(function (j) { udaje[j] = (form.querySelector('[name="' + j + '"]') || {}).value || ''; });
        try { sessionStorage.setItem(KLIC, JSON.stringify(udaje)); } catch (e) {}
        if (!beh) predej();
        beh.odeslano();
    });

    // ---------- Zpět: opravit kontakt jde i po odeslání ----------
    form.addEventListener('zpet-na-dotaznik', function () {
        POLE.forEach(function (j) { var p = form.querySelector('[name="' + j + '"]'); if (p && udaje) p.value = udaje[j] || ''; });
        beh = null;
        rekni('');
        vymen(obj, form);
    });
    document.addEventListener('submit', function (e) {              // vrátil se a nic nezměnil: poptávka podruhé neodchází
        if (e.target !== form || !udaje) return;
        var stejne = POLE.every(function (j) { return ((form.querySelector('[name="' + j + '"]') || {}).value || '') === (udaje[j] || ''); });
        if (!stejne) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        vymen(form, obj);
        naNadpis(obj);
        rekniOknu('objednavka');
    }, true);

    // ---------- platba ----------
    function popisek(jmeno) {            // „hubnout“ → „Zhubnout“; „Něco jiného“ Adamovi nic neřekne
        var s = form.querySelector('select[name="' + jmeno + '"]');
        var o = s && Array.prototype.filter.call(s.options, function (x) { return x.value && x.value === udaje[jmeno] && x.value !== 'jiny-cil'; })[0];
        return o ? o.text : '';
    }
    function rekni(text) { zprava.textContent = text; zprava.hidden = !text; }
    function tlacitko(ceka) {
        zaplatit.disabled = ceka;
        zaplatit.textContent = ceka ? 'Otevírám platbu…' : napis;
    }
    zaplatit.addEventListener('click', function () {
        if (!udaje) return;
        tlacitko(true);
        rekni('');
        rekniOknu('platba', 'otevrena');
        fetch('/api/platba', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jmeno: udaje.name, email: udaje.email, telefon: udaje.phone, cil: popisek('goal'), uroven: popisek('zkusenosti') })
        }).then(function (r) { return r.json(); }).then(function (j) {
            if (!j || !j.url) throw new Error('bez adresy');
            location.href = j.url;
        }).catch(function () {
            tlacitko(false);
            rekni('Platba se teď neotevřela. Zkus to prosím ještě jednou. Kontakt na tebe mám, takže kdyby to nešlo, ozvu se ti sám.');
            rekniOknu('platba', 'chyba');
        });
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) tlacitko(false); });      // tlačítko Zpět v prohlížeči

    // ---------- kdo už dotazník vyplnil a nezaplatil, pokračuje rovnou platbou ----------
    if (udaje && udaje.email) {
        form.hidden = true;
        obj.hidden = false;
        if (/[?&]platba=zpet\b/.test(location.search)) rekni('Platba neproběhla, nic se ti nestrhlo.');
    }
})();
