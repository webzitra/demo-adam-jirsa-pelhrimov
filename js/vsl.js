// Video Adama se zvukem na ťuknutí: úvodní video funnelu i poděkování po zaplacení (/online-koucink/dekuji/).
(function () {
    var SVG_ZVUK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    var SVG_TICHO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

    // tiše hraje s titulky (nebo čeká na snímku), tlačítko ho pustí od začátku se zvukem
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
})();
