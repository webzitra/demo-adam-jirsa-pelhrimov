(function() {
    'use strict';

    // --- Form validation helper ---
    function shakeField(el) {
        if (!el) return;
        el.focus();
        el.style.borderColor = '#f87171';
        el.style.animation = 'shake 0.4s ease';
        setTimeout(function() {
            el.style.borderColor = '';
            el.style.animation = '';
        }, 1500);
    }

    // Add shake keyframes
    if (!document.getElementById('shake-style')) {
        var style = document.createElement('style');
        style.id = 'shake-style';
        style.textContent = '@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}';
        document.head.appendChild(style);
    }

    // --- Navbar scroll ---
    var navbar = document.querySelector('.navbar');
    var navToggle = document.querySelector('.navbar-toggle');
    var navMenu = document.querySelector('.navbar-mobile');
    var navLinks = document.querySelectorAll('.nav-link');

    function updateNavbar() {
        if (!navbar) return;
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    }
    window.addEventListener('scroll', updateNavbar, { passive: true });
    updateNavbar();

    // --- Mobile menu ---
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', function() {
            var isOpen = navMenu.classList.toggle('open');
            navToggle.classList.toggle('active', isOpen);
            document.body.style.overflow = isOpen ? 'hidden' : '';
        });

        navMenu.querySelectorAll('a').forEach(function(link) {
            link.addEventListener('click', function() {
                navMenu.classList.remove('open');
                navToggle.classList.remove('active');
                document.body.style.overflow = '';
            });
        });
    }

    // --- Smooth scroll for anchor links ---
    document.querySelectorAll('a[href^="#"]').forEach(function(anchor) {
        anchor.addEventListener('click', function(e) {
            var target = document.querySelector(this.getAttribute('href'));
            if (target) {
                e.preventDefault();
                // Always close mobile menu if open
                if (navMenu && navMenu.classList.contains('open')) {
                    navMenu.classList.remove('open');
                    if (navToggle) navToggle.classList.remove('active');
                    document.body.style.overflow = '';
                }
                var offset = navbar ? navbar.offsetHeight : 0;
                var top = target.getBoundingClientRect().top + window.pageYOffset - offset;
                window.scrollTo({ top: top, behavior: 'smooth' });
            }
        });
    });

    // --- Animated counters ---
    var counters = document.querySelectorAll('[data-count]');
    var countersAnimated = new Set();

    function animateCounter(el) {
        var target = parseInt(el.getAttribute('data-count'), 10);
        var suffix = el.getAttribute('data-suffix') || '';
        var prefix = el.getAttribute('data-prefix') || '';
        var duration = 2000;
        var start = 0;
        var startTime = null;

        function easeOut(t) {
            return 1 - Math.pow(1 - t, 3);
        }

        function step(timestamp) {
            if (!startTime) startTime = timestamp;
            var progress = Math.min((timestamp - startTime) / duration, 1);
            var current = Math.floor(easeOut(progress) * target);
            el.textContent = prefix + current + suffix;
            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                el.textContent = prefix + target + suffix;
            }
        }
        requestAnimationFrame(step);
    }

    // --- Fade-in on scroll (IntersectionObserver) ---
    var fadeEls = document.querySelectorAll('.fade-in, .fade-in-left, .fade-in-right, .fade-in-stagger, .scale-in');
    var observerOptions = { threshold: 0.1, rootMargin: '0px 0px -30px 0px' };

    var observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);

                // Trigger counter animation if it has data-count
                if (entry.target.hasAttribute('data-count') && !countersAnimated.has(entry.target)) {
                    countersAnimated.add(entry.target);
                    animateCounter(entry.target);
                }

                // Trigger counters inside this element
                entry.target.querySelectorAll('[data-count]').forEach(function(counter) {
                    if (!countersAnimated.has(counter)) {
                        countersAnimated.add(counter);
                        animateCounter(counter);
                    }
                });
            }
        });
    }, observerOptions);

    fadeEls.forEach(function(el) { observer.observe(el); });
    counters.forEach(function(el) {
        if (!el.classList.contains('fade-in')) {
            observer.observe(el);
        }
    });

    // --- Scroll to top ---
    var scrollBtn = document.querySelector('.scroll-top');
    if (scrollBtn) {
        window.addEventListener('scroll', function() {
            if (window.scrollY > 600) {
                scrollBtn.classList.add('visible');
            } else {
                scrollBtn.classList.remove('visible');
            }
        }, { passive: true });

        scrollBtn.addEventListener('click', function() {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // --- Cookie banner ---
    var cookieBanner = document.getElementById('cookie-banner');
    var cookieAccept = document.getElementById('cookie-accept');
    var cookieReject = document.getElementById('cookie-reject');

    if (cookieBanner && !localStorage.getItem('cookies-accepted')) {
        setTimeout(function() {
            cookieBanner.removeAttribute('hidden');
            requestAnimationFrame(function() {
                cookieBanner.classList.add('visible');
            });
        }, 1500);
    }

    function hideCookieBanner(value) {
        localStorage.setItem('cookies-accepted', value);
        cookieBanner.classList.remove('visible');
        setTimeout(function() {
            cookieBanner.setAttribute('hidden', '');
        }, 500);
    }

    if (cookieAccept) {
        cookieAccept.addEventListener('click', function() {
            hideCookieBanner('true');
        });
    }
    if (cookieReject) {
        cookieReject.addEventListener('click', function() {
            hideCookieBanner('false');
        });
    }

    // --- Service accordion toggle ---
    var accordionHeaders = document.querySelectorAll('.service-accordion-header');
    accordionHeaders.forEach(function(header) {
        header.addEventListener('click', function() {
            var item = this.closest('.service-accordion-item');
            var body = item.querySelector('.service-accordion-body');
            var isActive = item.classList.contains('active');

            // Close all others
            document.querySelectorAll('.service-accordion-item.active').forEach(function(openItem) {
                if (openItem !== item) {
                    openItem.classList.remove('active');
                    openItem.querySelector('.service-accordion-header').setAttribute('aria-expanded', 'false');
                    var openBody = openItem.querySelector('.service-accordion-body');
                    openBody.style.maxHeight = null;
                }
            });

            // Toggle current
            if (isActive) {
                item.classList.remove('active');
                this.setAttribute('aria-expanded', 'false');
                body.style.maxHeight = null;
            } else {
                item.classList.add('active');
                this.setAttribute('aria-expanded', 'true');
                body.style.maxHeight = body.scrollHeight + 'px';
            }
        });

        // Keyboard support (Enter/Space)
        header.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.click();
            }
        });
    });

    // Initialize first accordion item
    var firstAccordion = document.querySelector('.service-accordion-item.active .service-accordion-body');
    if (firstAccordion) {
        firstAccordion.style.maxHeight = firstAccordion.scrollHeight + 'px';
    }

    // --- Contact form (WZ-LEADS: poptávka se uloží u WebZítra a přijde Adamovi e-mailem) ---
    var LEADS_URL = 'https://webzitra.cz/api/client-leads';
    var LEAD_LABELS = { name: 'Jméno', phone: 'Telefon', email: 'email', service: 'Mám zájem o', goal: 'Cíl', zkusenosti: 'Zkušenosti', kdy: 'Kdy může trénovat', message: 'Zpráva' };
    var form = document.querySelector('.contact-form');
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();

            // Validation
            var nameVal = (form.querySelector('[name="name"]') || {}).value || '';
            var emailVal = (form.querySelector('[name="email"]') || {}).value || '';
            var phoneVal = (form.querySelector('[name="phone"]') || {}).value || '';

            if (!nameVal.trim()) {
                shakeField(form.querySelector('[name="name"]'));
                return;
            }
            if (!emailVal.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
                shakeField(form.querySelector('[name="email"]'));
                return;
            }
            if (!phoneVal.trim()) {
                shakeField(form.querySelector('[name="phone"]'));
                return;
            }

            // past na roboty: skryté pole „web“ člověk nevyplní → tváříme se, že odešlo, nic neposíláme
            var hp = form.querySelector('[name="web"]');
            if (hp && hp.value) { form.dispatchEvent(new CustomEvent('lead-odeslan', { bubbles: true, detail: { jmeno: '', email: '', robot: true } })); return; }

            var btn = form.querySelector('button[type="submit"]');
            var originalText = btn ? btn.textContent : '';
            if (btn) {
                btn.textContent = 'Odesílám...';
                btn.disabled = true;
                btn.style.opacity = '0.7';
            }
            // email zůstává pod klíčem "email" — podle něj se nastaví odpověď přímo zájemci
            var payload = { siteId: 'adam-jirsa', page: location.pathname };
            var volby = {};
            form.querySelectorAll('input, select, textarea').forEach(function(field) {
                if (!field.name || field.name === 'web' || !field.value.trim()) return;
                if (field.type === 'checkbox') {   // víc zaškrtnutých hodnot (např. kdy můžeš trénovat) → jedna položka
                    if (field.checked) (volby[field.name] = volby[field.name] || []).push(field.value);
                    return;
                }
                var value = field.tagName === 'SELECT' ? field.options[field.selectedIndex].text : field.value;
                payload[LEAD_LABELS[field.name] || field.name] = value.trim().substring(0, 500);
            });
            Object.keys(volby).forEach(function(k) { payload[LEAD_LABELS[k] || k] = volby[k].join(', ').substring(0, 500); });
            form.dispatchEvent(new CustomEvent('lead-odesilam', { bubbles: true }));   // funnel mezitím ukáže, co se předává
            fetch(LEADS_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }).then(function(response) {
                return response.json().then(function(data) {
                    if (!response.ok || !data.success) throw new Error(data.error || 'Chyba při odesílání');
                });
            }).then(function() {
                // funnel (online koučink): stránka si sama ukáže poděkování a pošle potvrzení e-mailem
                form.dispatchEvent(new CustomEvent('lead-odeslan', { bubbles: true, detail: { jmeno: nameVal.trim(), email: emailVal.trim() } }));
                var videt = form.getClientRects().length > 0;   // na funnelu už je místo formuláře souhrn objednávky
                if (btn && videt) btn.textContent = 'Odesláno!';
                form.reset();
                setTimeout(function() {
                    if (btn) {
                        btn.textContent = originalText;
                        btn.disabled = false;
                        btn.style.opacity = '';
                    }
                }, videt ? 4000 : 0);
            }).catch(function() {
                form.dispatchEvent(new CustomEvent('lead-chyba', { bubbles: true }));
                if (btn) {
                    btn.textContent = '✗ Chyba, zkus to znovu';
                    btn.disabled = false;
                    btn.style.opacity = '';
                }
                setTimeout(function() {
                    if (btn) btn.textContent = originalText;
                }, 3000);
            });
        });
    }

    // --- Privacy modal ---
    var privacyModal = document.getElementById('ochrana-udaju-modal');
    if (privacyModal) {
        // Open via hash links (i odkazem z jiné stránky: /online-koucink/#ochrana-udaju)
        var openPrivacy = function() {
            privacyModal.removeAttribute('hidden');
            document.body.style.overflow = 'hidden';
            requestAnimationFrame(function() {
                privacyModal.classList.add('visible');
            });
        };
        document.querySelectorAll('a[href="#ochrana-udaju"]').forEach(function(link) {
            link.addEventListener('click', function(e) {
                e.preventDefault();
                openPrivacy();
            });
        });
        if (location.hash === '#ochrana-udaju') openPrivacy();

        // Close button
        var closeBtn = privacyModal.querySelector('.privacy-modal-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', function() {
                privacyModal.classList.remove('visible');
                document.body.style.overflow = '';
                setTimeout(function() { privacyModal.setAttribute('hidden', ''); }, 300);
            });
        }

        // Close on backdrop click
        var backdrop = privacyModal.querySelector('.privacy-modal-backdrop');
        if (backdrop) {
            backdrop.addEventListener('click', function() {
                closeBtn.click();
            });
        }

        // Close on Escape
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && !privacyModal.hasAttribute('hidden')) {
                closeBtn.click();
            }
        });
    }

    // --- Floating CTA — hide near contact section ---
    var floatingCta = document.querySelector('.floating-cta');
    var contactSection = document.getElementById('kontakt') || document.getElementById('cta');   // online koučink má formulář v #cta
    var vslHero = document.querySelector('.hero-vsl');   // u videa je tlačítko „Chci začít“ hned pod ním → plovoucí netřeba
    if (floatingCta && contactSection) {
        window.addEventListener('scroll', function() {
            var contactTop = contactSection.getBoundingClientRect().top;
            var uVidea = vslHero && vslHero.getBoundingClientRect().bottom > window.innerHeight * 0.35;
            if (contactTop < window.innerHeight * 1.2 || uVidea) {
                floatingCta.classList.add('hidden');
            } else {
                floatingCta.classList.remove('hidden');
            }
        }, { passive: true });
    }

    // --- Active nav link highlight on scroll ---
    var sections = document.querySelectorAll('section[id]');
    function highlightNav() {
        var scrollPos = window.scrollY + 100;
        sections.forEach(function(section) {
            var top = section.offsetTop;
            var height = section.offsetHeight;
            var id = section.getAttribute('id');
            var link = document.querySelector('.nav-link[href="#' + id + '"]');
            if (link) {
                if (scrollPos >= top && scrollPos < top + height) {
                    link.classList.add('active');
                } else {
                    link.classList.remove('active');
                }
            }
        });
    }
    window.addEventListener('scroll', highlightNav, { passive: true });
    highlightNav();

    // --- Testimonials slider ---
    var track = document.getElementById('testimonials-track');
    var dotsContainer = document.getElementById('testimonials-dots');
    var prevBtn = document.querySelector('.testimonials-prev');
    var nextBtn = document.querySelector('.testimonials-next');

    if (track && dotsContainer) {
        var cards = track.querySelectorAll('.testimonial-card');
        var currentSlide = 0;

        function getVisibleCount() {
            if (window.innerWidth <= 640) return 1;
            if (window.innerWidth <= 960) return 2;
            return 3;
        }

        function getTotalSlides() {
            return Math.max(1, cards.length - getVisibleCount() + 1);
        }

        function buildDots() {
            dotsContainer.innerHTML = '';
            var total = getTotalSlides();
            for (var i = 0; i < total; i++) {
                var dot = document.createElement('button');
                dot.className = 'testimonials-dot' + (i === currentSlide ? ' active' : '');
                dot.setAttribute('aria-label', 'Recenze ' + (i + 1));
                dot.dataset.index = i;
                dot.addEventListener('click', function() {
                    goToSlide(parseInt(this.dataset.index));
                });
                dotsContainer.appendChild(dot);
            }
        }

        function goToSlide(index) {
            var total = getTotalSlides();
            currentSlide = Math.max(0, Math.min(index, total - 1));
            var card = cards[0];
            var gap = parseFloat(getComputedStyle(track).gap) || 24;
            var cardWidth = card.offsetWidth + gap;
            track.style.transform = 'translateX(-' + (currentSlide * cardWidth) + 'px)';
            dotsContainer.querySelectorAll('.testimonials-dot').forEach(function(d, i) {
                d.classList.toggle('active', i === currentSlide);
            });
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', function() {
                goToSlide(currentSlide - 1);
            });
        }
        if (nextBtn) {
            nextBtn.addEventListener('click', function() {
                goToSlide(currentSlide + 1);
            });
        }

        // Touch swipe support
        var touchStartX = 0;
        var touchEndX = 0;
        track.addEventListener('touchstart', function(e) {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });
        track.addEventListener('touchend', function(e) {
            touchEndX = e.changedTouches[0].screenX;
            if (touchStartX - touchEndX > 50) goToSlide(currentSlide + 1);
            if (touchEndX - touchStartX > 50) goToSlide(currentSlide - 1);
        }, { passive: true });

        buildDots();
        window.addEventListener('resize', function() {
            buildDots();
            goToSlide(currentSlide);
        });
    }

    // --- Show more transformations ---
    var showMoreBtn = document.getElementById('show-more-transformations');
    var moreTransformations = document.getElementById('more-transformations');
    var showMoreWrap = document.getElementById('show-more-wrap');
    if (showMoreBtn && moreTransformations) {
        showMoreBtn.addEventListener('click', function() {
            moreTransformations.removeAttribute('hidden');
            showMoreWrap.style.display = 'none';
        });
    }


    // --- Typografie (Lukáš 18. 12.: „na řádku jedno slovo samo, vypadá to divně“) ---
    // 1) jednopísmenná slova (k, s, v, z, o, u, a, i) nesmí zůstat na konci řádku → pevná mezera za nimi
    // 2) poslední dvě slova nadpisu, odstavce a položky seznamu drží spolu → žádné samotné slovo na posledním řádku
    // CSS navíc dělá text-wrap: balance / pretty (style.css); tohle je jistota i pro starší prohlížeče.
    (function typografie() {
        var JEDNO = /(^|[\s\u00A0(„"])([kKsSvVzZoOuUaAiI])\s+(?=\S)/g;
        var VYNECH = /^(SCRIPT|STYLE|TEXTAREA|INPUT|OPTION|SELECT|NOSCRIPT|CODE|PRE)$/;
        var tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
            acceptNode: function (n) { return n.parentNode && VYNECH.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
        });
        var u, uzly = [];
        while ((u = tw.nextNode())) uzly.push(u);
        // tečka mezi položkami zůstane u předchozí položky (řádek nezačne „·“), číslo u svého cviku / potraviny („kladky 3×10“, „160g“)
        var MNOZSTVI = /(\S)[ \t\n]+(\d+(?:[×x][\dmax]+|\s?(?:g|ml|ks|kg)\b))/g;
        uzly.forEach(function (n) {
            var t = n.nodeValue, t2 = t.replace(JEDNO, '$1$2\u00A0').replace(JEDNO, '$1$2\u00A0')
                .replace(/[ \t\n]+·[ \t\n]+/g, '\u00A0· ').replace(MNOZSTVI, '$1\u00A0$2');
            if (t2 !== t) n.nodeValue = t2;
        });
        var BLOKY = 'h1, h2, h3, h4, p, li, label, figcaption, blockquote, summary, .vsl-sub, .vsl-note';
        document.querySelectorAll(BLOKY).forEach(function (el) {
            if (el.closest('nav, .navbar, .nav-menu, .mobile-menu, .btn, button, select')) return;
            var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), x, posledni = null;
            while ((x = w.nextNode())) if (/\S/.test(x.nodeValue) && !VYNECH.test(x.parentNode.nodeName)) posledni = x;
            if (!posledni) return;
            // konec bloku: poslední řetězec slov (spojených pevnou mezerou) u nadpisů nejvýš 2 slova (zbytek vyváží
            // text-wrap: balance), u odstavců až 4 slova, dokud nemá aspoň 14 znaků (18. 12.: „…přesně / pro tebe.“, „jak na to.“)
            var t = posledni.nodeValue, maxSlov = /^H[1-4]$/.test(el.nodeName) ? 2 : 4, m, ret, slovCh;
            for (var k = 0; k < 4; k++) {
                ret = t.replace(/\s+$/, '').match(/\S+(?:\u00A0\S+)*$/);
                if (!ret) break;
                slovCh = ret[0].split('\u00A0').length;
                if (slovCh >= maxSlov || (slovCh >= 2 && ret[0].length >= 14)) break;
                m = t.match(/^([\s\S]*\S)[ \t\n]+(\S{1,14}(?:\u00A0\S+)*\s*)$/);
                if (!m) break;
                var t2 = m[1] + '\u00A0' + m[2], ret2 = t2.replace(/\s+$/, '').match(/\S+(?:\u00A0\S+)*$/);
                if (ret2 && ret2[0].split('\u00A0').length > maxSlov) break; // spojení by přes předložku přidalo víc slov („z jiného města“)
                t = t2;
            }
            if (t !== posledni.nodeValue) posledni.nodeValue = t;
        });
    })();

})();
