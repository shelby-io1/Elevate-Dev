/* ElevateDev home page animations: background particle field + stat count-up. */
(function () {
    'use strict';

    function prefersReducedMotion() {
        return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    /* ---------- Background particle field ---------- */
    function initParticleField() {
        var container = document.getElementById('canvas-container');
        if (!container || prefersReducedMotion()) return;

        var canvas = document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.position = 'absolute';
        canvas.style.inset = '0';
        canvas.style.pointerEvents = 'none';
        canvas.style.opacity = '0.55';
        container.appendChild(canvas);

        var ctx = canvas.getContext('2d');
        var particles = [];
        var w = 0;
        var h = 0;
        var running = false;
        var rafId = null;
        var drawLinks = !window.matchMedia('(max-width: 767px)').matches;
        var scrollResumeTimer = null;
        var mouse = { x: null, y: null };

        window.addEventListener('mousemove', function (e) {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        }, { passive: true });
        document.addEventListener('mouseleave', function () {
            mouse.x = null;
            mouse.y = null;
        });

        function resize() {
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(h * dpr);
            canvas.style.width = w + 'px';
            canvas.style.height = h + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            spawnParticles();
        }

        function spawnParticles() {
            var count = Math.min(140, Math.max(36, Math.floor((w * h) / 13000)));
            particles = [];
            var palette = ['#10b981', '#34d399', '#06b6d4', '#67e8f9', '#2dd4bf', '#8b5cf6', '#60a5fa'];
            for (var i = 0; i < count; i++) {
                particles.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    r: 0.8 + Math.random() * 2.2,
                    vx: (Math.random() - 0.5) * 0.2,
                    vy: -(0.06 + Math.random() * 0.26),
                    tw: 0.02 + Math.random() * 0.06,
                    phase: Math.random() * Math.PI * 2,
                    color: palette[i % palette.length],
                    glow: Math.random() > 0.7
                });
            }
        }

        function draw() {
            if (!running) return;
            ctx.clearRect(0, 0, w, h);

            var now = performance.now() / 1000;
            var i, j, p, q, dx, dy, dist, alpha;

            for (i = 0; i < particles.length; i++) {
                p = particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.phase += p.tw;

                if (mouse.x !== null) {
                    dx = p.x - mouse.x;
                    dy = p.y - mouse.y;
                    dist = dx * dx + dy * dy;
                    if (dist < 200 * 200) {
                        var d = Math.sqrt(dist) || 1;
                        var force = (200 - d) / 200 * 0.45;
                        p.x += (dx / d) * force;
                        p.y += (dy / d) * force;
                    }
                }

                if (p.y < -12) { p.y = h + 12; p.x = Math.random() * w; }
                if (p.x < -12) p.x = w + 12;
                if (p.x > w + 12) p.x = -12;

                alpha = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(p.phase));
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = p.color;
                ctx.globalAlpha = alpha;
                ctx.fill();

                if (p.glow) {
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
                    ctx.fillStyle = p.color;
                    ctx.globalAlpha = alpha * 0.16;
                    ctx.fill();
                }
            }

            ctx.globalAlpha = 1;

            // Link nearby particles with faint lines (skipped on small screens for perf)
            if (drawLinks) {
                for (i = 0; i < particles.length; i++) {
                    p = particles[i];
                    for (j = i + 1; j < particles.length; j++) {
                        q = particles[j];
                        dx = p.x - q.x;
                        dy = p.y - q.y;
                        dist = dx * dx + dy * dy;
                        if (dist < 120 * 120) {
                            var f = 1 - Math.sqrt(dist) / 120;
                            ctx.beginPath();
                            ctx.moveTo(p.x, p.y);
                            ctx.lineTo(q.x, q.y);
                            ctx.strokeStyle = 'rgba(52, 211, 153, 0.12)';
                            ctx.lineWidth = 1;
                            ctx.globalAlpha = f;
                            ctx.stroke();
                        }
                    }
                }
            }

            ctx.globalAlpha = 1;
            rafId = requestAnimationFrame(draw);
        }

        function start() { if (!running) { running = true; rafId = requestAnimationFrame(draw); } }
        function stop() { running = false; if (rafId) { cancelAnimationFrame(rafId); rafId = null; } }

        // Pause the heavy canvas loop while the user scrolls, then resume shortly after,
        // so the page scrolls at full frame rate instead of fighting the canvas repaints.
        function handleScrollActivity() {
            stop();
            if (scrollResumeTimer) clearTimeout(scrollResumeTimer);
            scrollResumeTimer = setTimeout(start, 180);
        }

        window.addEventListener('resize', resize, { passive: true });
        window.addEventListener('scroll', handleScrollActivity, { passive: true });
        document.addEventListener('visibilitychange', function () {
            if (document.hidden) { stop(); } else { resize(); start(); }
        });

        resize();
        start();
    }

    /* ---------- Animated stat count-up ---------- */
    function initStatCounters() {
        var els = Array.prototype.slice.call(document.querySelectorAll('.js-stat'));
        if (!els.length) return;

        var setFinal = function (el) {
            var target = parseFloat(el.getAttribute('data-target') || '0');
            var suffix = el.getAttribute('data-suffix') || '';
            el.textContent = target.toLocaleString('en-US') + suffix;
        };

        var run = function (el) {
            var target = parseFloat(el.getAttribute('data-target') || '0');
            var suffix = el.getAttribute('data-suffix') || '';
            var dur = 1400;
            var t0 = performance.now();
            var step = function (now) {
                var p = Math.min((now - t0) / dur, 1);
                var eased = 1 - Math.pow(1 - p, 3);
                el.textContent = Math.round(target * eased).toLocaleString('en-US') + suffix;
                if (p < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        };

        if (!('IntersectionObserver' in window)) {
            els.forEach(setFinal);
            return;
        }

        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    if (prefersReducedMotion()) {
                        setFinal(entry.target);
                    } else {
                        run(entry.target);
                    }
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.4 });

        els.forEach(function (el) { io.observe(el); });
    }

    /* ---------- Admin Portal link in the Explore section ---------- */
    function initAdminFooterLink() {
        var link = '<li><a href="admin.html" target="_blank" rel="noopener" class="text-gray-400 hover:text-cyan-400 transition-colors">Admin Portal</a></li>';
        Array.prototype.forEach.call(document.querySelectorAll('footer'), function (footer) {
            var headings = footer.querySelectorAll('h4');
            Array.prototype.forEach.call(headings, function (h) {
                if ((h.textContent || '').trim() === 'Explore' && h.nextElementSibling && h.nextElementSibling.tagName === 'UL') {
                    var ul = h.nextElementSibling;
                    if (ul.querySelector('a[href="admin.html"]')) return;
                    ul.insertAdjacentHTML('beforeend', link);
                }
            });
        });
    }

    /* ---------- Pause CSS background animations while scrolling ---------- */
    function initBgScrollPause() {
        var body = document.body;
        if (!body) return;
        var resumeTimer = null;

        function pauseBackground() {
            if (prefersReducedMotion()) return;
            body.classList.add('bg-scroll-paused');
            if (resumeTimer) clearTimeout(resumeTimer);
            resumeTimer = setTimeout(function () {
                body.classList.remove('bg-scroll-paused');
            }, 180);
        }

        window.addEventListener('scroll', pauseBackground, { passive: true });
        window.addEventListener('wheel', pauseBackground, { passive: true });
        window.addEventListener('touchmove', pauseBackground, { passive: true });
    }

    function boot() {
        try { initParticleField(); } catch (e) { console.warn('[ElevateDev] particle field skipped:', e.message); }
        try { initStatCounters(); } catch (e) { console.warn('[ElevateDev] stat counters skipped:', e.message); }
        try { initBgScrollPause(); } catch (e) { console.warn('[ElevateDev] bg scroll pause skipped:', e.message); }
        try { initAdminFooterLink(); } catch (e) { console.warn('[ElevateDev] admin footer link skipped:', e.message); }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
