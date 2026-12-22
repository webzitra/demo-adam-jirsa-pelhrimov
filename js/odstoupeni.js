// Odstoupení od smlouvy: odešle prohlášení (api/odstoupeni.js) a hned ukáže, co bylo přijato, s datem a časem.
(function () {
    var form = document.querySelector('.f-odstoupeni'), prijato = document.querySelector('.f-prijato');
    if (!form || !prijato) return;
    var chyba = form.querySelector('.f-chyba'), btn = form.querySelector('button'), napis = btn.textContent;

    function rekni(text, pole) {
        chyba.textContent = text;
        chyba.hidden = !text;
        var p = pole && form.elements[pole];
        if (p) { p.setAttribute('aria-invalid', 'true'); p.focus(); }
    }
    form.addEventListener('input', function (e) { e.target.removeAttribute('aria-invalid'); });
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        var data = {};
        new FormData(form).forEach(function (v, k) { data[k] = v; });
        rekni('');
        btn.disabled = true;
        btn.textContent = 'Odesílám…';
        fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
            .then(function (r) { return r.json(); })
            .then(function (j) {
                if (!j.ok) return rekni(j.chyba || 'Nepovedlo se to odeslat. Zkus to prosím znovu.', j.pole);
                var pre = prijato.querySelector('pre');
                pre.textContent = j.obsah + '\nOdesláno: ' + j.cas;
                pre.innerHTML = pre.innerHTML.replace(/AJ-\d{6}-[0-9A-F]{6}/g, '<span>$&</span>');     // číslo objednávky se nezalomí
                prijato.querySelector('[data-potvrzeno]').hidden = !j.potvrzeno;
                prijato.querySelector('[data-nepotvrzeno]').hidden = !!j.potvrzeno;
                form.hidden = true;
                prijato.hidden = false;
                prijato.focus();
            })
            .catch(function () { rekni('Nepovedlo se to odeslat. Zkus to prosím znovu, nebo mi napiš na jirsafitness@gmail.com.'); })
            .then(function () { btn.disabled = false; btn.textContent = napis; });
    });
})();
