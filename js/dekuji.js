// Stránka po zaplacení: server se zeptá Stripe, jestli platba prošla (tím odejdou i e-maily), a stránka ukáže, co bude dál.
(function () {
    var hotovo = document.getElementById('hotovo');
    var id = new URLSearchParams(location.search).get('platba');
    if (!hotovo) return;
    if (!id) { location.replace('/online-koucink/'); return; }

    var od = Date.now(), pokusu = 0;
    function ukaz(stav, ucet) {
        setTimeout(function () {                    // ať nadpis neproblikne
            if (ucet) {                             // účet v aplikaci: tlačítko a jiné „Co bude dál“
                document.querySelector('[data-ucet-odkaz]').href = ucet;
                Array.prototype.forEach.call(document.querySelectorAll('[data-s-uctem]'), function (b) { b.hidden = false; });
                Array.prototype.forEach.call(document.querySelectorAll('[data-bez-uctu]'), function (b) { b.hidden = true; });
            }
            hotovo.setAttribute('data-stav', stav);
            if (stav !== 'zaplaceno') return;
            try {
                var u = JSON.parse(sessionStorage.getItem('aj-objednavka'));
                if (u && u.email) {
                    Array.prototype.forEach.call(hotovo.querySelectorAll('[data-email]'), function (kam) {
                        kam.textContent = 'na ';
                        kam.appendChild(document.createElement('strong')).textContent = u.email;
                    });
                }
                sessionStorage.removeItem('aj-objednavka');       // zaplaceno, dotazník může začít znovu od nuly
            } catch (e) {}
        }, Math.max(0, 1100 - (Date.now() - od)));
    }
    function zeptejSe() {
        pokusu++;
        fetch('/api/platba?id=' + encodeURIComponent(id)).then(function (r) { return r.json(); }).then(function (j) {
            if (j && j.stav === 'zaplaceno') return ukaz('zaplaceno', j.ucet);
            dal();
        }).catch(dal);
    }
    function dal() { if (pokusu < 4) setTimeout(zeptejSe, 2000); else ukaz('ceka'); }
    zeptejSe();
})();
