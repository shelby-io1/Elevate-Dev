/* ============================================================
   ElevateDev Admin Portal
   Login-gated dashboard for managing internship tracks and
   training courses. Talks to /api/admin/* (admin-only routes).
   ============================================================ */
(function () {
    'use strict';

    const state = {
        user: null,
        profile: null,
        tracks: [],
        courses: [],
        pages: {},
        verifications: [],
        verifFilter: { search: '', status: '' },
        editingCertId: null,
        users: [],
        userFilter: { search: '', role: '', status: '' },
        applications: [],
        appFilter: '',
        homeDraft: null,
        chat: {
            guests: [],
            interns: [],
            filter: 'all',
            search: '',
            active: null, // { kind: 'guest'|'intern', id: email|internId, label, meta }
            pollTimer: null,
        },
        editing: null,   // { type: 'track'|'course', id: number|null }
    };

    const IMAGE_SUGGESTIONS = [
        'images/img-ai.webp', 'images/img-avatar1.webp', 'images/img-avatar2.webp', 'images/img-avatar3.webp',
        'images/img-community.webp', 'images/img-cybersecurity.webp', 'images/img-dataanalytics.webp',
        'images/img-datascience.webp', 'images/img-fullstack.webp', 'images/img-java.webp',
        'images/img-ml.webp', 'images/img-python.webp', 'images/img-testimonial1.webp',
        'images/img-testimonial2.webp', 'images/img-testimonial3.webp', 'images/img-testimonial4.webp',
        'images/certificate.webp', 'images/mentorwebsite.webp', 'images/outcomeswebsite.webp',
        'images/realprojectwebsite.webp', 'images/placeholder.svg', ''
    ];

    const TRACK_CATEGORIES = ['AI & Data', 'Software & Cloud', 'Design & Business', 'Emerging Tech', 'General'];
    const COURSE_CATEGORIES = ['Data & AI Training', 'Engineering & Cloud Training', 'Design & Product Training', 'Emerging & Leadership Training', 'General'];

    /* ---------- helpers ---------- */
    function $(id) { return document.getElementById(id); }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    async function api(path, options) {
        const res = await fetch(path, Object.assign({ credentials: 'same-origin', cache: 'no-store' }, options));
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(body.error || ('Request failed (' + res.status + ')'));
            err.status = res.status;
            throw err;
        }
        return body;
    }

    let toastTimer = null;
    function toast(message, isError) {
        const el = $('admin-toast');
        if (!el) return;
        el.textContent = message;
        el.classList.remove('hidden');
        el.classList.toggle('error', Boolean(isError));
        el.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
    }

    /* ---------- views ---------- */
    function showView(name) {
        ['admin-login-view', 'admin-forbidden-view', 'admin-dashboard-view'].forEach((id) => {
            $(id).classList.toggle('hidden', id !== name);
        });
        const isDash = name === 'admin-dashboard-view';
        const isLogin = name === 'admin-login-view';
        document.documentElement.classList.toggle('admin-login-locked', isLogin);
        document.body.classList.toggle('admin-login-locked', isLogin);
        if ($('admin-footer')) $('admin-footer').classList.toggle('hidden', !isDash);
        if ($('admin-brand-badge')) $('admin-brand-badge').classList.toggle('hidden', !isDash);
        if ($('admin-top-nav')) $('admin-top-nav').classList.toggle('hidden', !isDash);
        if ($('admin-session-bar')) $('admin-session-bar').classList.toggle('hidden', !isDash);
        if ($('public-top-nav')) $('public-top-nav').classList.toggle('hidden', isDash);
        if ($('public-mobile-toggle')) $('public-mobile-toggle').classList.toggle('hidden', isDash);
        if (isDash && $('public-mobile-menu')) $('public-mobile-menu').classList.add('hidden');
    }

    function updateProfileHeader(user) {
        if (!user) return;
        const name = (user.full_name || user.name || 'Admin').trim();
        const email = user.email || '';
        const initials = name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0].toUpperCase())
            .join('') || 'A';
        if ($('admin-avatar-initials')) $('admin-avatar-initials').textContent = initials;
        if ($('admin-user-name')) $('admin-user-name').textContent = name;
        if ($('admin-user-label')) $('admin-user-label').textContent = email;
    }

    /* ---------- auth ---------- */
    async function checkAuth() {
        const bar = $('admin-session-bar');
        try {
            const body = await api('/api/auth/me?scope=admin');
            if (body.user && body.user.role === 'admin') {
                state.user = body.user;
                showView('admin-dashboard-view');
                bar.classList.remove('hidden');
                if ($('admin-top-nav')) $('admin-top-nav').classList.remove('hidden');
                updateProfileHeader(body.user);
                loadDashboard();
                return;
            }
            showView('admin-forbidden-view');
        } catch (err) {
            if (err.status === 401) {
                showView('admin-login-view');
            } else {
                showView('admin-forbidden-view');
            }
        }
    }

    async function handleSignout() {
        try {
            await api('/api/auth/signout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ scope: 'admin' }),
            });
        } catch (e) { /* ignore */ }
        window.location.reload();
    }

    function bindLoginForm() {
        $('admin-login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = $('admin-email').value.trim();
            const password = $('admin-password').value;
            const errEl = $('admin-form-error');
            const btn = $('admin-login-btn');

            errEl.classList.add('hidden');
            btn.disabled = true;
            btn.textContent = 'Signing in...';

            try {
                const body = await api('/api/auth/signin', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password, scope: 'admin' }),
                });
                if (!body.user || body.user.role !== 'admin') {
                    try {
                        await api('/api/auth/signout', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ scope: 'admin' }),
                        });
                    } catch (e) { /* ignore */ }
                    errEl.textContent = 'This account does not have admin permissions.';
                    errEl.classList.remove('hidden');
                    return;
                }
                await checkAuth();
            } catch (err) {
                errEl.textContent = err.message || 'Sign in failed.';
                errEl.classList.remove('hidden');
            } finally {
                btn.disabled = false;
                btn.textContent = 'Sign In';
            }
        });
    }

    /* ---------- tabs & site settings dropdown ---------- */
    const PAGE_LABELS = {
        home: 'Home Page',
        about: 'About Us',
        team: 'Our Team',
        contact: 'Contact Us',
        privacy: 'Privacy Policy',
        payment: 'Payment Details',
    };

    function closeSettingsMenu() {
        const menu = $('admin-settings-menu');
        const trigger = $('admin-settings-trigger');
        if (menu) menu.classList.add('hidden');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
    }

    function closeMobileNav() {
        const menu = $('admin-mobile-menu');
        const btn = $('admin-mobile-toggle');
        if (menu) {
            menu.classList.add('hidden');
            menu.classList.remove('is-open');
        }
        if (btn) {
            btn.classList.remove('is-open');
            btn.setAttribute('aria-expanded', 'false');
        }
    }

    function activateMainTab(name) {
        document.querySelectorAll('.admin-tab').forEach((t) => {
            const active = t.getAttribute('data-tab') === name;
            t.classList.toggle('active', active);
            t.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        const settingsTrigger = $('admin-settings-trigger');
        if (settingsTrigger) settingsTrigger.classList.toggle('active', name === 'pages');
        if (name !== 'pages') {
            document.querySelectorAll('.admin-settings-item').forEach((item) => {
                item.classList.remove('active');
            });
        }
        document.querySelectorAll('.admin-panel').forEach((p) => {
            p.classList.toggle('active', p.id === 'tab-' + name);
        });
        if (name === 'chat') {
            loadChatThreads();
            startChatPolling();
        } else {
            stopChatPolling();
        }
    }

    function activateSitePage(slug) {
        activateMainTab('pages');
        document.querySelectorAll('.admin-settings-item').forEach((item) => {
            item.classList.toggle('active', item.getAttribute('data-page-tab') === slug);
        });
        document.querySelectorAll('.admin-subpanel').forEach((p) => {
            p.classList.toggle('active', p.id === 'page-panel-' + slug);
        });
        const heading = $('site-settings-heading');
        if (heading) heading.textContent = 'Site Settings — ' + (PAGE_LABELS[slug] || slug);
        closeSettingsMenu();
        closeProfileMenu();
        closeMobileNav();
    }

    function bindTabs() {
        document.querySelectorAll('.admin-tab').forEach((tab) => {
            tab.addEventListener('click', () => {
                activateMainTab(tab.getAttribute('data-tab'));
                closeSettingsMenu();
                closeProfileMenu();
                closeMobileNav();
            });
        });

        const settingsTrigger = $('admin-settings-trigger');
        const settingsMenu = $('admin-settings-menu');
        if (settingsTrigger && settingsMenu) {
            settingsTrigger.addEventListener('click', (e) => {
                e.stopPropagation();
                closeProfileMenu();
                const isHidden = settingsMenu.classList.contains('hidden');
                settingsMenu.classList.toggle('hidden', !isHidden);
                settingsTrigger.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
            });
            document.addEventListener('click', (e) => {
                if (!settingsMenu.classList.contains('hidden') && !settingsMenu.contains(e.target) && !settingsTrigger.contains(e.target)) {
                    closeSettingsMenu();
                }
            });
        }

        document.querySelectorAll('.admin-settings-item').forEach((item) => {
            item.addEventListener('click', () => {
                activateSitePage(item.getAttribute('data-page-tab'));
            });
        });

        const pubMobileBtn = $('public-mobile-toggle');
        const pubMobileMenu = $('public-mobile-menu');
        if (pubMobileBtn && pubMobileMenu) {
            pubMobileBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = pubMobileMenu.classList.contains('is-open') && !pubMobileMenu.classList.contains('hidden');
                if (isOpen) {
                    pubMobileMenu.classList.add('hidden');
                    pubMobileMenu.classList.remove('is-open');
                    pubMobileBtn.classList.remove('is-open');
                    pubMobileBtn.setAttribute('aria-expanded', 'false');
                } else {
                    pubMobileMenu.classList.remove('hidden');
                    requestAnimationFrame(() => pubMobileMenu.classList.add('is-open'));
                    pubMobileBtn.classList.add('is-open');
                    pubMobileBtn.setAttribute('aria-expanded', 'true');
                }
            });
        }

        const mobileBtn = $('admin-mobile-toggle');
        const mobileMenu = $('admin-mobile-menu');
        if (mobileBtn && mobileMenu) {
            mobileBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = mobileMenu.classList.contains('is-open') && !mobileMenu.classList.contains('hidden');
                if (isOpen) {
                    closeMobileNav();
                } else {
                    mobileMenu.classList.remove('hidden');
                    requestAnimationFrame(() => mobileMenu.classList.add('is-open'));
                    mobileBtn.classList.add('is-open');
                    mobileBtn.setAttribute('aria-expanded', 'true');
                }
            });
        }
    }

    /* ---------- dashboard ---------- */
    function renderTrendChart(days) {
        const box = $('dash-trend-chart');
        if (!box) return;
        const rows = Array.isArray(days) && days.length ? days : [];
        if (!rows.length) {
            box.innerHTML = '<div class="dash-empty">No activity data yet.</div>';
            return;
        }
        const W = 560, H = 200, padL = 32, padR = 16, padT = 16, padB = 28;
        const plotW = W - padL - padR;
        const plotH = H - padT - padB;
        const maxVal = Math.max(4, ...rows.map((r) => Math.max(r.signups || 0, r.apps || 0)));

        const xAt = (i) => padL + (rows.length === 1 ? plotW / 2 : (i / (rows.length - 1)) * plotW);
        const yAt = (v) => padT + plotH - (v / maxVal) * plotH;

        const makePath = (key) => rows.map((r, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(r[key] || 0).toFixed(1)}`).join(' ');
        const makeArea = (key) => `${makePath(key)} L ${xAt(rows.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xAt(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

        const gridLines = [0, 0.5, 1].map((f) => {
            const y = padT + plotH * (1 - f);
            const label = Math.round(maxVal * f);
            return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(51,65,85,0.45)" stroke-dasharray="3 3" />` +
                   `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" fill="#64748b" font-size="10" text-anchor="end">${label}</text>`;
        }).join('');

        const xLabels = rows.map((r, i) =>
            `<text x="${xAt(i).toFixed(1)}" y="${H - 6}" fill="#94a3b8" font-size="10" text-anchor="middle">${escapeHtml(r.label)}</text>`
        ).join('');

        const dots = (key, color) => rows.map((r, i) =>
            `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(r[key] || 0).toFixed(1)}" r="3.5" fill="${color}" stroke="#0f172a" stroke-width="1.5"><title>${escapeHtml(r.label)}: ${r[key] || 0}</title></circle>`
        ).join('');

        box.innerHTML = `
            <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="7-day signups and applications trend">
                <defs>
                    <linearGradient id="gradCyan" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.32" />
                        <stop offset="100%" stop-color="#22d3ee" stop-opacity="0" />
                    </linearGradient>
                    <linearGradient id="gradEmerald" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#34d399" stop-opacity="0.28" />
                        <stop offset="100%" stop-color="#34d399" stop-opacity="0" />
                    </linearGradient>
                </defs>
                ${gridLines}
                <path d="${makeArea('signups')}" fill="url(#gradCyan)" />
                <path d="${makeArea('apps')}" fill="url(#gradEmerald)" />
                <path d="${makePath('signups')}" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linejoin="round" />
                <path d="${makePath('apps')}" fill="none" stroke="#34d399" stroke-width="2.2" stroke-linejoin="round" />
                ${dots('signups', '#22d3ee')}
                ${dots('apps', '#34d399')}
                ${xLabels}
            </svg>
        `;
    }

    function renderStatusDonut(d) {
        const box = $('dash-status-donut');
        if (!box) return;
        const approved = d.approvedApplications || 0;
        const pending = d.pendingApplications || 0;
        const rejected = d.rejectedApplications || 0;
        const total = approved + pending + rejected;
        const r = 52;
        const C = 2 * Math.PI * r;

        let segs = '';
        if (total > 0) {
            let offset = 0;
            [
                { val: approved, color: '#34d399' },
                { val: pending, color: '#fbbf24' },
                { val: rejected, color: '#fb7185' },
            ].forEach((s) => {
                if (!s.val) return;
                const len = (s.val / total) * C;
                segs += `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${s.color}" stroke-width="14" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 70 70)" />`;
                offset += len;
            });
        }

        box.innerHTML = `
            <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Applications breakdown">
                <circle cx="70" cy="70" r="${r}" fill="none" stroke="rgba(51,65,85,0.45)" stroke-width="14" />
                ${segs}
                <text x="70" y="67" text-anchor="middle" fill="#f8fafc" font-size="22" font-weight="800">${total}</text>
                <text x="70" y="84" text-anchor="middle" fill="#94a3b8" font-size="10">TOTAL</text>
            </svg>
            <div class="dash-donut-legend">
                <div class="dash-donut-row"><span><i class="dash-dot dot-emerald"></i>Approved</span><strong>${approved}</strong></div>
                <div class="dash-donut-row"><span><i class="dash-dot dot-amber"></i>Pending</span><strong>${pending}</strong></div>
                <div class="dash-donut-row"><span><i class="dash-dot dot-rose"></i>Rejected</span><strong>${rejected}</strong></div>
            </div>
        `;
    }

    function renderCategoryBars(tracks, courses) {
        const box = $('dash-category-bars');
        if (!box) return;
        const counts = {};
        (tracks || []).filter((t) => t.is_active !== false).forEach((t) => {
            const cat = t.category || 'General';
            counts[cat] = (counts[cat] || 0) + 1;
        });
        (courses || []).filter((c) => c.is_active !== false).forEach((c) => {
            const cat = c.category || 'General';
            counts[cat] = (counts[cat] || 0) + 1;
        });
        const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
        if (!entries.length) {
            box.innerHTML = '<div class="dash-empty">No active courses yet. Use "+ Add Internship" or "+ Add Course" above to publish your first program.</div>';
            return;
        }
        const max = entries[0][1] || 1;
        box.innerHTML = entries.map(([cat, count]) => {
            const pct = Math.max(12, Math.round((count / max) * 100));
            return `
                <div class="dash-bar-row">
                    <div class="dash-bar-meta">
                        <span>${escapeHtml(cat)}</span>
                        <strong>${count}</strong>
                    </div>
                    <div class="dash-bar-track">
                        <div class="dash-bar-fill" style="width:${pct}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderRecentApplications(list) {
        const box = $('dash-recent-apps');
        if (!box) return;
        const rows = Array.isArray(list) ? list : [];
        if (!rows.length) {
            box.innerHTML = '<div class="dash-empty">No applications submitted yet.</div>';
            return;
        }
        box.innerHTML = rows.map((a) => {
            const dt = a.applied_at ? new Date(a.applied_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
            const status = (a.status || 'pending').toLowerCase();
            return `
                <div class="dash-feed-item">
                    <div class="min-w-0">
                        <p class="dash-feed-name truncate">${escapeHtml(a.applicant || 'Applicant')}</p>
                        <p class="dash-feed-meta truncate">${escapeHtml(a.program_title || 'Program')} &middot; ${escapeHtml(a.type || '')} ${dt ? '&middot; ' + dt : ''}</p>
                    </div>
                    <span class="dash-status-pill ${escapeHtml(status)}">${escapeHtml(status)}</span>
                </div>
            `;
        }).join('');
    }

    async function loadDashboard() {
        try {
            const [stats, tracksBody, pagesBody, verifBody, usersBody, appsBody] = await Promise.all([
                api('/api/admin/stats'),
                api('/api/admin/tracks'),
                api('/api/admin/pages').catch(() => ({ data: {} })),
                api('/api/admin/verifications').catch(() => ({ data: [], summary: {} })),
                api('/api/admin/users').catch(() => ({ data: [], summary: {} })),
                api('/api/admin/applications' + (state.appFilter ? '?status=' + encodeURIComponent(state.appFilter) : '')).catch(() => ({ data: [], summary: {} })),
            ]);
            const d = stats.data || {};
            state.tracks = tracksBody.data || [];
            state.courses = [];
            state.pages = pagesBody.data || {};
            state.verifications = verifBody.data || [];
            state.users = usersBody.data || [];
            state.applications = appsBody.data || [];

            const activeTracks = state.tracks.filter((t) => t.is_active !== false).length;
            const unreadTotal = (d.unreadContact || 0) + (d.unreadMessages || 0) + (d.unreadGuestMessages || 0);

            $('stat-tracks').textContent = activeTracks;
            if ($('stat-tracks-sub')) $('stat-tracks-sub').textContent = `${state.tracks.length} total configured`;
            $('stat-interns').textContent = d.activeInterns != null ? d.activeInterns : 0;
            if ($('stat-interns-sub')) $('stat-interns-sub').textContent = `${d.completedInterns || 0} completed`;
            $('stat-pending').textContent = d.pendingApplications != null ? d.pendingApplications : 0;
            if ($('stat-pending-sub')) $('stat-pending-sub').textContent = `${d.applications || 0} total received`;
            if ($('stat-users')) $('stat-users').textContent = d.users != null ? d.users : 0;
            if ($('stat-certs-sub')) $('stat-certs-sub').textContent = `${d.certificatesIssued || 0} certificates issued`;
            if ($('stat-inbox')) $('stat-inbox').textContent = unreadTotal;
            if ($('stat-inbox-sub')) $('stat-inbox-sub').textContent = `${d.contactMessages || 0} total contact msgs`;

            if ($('stat-revenue')) $('stat-revenue').textContent = 'PKR ' + Number(d.totalRevenuePkr || 0).toLocaleString('en-US');
            if ($('stat-offers')) $('stat-offers').textContent = d.offerLettersIssued || 0;
            if ($('stat-certs')) $('stat-certs').textContent = d.certificatesIssued || 0;

            renderTrendChart(d.trend7d || []);
            renderStatusDonut(d);
            renderCategoryBars(state.tracks, []);
            renderRecentApplications(d.recentApplications || []);

            renderTracks();
            populatePageForms();
            populateHomeEditor();
            populatePaymentEditor();
            renderVerifications(verifBody.summary);
            renderUsers(usersBody.summary);
            renderApplications(appsBody.summary);
            loadChatThreads();
        } catch (err) {
            if (err.status === 401) {
                showView('admin-login-view');
                toast('Session expired. Please sign in again.', true);
                return false;
            }
            toast('Failed to load dashboard: ' + err.message, true);
            return false;
        }
        return true;
    }

    /* ---------- site pages ---------- */
    function populatePageForms() {
        ['about', 'team', 'contact', 'privacy'].forEach((slug) => {
            const form = $('page-form-' + slug);
            const data = state.pages[slug];
            if (!form || !data) return;
            Object.entries(data).forEach(([key, val]) => {
                const field = form.elements.namedItem(key);
                if (field && 'value' in field) {
                    field.value = val == null ? '' : String(val);
                }
            });
        });
    }

    function bindPageForms() {
        document.querySelectorAll('form[data-page-slug]').forEach((form) => {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const slug = form.getAttribute('data-page-slug');
                const btn = form.querySelector('button[type="submit"]');
                const origText = btn ? btn.textContent : 'Save';
                const payload = {};
                Array.from(form.elements).forEach((el) => {
                    if (el.name) payload[el.name] = el.value;
                });
                if (btn) {
                    btn.disabled = true;
                    btn.textContent = 'Saving...';
                }
                try {
                    const res = await api('/api/admin/pages/' + slug, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                    });
                    state.pages[slug] = res.data || payload;
                    toast(res.message || 'Page saved');
                } catch (err) {
                    toast(err.message || 'Failed to save page', true);
                } finally {
                    if (btn) {
                        btn.disabled = false;
                        btn.textContent = origText;
                    }
                }
            });
        });
    }

    /* ---------- tracks ---------- */
    function renderTracks() {
        const tbody = $('tracks-tbody');
        if (!state.tracks.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="admin-empty">No internship tracks yet. Add one to get started.</td></tr>';
            return;
        }
        tbody.innerHTML = state.tracks.map((t) => {
            const badge = t.is_active === false ? '<span class="badge badge-inactive">Hidden</span>' : '<span class="badge badge-active">Active</span>';
            const img = t.image ? '<img class="admin-img" src="' + escapeHtml(t.image) + '" alt="" onerror="this.remove()">' : '';
            const desc = t.description ? '<span class="admin-title-desc">' + escapeHtml(t.description) + '</span>' : '';
            const cat = t.category ? '<span class="admin-cat-pill">' + escapeHtml(t.category) + '</span>' : '<span class="text-slate-500">-</span>';
            const priceNum = Number(t.price_pkr || 0);
            const priceHtml = priceNum > 0
                ? '<span class="font-semibold text-emerald-300 whitespace-nowrap">PKR ' + priceNum.toLocaleString('en-US') + '</span>'
                : '<span class="text-slate-400">Free</span>';
            const starred = t.is_top_pick === true;
            const starSvg = starred
                ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z"/></svg>'
                : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z"/></svg>';
            const starBtn = '<button type="button" class="admin-star-btn' + (starred ? ' is-starred' : '') + '" data-star-id="' + t.id + '" aria-pressed="' + (starred ? 'true' : 'false') + '" title="' + (starred ? 'Remove from Home Top Picks' : 'Show in Home Top Picks') + '">' + starSvg + '</button>';
            return '<tr>' +
                '<td class="admin-cell-primary"><div class="admin-title-wrap">' + img + '<div class="admin-title-info"><span class="admin-title-cell">' + escapeHtml(t.title) + '</span>' + desc + '</div></div></td>' +
                '<td data-label="Category">' + cat + '</td>' +
                '<td data-label="Price">' + priceHtml + '</td>' +
                '<td class="admin-col-star" data-label="Top Pick">' + starBtn + '</td>' +
                '<td data-label="Status">' + badge + '</td>' +
                '<td class="admin-col-actions" data-label="Actions">' +
                    '<button type="button" class="admin-action-btn" data-edit-type="track" data-edit-id="' + t.id + '">Edit</button> ' +
                    '<button type="button" class="admin-action-btn danger" data-del-type="track" data-del-id="' + t.id + '" data-del-title="' + escapeHtml(t.title) + '">Delete</button>' +
                '</td></tr>';
        }).join('');
    }

    async function toggleTopPick(id, btn) {
        const track = state.tracks.find((t) => String(t.id) === String(id));
        if (!track) return;
        const nextVal = !(track.is_top_pick === true);
        if (btn) btn.disabled = true;
        try {
            const res = await api('/api/admin/tracks/' + track.id, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_top_pick: nextVal }),
            });
            if (res.data) {
                Object.assign(track, res.data);
            } else {
                track.is_top_pick = nextVal;
            }
            renderTracks();
            toast(nextVal ? '"' + track.title + '" added to Home Top Picks' : '"' + track.title + '" removed from Home Top Picks');
        } catch (err) {
            if (btn) btn.disabled = false;
            toast('Failed to update Top Pick: ' + err.message, true);
        }
    }

    /* ---------- courses ---------- */
    function renderCourses() {
        const tbody = $('courses-tbody');
        if (!state.courses.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="admin-empty">No training courses yet. Add one to get started.</td></tr>';
            return;
        }
        tbody.innerHTML = state.courses.map((c) => {
            const badge = c.is_active === false ? '<span class="badge badge-inactive">Hidden</span>' : '<span class="badge badge-active">Active</span>';
            const img = c.image ? '<img class="admin-img" src="' + escapeHtml(c.image) + '" alt="" onerror="this.remove()">' : '';
            const fee = c.price_pkr != null ? Number(c.price_pkr).toLocaleString('en-US') : '-';
            const dur = c.duration_weeks ? c.duration_weeks + ' wks' : '-';
            return '<tr>' +
                '<td><div class="admin-title-wrap">' + img + '<span class="admin-title-cell">' + escapeHtml(c.title) + '</span></div></td>' +
                '<td class="text-slate-300">' + escapeHtml(c.category) + '</td>' +
                '<td class="text-slate-300">' + dur + '</td>' +
                '<td class="text-slate-300">' + fee + '</td>' +
                '<td>' + badge + '</td>' +
                '<td class="admin-col-actions">' +
                    '<button type="button" class="admin-action-btn" data-edit-type="course" data-edit-id="' + c.id + '">Edit</button> ' +
                    '<button type="button" class="admin-action-btn danger" data-del-type="course" data-del-id="' + c.id + '" data-del-title="' + escapeHtml(c.title) + '">Delete</button>' +
                '</td></tr>';
        }).join('');
    }

    /* ---------- modal ---------- */
    function openModal(type, item) {
        state.editing = { type: 'track', id: item ? item.id : null };

        $('admin-modal-title').textContent = item ? 'Edit Internship Course' : 'Add Internship Course';

        $('item-title').value = item ? item.title : '';
        $('item-category').value = item ? (item.category || '') : '';
        if ($('item-price')) $('item-price').value = item && item.price_pkr != null ? item.price_pkr : '';
        $('item-description').value = item ? (item.description || '') : '';
        $('item-image').value = item ? (item.image || '') : '';
        $('item-active').checked = item ? item.is_active !== false : true;
        if ($('item-top-pick')) $('item-top-pick').checked = item ? item.is_top_pick === true : false;

        $('admin-item-error').classList.add('hidden');

        $('category-suggestions').innerHTML = TRACK_CATEGORIES.map((c) => '<option value="' + escapeHtml(c) + '"></option>').join('');
        $('image-suggestions').innerHTML = IMAGE_SUGGESTIONS.map((s) => '<option value="' + escapeHtml(s) + '"></option>').join('');

        $('admin-modal-overlay').classList.remove('hidden');
        setTimeout(() => $('item-title').focus(), 50);
    }

    function closeModal() {
        $('admin-modal-overlay').classList.add('hidden');
        state.editing = null;
    }

    async function saveItem() {
        const editing = state.editing;
        if (!editing) return;

        const title = $('item-title').value.trim();
        if (!title) {
            toast('Title is required', true);
            return;
        }

        const rawPrice = $('item-price') ? Number($('item-price').value) : 0;
        const payload = {
            title,
            category: $('item-category').value.trim(),
            price_pkr: Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : 0,
            description: $('item-description').value.trim(),
            image: $('item-image').value.trim(),
            is_active: $('item-active').checked,
            is_top_pick: $('item-top-pick') ? $('item-top-pick').checked : false,
        };

        const path = '/api/admin/tracks' + (editing.id ? '/' + editing.id : '');
        const method = editing.id ? 'PUT' : 'POST';
        const btn = $('admin-item-save');

        btn.disabled = true;
        btn.textContent = 'Saving...';
        try {
            await api(path, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            closeModal();
            toast(editing.id ? 'Saved successfully' : 'Added successfully');
            await loadDashboard();
        } catch (err) {
            toast(err.message, true);
        } finally {
            btn.disabled = false;
            btn.textContent = 'Save';
        }
    }

    async function deleteItem(type, id, title) {
        const noun = type === 'course' ? 'course' : 'track';
        if (!window.confirm('Delete "' + title + '" (' + noun + ')?\n\nIf it is in use it will be hidden from the site instead.')) return;
        try {
            const body = await api('/api/admin/' + type + 's/' + id, { method: 'DELETE' });
            toast(body.message || 'Deleted');
            await loadDashboard();
        } catch (err) {
            toast(err.message, true);
        }
    }

    function bindActions() {
        document.addEventListener('click', (e) => {
            const starBtn = e.target.closest('[data-star-id]');
            if (starBtn) {
                toggleTopPick(Number(starBtn.getAttribute('data-star-id')), starBtn);
                return;
            }
            const editBtn = e.target.closest('[data-edit-type]');
            if (editBtn) {
                const type = editBtn.getAttribute('data-edit-type');
                const id = Number(editBtn.getAttribute('data-edit-id'));
                const list = type === 'course' ? state.courses : state.tracks;
                const item = list.find((x) => x.id === id) || null;
                openModal(type, item);
                return;
            }
            const delBtn = e.target.closest('[data-del-type]');
            if (delBtn) {
                deleteItem(
                    delBtn.getAttribute('data-del-type'),
                    Number(delBtn.getAttribute('data-del-id')),
                    delBtn.getAttribute('data-del-title') || 'item'
                );
                return;
            }
            if (e.target.closest('#tracks-add-btn') || e.target.closest('#dash-add-track')) { openModal('track', null); return; }
            if (e.target.closest('#courses-add-btn') || e.target.closest('#dash-add-course')) { openModal('course', null); return; }
            if (e.target.closest('#dash-open-settings')) { activateSitePage('home'); return; }
            if (e.target.closest('#admin-modal-close') || e.target.closest('#admin-item-cancel')) { closeModal(); return; }
            if (e.target === $('admin-modal-overlay')) { closeModal(); return; }
            const refreshBtn = e.target.closest('#admin-refresh-btn');
            if (refreshBtn) {
                refreshBtn.disabled = true;
                const orig = refreshBtn.textContent;
                refreshBtn.textContent = 'Refreshing...';
                loadDashboard().then((ok) => {
                    if (ok) toast('Dashboard refreshed');
                }).finally(() => {
                    refreshBtn.disabled = false;
                    refreshBtn.textContent = orig;
                });
                return;
            }
        });

        $('admin-item-form').addEventListener('submit', (e) => {
            e.preventDefault();
            saveItem();
        });

        $('admin-signout-btn').addEventListener('click', handleSignout);
        if ($('admin-forbidden-signout-btn')) {
            $('admin-forbidden-signout-btn').addEventListener('click', handleSignout);
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (!$('admin-modal-overlay').classList.contains('hidden')) closeModal();
                if ($('admin-profile-overlay') && !$('admin-profile-overlay').classList.contains('hidden')) closeProfileModal();
                if ($('admin-cert-overlay') && !$('admin-cert-overlay').classList.contains('hidden')) closeCertModal();
                if ($('admin-proof-overlay') && !$('admin-proof-overlay').classList.contains('hidden')) closeProofModal();
                closeProfileMenu();
                closeSettingsMenu();
                closeMobileNav();
            }
        });
    }

    /* ---------- boot ---------- */
    /* ---------- verifications ---------- */
    async function refreshVerifications() {
        try {
            const qs = new URLSearchParams();
            if (state.verifFilter.search) qs.set('search', state.verifFilter.search);
            if (state.verifFilter.status) qs.set('status', state.verifFilter.status);
            const path = '/api/admin/verifications' + (qs.toString() ? '?' + qs.toString() : '');
            const res = await api(path);
            state.verifications = res.data || [];
            renderVerifications(res.summary);
        } catch (err) {
            toast('Failed to load certificates: ' + err.message, true);
        }
    }

    function renderVerifications(summary) {
        if (summary) {
            if ($('verif-stat-total')) $('verif-stat-total').textContent = summary.total ?? 0;
            if ($('verif-stat-valid')) $('verif-stat-valid').textContent = summary.valid ?? 0;
            if ($('verif-stat-pending')) $('verif-stat-pending').textContent = summary.pending ?? 0;
            if ($('verif-stat-revoked')) $('verif-stat-revoked').textContent = summary.revoked ?? 0;
            if ($('verif-stat-lookups')) $('verif-stat-lookups').textContent = summary.lookups ?? 0;
        }
        const tbody = $('verif-tbody');
        if (!tbody) return;
        if (!state.verifications.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="admin-empty">No certificates found. Click "+ Issue Certificate" to create one.</td></tr>';
            return;
        }
        tbody.innerHTML = state.verifications.map((c) => {
            const st = (c.status || 'valid').toLowerCase();
            const badgeClass = st === 'valid' ? 'badge-active' : st === 'pending' ? 'badge-pending' : 'badge-revoked';
            const issueDt = c.issue_date ? String(c.issue_date).slice(0, 10) : '-';
            const pdfBtn = st === 'valid'
                ? '<a class="admin-action-btn" href="/api/verify/certificate?studentId=' + encodeURIComponent(c.certificate_id) + '" target="_blank" rel="noopener">PDF</a> '
                : '';
            const toggleAction = st === 'valid'
                ? '<button type="button" class="admin-action-btn" data-verif-toggle-id="' + escapeHtml(c.id) + '" data-verif-next="revoked">Revoke</button> '
                : '<button type="button" class="admin-action-btn" data-verif-toggle-id="' + escapeHtml(c.id) + '" data-verif-next="valid">Approve</button> ';
            return '<tr>' +
                '<td class="admin-cell-primary"><span class="verif-id-badge">' + escapeHtml(c.certificate_id) + '</span></td>' +
                '<td data-label="Recipient"><div class="font-semibold text-white">' + escapeHtml(c.full_name) + '</div><div class="text-xs text-slate-400">' + escapeHtml(c.email || '—') + '</div></td>' +
                '<td data-label="Program"><div class="text-slate-200">' + escapeHtml(c.program) + '</div><div class="text-xs text-slate-400 capitalize">' + escapeHtml(c.program_type || 'internship') + '</div></td>' +
                '<td class="text-slate-300" data-label="Issued">' + escapeHtml(issueDt) + '</td>' +
                '<td class="text-slate-300" data-label="Lookups">' + (c.verify_count || 0) + '</td>' +
                '<td data-label="Status"><span class="badge ' + badgeClass + '">' + escapeHtml(st) + '</span></td>' +
                '<td class="admin-col-actions" data-label="Actions">' +
                    pdfBtn +
                    toggleAction +
                    '<button type="button" class="admin-action-btn" data-verif-edit="' + escapeHtml(c.id) + '">Edit</button> ' +
                    '<button type="button" class="admin-action-btn danger" data-verif-del="' + escapeHtml(c.id) + '" data-verif-label="' + escapeHtml(c.certificate_id) + '">Delete</button>' +
                '</td></tr>';
        }).join('');
    }

    function openCertModal(cert) {
        state.editingCertId = cert ? cert.id : null;
        $('admin-cert-modal-title').textContent = cert ? 'Edit Certificate' : 'Issue Certificate';
        $('cert-id').value = cert ? (cert.certificate_id || '') : '';
        $('cert-type').value = cert ? (cert.program_type || 'internship') : 'internship';
        $('cert-name').value = cert ? (cert.full_name || '') : '';
        $('cert-email').value = cert ? (cert.email || '') : '';
        $('cert-program').value = cert ? (cert.program || '') : '';
        $('cert-status').value = cert ? (cert.status || 'valid') : 'valid';
        $('cert-start').value = cert && cert.start_date ? String(cert.start_date).slice(0, 10) : '';
        $('cert-end').value = cert && cert.end_date ? String(cert.end_date).slice(0, 10) : '';
        $('cert-issue').value = cert && cert.issue_date ? String(cert.issue_date).slice(0, 10) : new Date().toISOString().slice(0, 10);
        $('cert-notes').value = cert ? (cert.notes || '') : '';

        const suggestions = [
            ...state.tracks.map((t) => t.title),
            ...state.courses.map((c) => c.title),
        ].filter((v, i, arr) => v && arr.indexOf(v) === i);
        const dl = $('cert-program-suggestions');
        if (dl) dl.innerHTML = suggestions.map((s) => '<option value="' + escapeHtml(s) + '"></option>').join('');

        $('admin-cert-overlay').classList.remove('hidden');
        setTimeout(() => $('cert-name').focus(), 50);
    }

    function closeCertModal() {
        $('admin-cert-overlay').classList.add('hidden');
        state.editingCertId = null;
    }

    function bindVerificationsUi() {
        if ($('verif-add-btn')) {
            $('verif-add-btn').addEventListener('click', () => openCertModal(null));
        }
        if ($('admin-cert-close')) $('admin-cert-close').addEventListener('click', closeCertModal);
        if ($('admin-cert-cancel')) $('admin-cert-cancel').addEventListener('click', closeCertModal);
        if ($('admin-cert-overlay')) {
            $('admin-cert-overlay').addEventListener('click', (e) => {
                if (e.target === $('admin-cert-overlay')) closeCertModal();
            });
        }

        if ($('admin-cert-form')) {
            $('admin-cert-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const btn = $('admin-cert-save');
                btn.disabled = true;
                btn.textContent = 'Saving...';
                const payload = {
                    certificate_id: $('cert-id').value.trim(),
                    program_type: $('cert-type').value,
                    full_name: $('cert-name').value.trim(),
                    email: $('cert-email').value.trim(),
                    program: $('cert-program').value.trim(),
                    status: $('cert-status').value,
                    start_date: $('cert-start').value || null,
                    end_date: $('cert-end').value || null,
                    issue_date: $('cert-issue').value || null,
                    notes: $('cert-notes').value.trim(),
                };
                try {
                    const isEdit = Boolean(state.editingCertId);
                    const res = await api('/api/admin/verifications' + (isEdit ? '/' + state.editingCertId : ''), {
                        method: isEdit ? 'PUT' : 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                    });
                    closeCertModal();
                    toast(res.message || 'Certificate saved');
                    await refreshVerifications();
                } catch (err) {
                    toast(err.message || 'Failed to save certificate', true);
                } finally {
                    btn.disabled = false;
                    btn.textContent = 'Save Certificate';
                }
            });
        }

        let searchTimer = null;
        if ($('verif-search')) {
            $('verif-search').addEventListener('input', (e) => {
                state.verifFilter.search = e.target.value.trim();
                clearTimeout(searchTimer);
                searchTimer = setTimeout(refreshVerifications, 220);
            });
        }

        document.querySelectorAll('.verif-filter-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                state.verifFilter.status = btn.getAttribute('data-verif-status') || '';
                document.querySelectorAll('.verif-filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
                refreshVerifications();
            });
        });

        if ($('verif-test-form')) {
            $('verif-test-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const val = ($('verif-test-input').value || '').trim();
                const box = $('verif-test-result');
                if (!val || !box) return;
                const param = val.includes('@')
                    ? 'email=' + encodeURIComponent(val)
                    : 'studentId=' + encodeURIComponent(val);
                box.className = 'verif-test-result';
                box.textContent = 'Checking public verification endpoint...';
                try {
                    const res = await fetch('/api/verify?' + param, { credentials: 'same-origin' });
                    const body = await res.json();
                    if (body && body.success && body.data) {
                        const d = body.data;
                        const st = d.status || 'valid';
                        box.className = 'verif-test-result ' + (st === 'valid' ? 'ok' : 'warn');
                        const pdfLink = st === 'valid' && d.studentId
                            ? ' &middot; <a class="text-cyan-300 underline" href="/api/verify/certificate?studentId=' + encodeURIComponent(d.studentId) + '" target="_blank" rel="noopener">Open Certificate PDF</a>'
                            : '';
                        box.innerHTML = '<strong>Status: ' + escapeHtml(st.toUpperCase()) + '</strong> — ' +
                            escapeHtml(d.fullName || 'Student') + ' (' + escapeHtml(d.studentId || '') + ') &middot; ' +
                            escapeHtml(d.domain || '') + pdfLink;
                    } else {
                        const errCode = body?.error || 'not_found';
                        box.className = 'verif-test-result err';
                        box.innerHTML = '<strong>Verification Failed:</strong> ' +
                            (errCode === 'revoked' ? 'This certificate has been revoked.' : 'No matching certificate found.');
                    }
                    refreshVerifications();
                } catch (err) {
                    box.className = 'verif-test-result err';
                    box.textContent = 'Lookup error: ' + err.message;
                }
            });
        }

        document.addEventListener('click', async (e) => {
            const editBtn = e.target.closest('[data-verif-edit]');
            if (editBtn) {
                const id = editBtn.getAttribute('data-verif-edit');
                const cert = state.verifications.find((c) => c.id === id);
                if (cert) openCertModal(cert);
                return;
            }
            const toggleBtn = e.target.closest('[data-verif-toggle-id]');
            if (toggleBtn) {
                const id = toggleBtn.getAttribute('data-verif-toggle-id');
                const next = toggleBtn.getAttribute('data-verif-next');
                try {
                    const res = await api('/api/admin/verifications/' + id + '/status', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: next }),
                    });
                    toast(res.message || 'Status updated');
                    await refreshVerifications();
                } catch (err) {
                    toast(err.message, true);
                }
                return;
            }
            const delBtn = e.target.closest('[data-verif-del]');
            if (delBtn) {
                const id = delBtn.getAttribute('data-verif-del');
                const label = delBtn.getAttribute('data-verif-label') || 'certificate';
                if (!window.confirm('Permanently delete certificate "' + label + '"?')) return;
                try {
                    await api('/api/admin/verifications/' + id, { method: 'DELETE' });
                    toast('Certificate deleted');
                    await refreshVerifications();
                } catch (err) {
                    toast(err.message, true);
                }
            }
        });
    }

    /* ---------- home page site settings editor ---------- */
    function getHomeDraft() {
        if (!state.homeDraft) {
            const h = state.pages.home || {};
            state.homeDraft = {
                outcomes: {
                    heading: h.outcomes?.heading || '',
                    subtitle: h.outcomes?.subtitle || '',
                    metrics: Array.isArray(h.outcomes?.metrics) ? h.outcomes.metrics.map((m) => ({ ...m })) : [],
                    proofs: Array.isArray(h.outcomes?.proofs) ? h.outcomes.proofs.map((p) => ({ ...p })) : [],
                },
                perspective: {
                    heading: h.perspective?.heading || '',
                    subtitle: h.perspective?.subtitle || '',
                    quotes: Array.isArray(h.perspective?.quotes) ? h.perspective.quotes.map((q) => ({ ...q })) : [],
                },
                testimonials: {
                    heading: h.testimonials?.heading || '',
                    subtitle: h.testimonials?.subtitle || '',
                    items: Array.isArray(h.testimonials?.items) ? h.testimonials.items.map((t) => ({ ...t })) : [],
                },
                faqs: {
                    heading: h.faqs?.heading || '',
                    subtitle: h.faqs?.subtitle || '',
                    items: Array.isArray(h.faqs?.items) ? h.faqs.items.map((f) => ({ ...f })) : [],
                },
            };
        }
        return state.homeDraft;
    }

    function populateHomeEditor() {
        state.homeDraft = null;
        const d = getHomeDraft();
        if ($('home-out-heading')) $('home-out-heading').value = d.outcomes.heading;
        if ($('home-out-subtitle')) $('home-out-subtitle').value = d.outcomes.subtitle;
        if ($('home-persp-heading')) $('home-persp-heading').value = d.perspective.heading;
        if ($('home-persp-subtitle')) $('home-persp-subtitle').value = d.perspective.subtitle;
        if ($('home-test-heading')) $('home-test-heading').value = d.testimonials.heading;
        if ($('home-test-subtitle')) $('home-test-subtitle').value = d.testimonials.subtitle;
        if ($('home-faq-heading')) $('home-faq-heading').value = d.faqs.heading;
        if ($('home-faq-subtitle')) $('home-faq-subtitle').value = d.faqs.subtitle;
        renderHomeLists();
    }

    function renderHomeLists() {
        const d = getHomeDraft();

        const metricsEl = $('home-metrics-list');
        if (metricsEl) {
            metricsEl.innerHTML = d.outcomes.metrics.map((m, i) => `
                <div class="home-edit-row grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input type="text" class="admin-input sm:col-span-4 py-2 text-xs" data-home-arr="metrics" data-idx="${i}" data-field="value" value="${escapeHtml(m.value)}" placeholder="e.g. 3+ Live">
                    <input type="text" class="admin-input sm:col-span-6 py-2 text-xs" data-home-arr="metrics" data-idx="${i}" data-field="label" value="${escapeHtml(m.label)}" placeholder="Label">
                    <button type="button" class="admin-action-btn danger sm:col-span-2" data-home-rem="metrics" data-idx="${i}">Remove</button>
                </div>
            `).join('') || '<div class="dash-empty">No metrics yet.</div>';
        }

        const proofsEl = $('home-proofs-list');
        if (proofsEl) {
            proofsEl.innerHTML = d.outcomes.proofs.map((p, i) => `
                <div class="home-edit-row space-y-2">
                    <div class="flex gap-2 items-center">
                        <input type="text" class="admin-input py-2 text-xs flex-1" data-home-arr="proofs" data-idx="${i}" data-field="title" value="${escapeHtml(p.title)}" placeholder="Card title">
                        <button type="button" class="admin-action-btn danger" data-home-rem="proofs" data-idx="${i}">Remove</button>
                    </div>
                    <textarea class="admin-input py-2 text-xs" rows="2" data-home-arr="proofs" data-idx="${i}" data-field="description" placeholder="Description">${escapeHtml(p.description)}</textarea>
                </div>
            `).join('') || '<div class="dash-empty">No outcome cards yet.</div>';
        }

        const quotesEl = $('home-quotes-list');
        if (quotesEl) {
            quotesEl.innerHTML = d.perspective.quotes.map((q, i) => `
                <div class="home-edit-row space-y-2">
                    <div class="flex gap-2 items-center">
                        <input type="text" class="admin-input py-2 text-xs flex-1" data-home-arr="quotes" data-idx="${i}" data-field="author" value="${escapeHtml(q.author)}" placeholder="Author name">
                        <input type="text" class="admin-input py-2 text-xs flex-1" data-home-arr="quotes" data-idx="${i}" data-field="role" value="${escapeHtml(q.role)}" placeholder="Role / Company">
                        <button type="button" class="admin-action-btn danger" data-home-rem="quotes" data-idx="${i}">Remove</button>
                    </div>
                    <textarea class="admin-input py-2 text-xs" rows="2" data-home-arr="quotes" data-idx="${i}" data-field="text" placeholder="Quote text">${escapeHtml(q.text)}</textarea>
                </div>
            `).join('') || '<div class="dash-empty">No quotes yet.</div>';
        }

        const testEl = $('home-testimonials-list');
        if (testEl) {
            testEl.innerHTML = d.testimonials.items.map((t, i) => `
                <div class="home-edit-row space-y-2">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <input type="text" class="admin-input sm:col-span-3 py-2 text-xs" data-home-arr="testimonials" data-idx="${i}" data-field="name" value="${escapeHtml(t.name)}" placeholder="Name">
                        <input type="text" class="admin-input sm:col-span-4 py-2 text-xs" data-home-arr="testimonials" data-idx="${i}" data-field="role" value="${escapeHtml(t.role)}" placeholder="Track / Cohort">
                        <input type="text" class="admin-input sm:col-span-3 py-2 text-xs" data-home-arr="testimonials" data-idx="${i}" data-field="location" value="${escapeHtml(t.location)}" placeholder="City, Country">
                        <button type="button" class="admin-action-btn danger sm:col-span-2" data-home-rem="testimonials" data-idx="${i}">Remove</button>
                    </div>
                    <textarea class="admin-input py-2 text-xs" rows="2" data-home-arr="testimonials" data-idx="${i}" data-field="quote" placeholder="Testimonial quote">${escapeHtml(t.quote)}</textarea>
                </div>
            `).join('') || '<div class="dash-empty">No testimonials yet.</div>';
        }

        const faqEl = $('home-faqs-list');
        if (faqEl) {
            faqEl.innerHTML = d.faqs.items.map((f, i) => `
                <div class="home-edit-row space-y-2">
                    <div class="flex gap-2 items-center">
                        <input type="text" class="admin-input py-2 text-xs flex-1" data-home-arr="faqs" data-idx="${i}" data-field="question" value="${escapeHtml(f.question)}" placeholder="Question">
                        <button type="button" class="admin-action-btn danger" data-home-rem="faqs" data-idx="${i}">Remove</button>
                    </div>
                    <textarea class="admin-input py-2 text-xs" rows="2" data-home-arr="faqs" data-idx="${i}" data-field="answer" placeholder="Answer">${escapeHtml(f.answer)}</textarea>
                </div>
            `).join('') || '<div class="dash-empty">No FAQs yet.</div>';
        }
    }

    function bindHomeEditorUi() {
        document.querySelectorAll('.home-sec-tab').forEach((btn) => {
            btn.addEventListener('click', () => {
                const sec = btn.getAttribute('data-home-sec');
                document.querySelectorAll('.home-sec-tab').forEach((b) => b.classList.toggle('active', b === btn));
                document.querySelectorAll('.home-sec-panel').forEach((p) => p.classList.toggle('active', p.id === 'home-sec-' + sec));
            });
        });

        const getArr = (name) => {
            const d = getHomeDraft();
            if (name === 'metrics') return d.outcomes.metrics;
            if (name === 'proofs') return d.outcomes.proofs;
            if (name === 'quotes') return d.perspective.quotes;
            if (name === 'testimonials') return d.testimonials.items;
            if (name === 'faqs') return d.faqs.items;
            return null;
        };

        document.addEventListener('input', (e) => {
            const el = e.target.closest('[data-home-arr]');
            if (!el) return;
            const arr = getArr(el.getAttribute('data-home-arr'));
            const idx = Number(el.getAttribute('data-idx'));
            const field = el.getAttribute('data-field');
            if (arr && arr[idx]) arr[idx][field] = el.value;
        });

        document.addEventListener('click', (e) => {
            const rem = e.target.closest('[data-home-rem]');
            if (rem) {
                const arr = getArr(rem.getAttribute('data-home-rem'));
                const idx = Number(rem.getAttribute('data-idx'));
                if (arr) {
                    arr.splice(idx, 1);
                    renderHomeLists();
                }
                return;
            }
            if (e.target.closest('#home-add-metric')) { getHomeDraft().outcomes.metrics.push({ value: '', label: '' }); renderHomeLists(); return; }
            if (e.target.closest('#home-add-proof')) { getHomeDraft().outcomes.proofs.push({ title: '', description: '' }); renderHomeLists(); return; }
            if (e.target.closest('#home-add-quote')) { getHomeDraft().perspective.quotes.push({ text: '', author: '', role: '' }); renderHomeLists(); return; }
            if (e.target.closest('#home-add-testimonial')) { getHomeDraft().testimonials.items.push({ name: '', role: '', location: '', quote: '' }); renderHomeLists(); return; }
            if (e.target.closest('#home-add-faq')) { getHomeDraft().faqs.items.push({ question: '', answer: '' }); renderHomeLists(); return; }
        });

        if ($('home-page-save-btn')) {
            $('home-page-save-btn').addEventListener('click', async () => {
                const btn = $('home-page-save-btn');
                const d = getHomeDraft();
                d.outcomes.heading = $('home-out-heading')?.value.trim() || '';
                d.outcomes.subtitle = $('home-out-subtitle')?.value.trim() || '';
                d.perspective.heading = $('home-persp-heading')?.value.trim() || '';
                d.perspective.subtitle = $('home-persp-subtitle')?.value.trim() || '';
                d.testimonials.heading = $('home-test-heading')?.value.trim() || '';
                d.testimonials.subtitle = $('home-test-subtitle')?.value.trim() || '';
                d.faqs.heading = $('home-faq-heading')?.value.trim() || '';
                d.faqs.subtitle = $('home-faq-subtitle')?.value.trim() || '';

                btn.disabled = true;
                btn.textContent = 'Saving...';
                try {
                    const res = await api('/api/admin/pages/home', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(d),
                    });
                    state.pages.home = res.data || d;
                    toast('Home page updated successfully');
                } catch (err) {
                    toast('Failed to save Home page: ' + err.message, true);
                } finally {
                    btn.disabled = false;
                    btn.textContent = 'Save Home Page';
                }
            });
        }
    }

    /* ---------- users management ---------- */
    async function refreshUsers() {
        try {
            const qs = new URLSearchParams();
            if (state.userFilter.search) qs.set('search', state.userFilter.search);
            if (state.userFilter.role) qs.set('role', state.userFilter.role);
            if (state.userFilter.status) qs.set('status', state.userFilter.status);
            const path = '/api/admin/users' + (qs.toString() ? '?' + qs.toString() : '');
            const res = await api(path);
            state.users = res.data || [];
            renderUsers(res.summary);
        } catch (err) {
            toast('Failed to load users: ' + err.message, true);
        }
    }

    function renderUsers(summary) {
        if (summary) {
            if ($('users-stat-total')) $('users-stat-total').textContent = summary.total ?? 0;
            if ($('users-stat-students')) $('users-stat-students').textContent = summary.students ?? 0;
            if ($('users-stat-admins')) $('users-stat-admins').textContent = summary.admins ?? 0;
            if ($('users-stat-disabled')) $('users-stat-disabled').textContent = summary.disabled ?? 0;
        }
        const tbody = $('users-tbody');
        if (!tbody) return;
        if (!state.users.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="admin-empty">No users match the current filters.</td></tr>';
            return;
        }
        tbody.innerHTML = state.users.map((u) => {
            const name = u.full_name || u.email?.split('@')[0] || 'User';
            const init = name.trim().charAt(0).toUpperCase() || 'U';
            const loc = [u.city, u.country].filter(Boolean).join(', ');
            const joined = u.created_at ? new Date(u.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
            const isSelf = state.user && u.id === state.user.id;
            const isDisabled = u.status === 'disabled';
            const badge = isDisabled ? '<span class="badge badge-revoked">Disabled</span>' : '<span class="badge badge-active">Active</span>';
            const internMeta = u.student_id ? '<div class="text-xs text-cyan-300 font-mono">' + escapeHtml(u.student_id) + '</div>' : '';
            const toggleBtn = isSelf
                ? '<span class="text-xs text-slate-500">Current Admin</span>'
                : '<button type="button" class="admin-action-btn ' + (isDisabled ? '' : 'danger') + '" data-user-status-id="' + escapeHtml(u.id) + '" data-user-next="' + (isDisabled ? 'active' : 'disabled') + '">' + (isDisabled ? 'Enable' : 'Disable') + '</button>';
            return '<tr>' +
                '<td class="admin-cell-primary"><div class="admin-title-wrap"><span class="chat-thread-avatar ' + (u.role === 'admin' ? 'intern' : '') + '">' + escapeHtml(init) + '</span><div class="min-w-0"><div class="font-semibold text-white truncate">' + escapeHtml(name) + '</div><div class="text-xs text-slate-400 truncate">' + escapeHtml(u.email || '') + '</div></div></div></td>' +
                '<td data-label="Contact"><div class="text-slate-200 text-xs">' + escapeHtml(u.phone || '—') + '</div><div class="text-xs text-slate-400">' + escapeHtml(loc || '—') + '</div></td>' +
                '<td data-label="Role"><select class="user-role-select" data-user-role-id="' + escapeHtml(u.id) + '"' + (isSelf ? ' disabled' : '') + '>' +
                    '<option value="student"' + (u.role === 'student' ? ' selected' : '') + '>Student</option>' +
                    '<option value="admin"' + (u.role === 'admin' ? ' selected' : '') + '>Admin</option>' +
                '</select></td>' +
                '<td data-label="Activity"><div class="text-xs text-slate-300">' + (u.applications_count || 0) + ' app(s)</div>' + internMeta + '</td>' +
                '<td class="text-slate-300 text-xs" data-label="Joined">' + escapeHtml(joined) + '</td>' +
                '<td data-label="Status">' + badge + '</td>' +
                '<td class="admin-col-actions" data-label="Actions">' + toggleBtn + '</td>' +
            '</tr>';
        }).join('');
    }

    function bindUsersUi() {
        let timer = null;
        if ($('users-search')) {
            $('users-search').addEventListener('input', (e) => {
                state.userFilter.search = e.target.value.trim();
                clearTimeout(timer);
                timer = setTimeout(refreshUsers, 220);
            });
        }
        document.querySelectorAll('[data-user-role]').forEach((btn) => {
            btn.addEventListener('click', () => {
                state.userFilter.role = btn.getAttribute('data-user-role') || '';
                document.querySelectorAll('[data-user-role]').forEach((b) => b.classList.toggle('active', b === btn));
                refreshUsers();
            });
        });
        if ($('users-status-filter')) {
            $('users-status-filter').addEventListener('change', (e) => {
                state.userFilter.status = e.target.value;
                refreshUsers();
            });
        }
        if ($('users-export-btn')) {
            $('users-export-btn').addEventListener('click', () => {
                if (!state.users.length) { toast('No users to export', true); return; }
                const headers = ['Name', 'Email', 'Role', 'Status', 'Phone', 'City', 'Country', 'Applications', 'Student ID', 'Joined'];
                const csv = [headers.join(',')].concat(state.users.map((u) =>
                    [u.full_name, u.email, u.role, u.status, u.phone, u.city, u.country, u.applications_count, u.student_id, u.created_at]
                        .map((v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')
                )).join('\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'elevatedev-users.csv';
                a.click();
                URL.revokeObjectURL(a.href);
                toast('Exported ' + state.users.length + ' users');
            });
        }

        document.addEventListener('change', async (e) => {
            const sel = e.target.closest('[data-user-role-id]');
            if (!sel) return;
            const id = sel.getAttribute('data-user-role-id');
            const role = sel.value;
            try {
                const res = await api('/api/admin/users/' + id + '/role', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ role }),
                });
                toast(res.message || 'Role updated');
                await refreshUsers();
            } catch (err) {
                toast(err.message, true);
                await refreshUsers();
            }
        });

        document.addEventListener('click', async (e) => {
            const btn = e.target.closest('[data-user-status-id]');
            if (!btn) return;
            const id = btn.getAttribute('data-user-status-id');
            const next = btn.getAttribute('data-user-next');
            try {
                const res = await api('/api/admin/users/' + id + '/status', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: next }),
                });
                toast(res.message || 'Status updated');
                await refreshUsers();
            } catch (err) {
                toast(err.message, true);
            }
        });
    }

    /* ---------- admin chat inbox ---------- */
    function startChatPolling() {
        stopChatPolling();
        state.chat.pollTimer = setInterval(() => {
            loadChatThreads(true);
            if (state.chat.active) openChatThread(state.chat.active, true);
        }, 8000);
    }

    function stopChatPolling() {
        if (state.chat.pollTimer) {
            clearInterval(state.chat.pollTimer);
            state.chat.pollTimer = null;
        }
    }

    async function loadChatThreads(silent) {
        try {
            const res = await api('/api/admin/chat/threads');
            const d = res.data || {};
            state.chat.guests = d.guests || [];
            state.chat.interns = d.interns || [];
            const totalUnread =
                state.chat.guests.reduce((s, g) => s + (g.unread_count || 0), 0) +
                state.chat.interns.reduce((s, i) => s + (i.unread_count || 0), 0);
            const badge = $('nav-chat-unread');
            if (badge) {
                badge.textContent = totalUnread > 99 ? '99+' : String(totalUnread);
                badge.classList.toggle('hidden', totalUnread === 0);
            }
            renderChatThreads();
        } catch (err) {
            if (!silent) toast('Failed to load chat: ' + err.message, true);
        }
    }

    function renderChatThreads() {
        const listEl = $('chat-threads-list');
        if (!listEl) return;
        const q = (state.chat.search || '').toLowerCase();
        const combined = [];

        if (state.chat.filter === 'all' || state.chat.filter === 'guest') {
            state.chat.guests.forEach((g) => {
                combined.push({
                    kind: 'guest',
                    id: g.email,
                    label: g.email,
                    meta: g.domain ? 'Support · ' + g.domain : 'Support Guest',
                    preview: g.last_body || 'No messages yet',
                    ts: g.last_message ? new Date(g.last_message).getTime() : 0,
                    unread: g.unread_count || 0,
                });
            });
        }
        if (state.chat.filter === 'all' || state.chat.filter === 'intern') {
            state.chat.interns.forEach((i) => {
                combined.push({
                    kind: 'intern',
                    id: i.intern_id,
                    label: i.full_name || i.email,
                    meta: 'Intern · ' + (i.track_title || 'Program'),
                    preview: i.last_body || 'No messages yet',
                    ts: i.last_message ? new Date(i.last_message).getTime() : 0,
                    unread: i.unread_count || 0,
                });
            });
        }

        combined.sort((a, b) => b.ts - a.ts);
        const filtered = q
            ? combined.filter((t) => (t.label + ' ' + t.meta + ' ' + t.preview).toLowerCase().includes(q))
            : combined;

        if (!filtered.length) {
            listEl.innerHTML = '<div class="dash-empty">No conversations found.</div>';
            return;
        }

        listEl.innerHTML = filtered.map((t) => {
            const isActive = state.chat.active && state.chat.active.kind === t.kind && state.chat.active.id === t.id;
            const initial = (t.label || '?').trim().charAt(0).toUpperCase();
            const timeStr = t.ts ? new Date(t.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
            const unreadHtml = t.unread > 0 ? '<span class="chat-thread-unread">' + t.unread + '</span>' : '';
            return '<button type="button" class="chat-thread-item ' + (isActive ? 'active' : '') + '" data-chat-kind="' + t.kind + '" data-chat-id="' + escapeHtml(t.id) + '" data-chat-label="' + escapeHtml(t.label) + '" data-chat-meta="' + escapeHtml(t.meta) + '">' +
                '<span class="chat-thread-avatar ' + t.kind + '">' + escapeHtml(initial) + '</span>' +
                '<span class="min-w-0 flex-1">' +
                    '<span class="flex items-center justify-between gap-2">' +
                        '<span class="text-sm font-semibold text-white truncate">' + escapeHtml(t.label) + '</span>' +
                        '<span class="text-[11px] text-slate-400 shrink-0">' + escapeHtml(timeStr) + '</span>' +
                    '</span>' +
                    '<span class="block text-[11px] text-cyan-300/80 truncate">' + escapeHtml(t.meta) + '</span>' +
                    '<span class="flex items-center justify-between gap-2 mt-0.5">' +
                        '<span class="text-xs text-slate-400 truncate">' + escapeHtml(t.preview) + '</span>' +
                        unreadHtml +
                    '</span>' +
                '</span>' +
            '</button>';
        }).join('');
    }

    async function openChatThread(thread, silent) {
        state.chat.active = thread;
        if ($('chat-shell')) $('chat-shell').classList.add('has-active-thread');
        if ($('chat-empty-state')) $('chat-empty-state').classList.add('hidden');
        if ($('chat-active-pane')) $('chat-active-pane').classList.remove('hidden');
        if ($('chat-conv-title')) $('chat-conv-title').textContent = thread.label;
        if ($('chat-conv-meta')) $('chat-conv-meta').textContent = thread.meta;
        if ($('chat-conv-badge')) $('chat-conv-badge').textContent = thread.kind === 'intern' ? 'Intern' : 'Support Guest';
        renderChatThreads();

        try {
            const url = thread.kind === 'intern'
                ? '/api/admin/chat/intern/' + encodeURIComponent(thread.id)
                : '/api/admin/guest-messages/' + encodeURIComponent(thread.id);
            const res = await api(url);
            const msgs = res.data || [];
            renderChatMessages(msgs, thread.kind);
            if (!silent) loadChatThreads(true);
        } catch (err) {
            if (!silent) toast('Failed to load messages: ' + err.message, true);
        }
    }

    function renderChatMessages(msgs, kind) {
        const box = $('chat-messages-box');
        if (!box) return;
        if (!msgs.length) {
            box.innerHTML = '<div class="dash-empty">No messages in this conversation yet. Send a message below to start.</div>';
            return;
        }
        const wasNearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
        box.innerHTML = msgs.map((m) => {
            const isOutgoing = kind === 'guest'
                ? m.sender === 'support'
                : (m.sender_role === 'admin' || m.sender_user_id === state.user?.id);
            const ts = m.created_at ? new Date(m.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
            const img = m.image_url ? '<img src="' + escapeHtml(m.image_url) + '" alt="Attachment" onerror="this.remove()">' : '';
            return '<div class="chat-bubble ' + (isOutgoing ? 'outgoing' : 'incoming') + '">' +
                img +
                '<div>' + escapeHtml(m.body || '') + '</div>' +
                '<span class="chat-bubble-time">' + escapeHtml(ts) + '</span>' +
            '</div>';
        }).join('');
        if (wasNearBottom || box.scrollTop === 0) {
            box.scrollTop = box.scrollHeight;
        }
    }

    function bindChatUi() {
        if ($('chat-mobile-back')) {
            $('chat-mobile-back').addEventListener('click', () => {
                if ($('chat-shell')) $('chat-shell').classList.remove('has-active-thread');
            });
        }
        if ($('chat-refresh-btn')) {
            $('chat-refresh-btn').addEventListener('click', async () => {
                const btn = $('chat-refresh-btn');
                const orig = btn.textContent;
                btn.disabled = true;
                btn.textContent = 'Refreshing...';
                try {
                    await loadChatThreads();
                    if (state.chat.active) await openChatThread(state.chat.active);
                    toast('Inbox refreshed');
                } finally {
                    btn.disabled = false;
                    btn.textContent = orig;
                }
            });
        }

        document.querySelectorAll('[data-chat-filter]').forEach((btn) => {
            btn.addEventListener('click', () => {
                state.chat.filter = btn.getAttribute('data-chat-filter') || 'all';
                document.querySelectorAll('[data-chat-filter]').forEach((b) => b.classList.toggle('active', b === btn));
                renderChatThreads();
            });
        });

        if ($('chat-search-input')) {
            $('chat-search-input').addEventListener('input', (e) => {
                state.chat.search = e.target.value.trim();
                renderChatThreads();
            });
        }

        document.addEventListener('click', (e) => {
            const item = e.target.closest('.chat-thread-item');
            if (!item) return;
            openChatThread({
                kind: item.getAttribute('data-chat-kind'),
                id: item.getAttribute('data-chat-id'),
                label: item.getAttribute('data-chat-label'),
                meta: item.getAttribute('data-chat-meta'),
            });
        });

        if ($('chat-reply-form')) {
            $('chat-reply-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                if (!state.chat.active) return;
                const input = $('chat-reply-input');
                const body = (input.value || '').trim();
                if (!body) return;
                const btn = $('chat-reply-btn');
                btn.disabled = true;
                try {
                    if (state.chat.active.kind === 'guest') {
                        await api('/api/admin/guest-messages', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: state.chat.active.id, body }),
                        });
                    } else {
                        await api('/api/admin/messages', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ internId: state.chat.active.id, body }),
                        });
                    }
                    input.value = '';
                    await openChatThread(state.chat.active, true);
                    await loadChatThreads(true);
                } catch (err) {
                    toast('Send failed: ' + err.message, true);
                } finally {
                    btn.disabled = false;
                    input.focus();
                }
            });
        }
    }

    /* ---------- profile dropdown & modal ---------- */
    function closeProfileMenu() {
        const menu = $('admin-profile-menu');
        const trigger = $('admin-profile-trigger');
        if (menu) menu.classList.add('hidden');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
    }

    async function openProfileModal() {
        closeProfileMenu();
        try {
            const res = await api('/api/admin/profile');
            if (res.data) state.profile = res.data;
        } catch (err) {
            toast('Could not load profile: ' + err.message, true);
            return;
        }
        const p = state.profile || {};
        $('profile-email').value = p.email || state.user?.email || '';
        $('profile-role').value = p.role || state.user?.role || 'admin';
        $('profile-name').value = p.full_name || '';
        $('profile-phone').value = p.phone || '';
        $('profile-country').value = p.country || '';
        $('profile-city').value = p.city || '';
        $('admin-profile-overlay').classList.remove('hidden');
        setTimeout(() => $('profile-name').focus(), 50);
    }

    function closeProfileModal() {
        $('admin-profile-overlay').classList.add('hidden');
    }

    function bindProfileUi() {
        const trigger = $('admin-profile-trigger');
        const menu = $('admin-profile-menu');
        if (trigger && menu) {
            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                closeSettingsMenu();
                const isHidden = menu.classList.contains('hidden');
                menu.classList.toggle('hidden', !isHidden);
                trigger.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
            });
            document.addEventListener('click', (e) => {
                if (!menu.classList.contains('hidden') && !menu.contains(e.target) && !trigger.contains(e.target)) {
                    closeProfileMenu();
                }
            });
        }

        if ($('admin-open-profile-btn')) {
            $('admin-open-profile-btn').addEventListener('click', openProfileModal);
        }
        if ($('admin-profile-close')) {
            $('admin-profile-close').addEventListener('click', closeProfileModal);
        }
        if ($('admin-profile-cancel')) {
            $('admin-profile-cancel').addEventListener('click', closeProfileModal);
        }
        if ($('admin-profile-overlay')) {
            $('admin-profile-overlay').addEventListener('click', (e) => {
                if (e.target === $('admin-profile-overlay')) closeProfileModal();
            });
        }

        if ($('admin-profile-form')) {
            $('admin-profile-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const btn = $('admin-profile-save');
                btn.disabled = true;
                btn.textContent = 'Saving...';
                try {
                    const res = await api('/api/admin/profile', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            full_name: $('profile-name').value.trim(),
                            phone: $('profile-phone').value.trim(),
                            country: $('profile-country').value.trim(),
                            city: $('profile-city').value.trim(),
                        }),
                    });
                    state.profile = res.data;
                    updateProfileHeader(res.data);
                    closeProfileModal();
                    toast(res.message || 'Profile saved');
                } catch (err) {
                    toast(err.message || 'Failed to save profile', true);
                } finally {
                    btn.disabled = false;
                    btn.textContent = 'Save Profile';
                }
            });
        }
    }

    /* ---------- applications ---------- */
    async function refreshApplications(showFeedback) {
        try {
            const qs = state.appFilter ? '?status=' + encodeURIComponent(state.appFilter) : '';
            const res = await api('/api/admin/applications' + qs);
            state.applications = res.data || [];
            renderApplications(res.summary);
            if (showFeedback) toast('Applications refreshed');
            return true;
        } catch (err) {
            if (err.status === 401) {
                showView('admin-login-view');
                toast('Session expired. Please sign in again.', true);
                return false;
            }
            toast('Failed to load applications: ' + err.message, true);
            return false;
        }
    }

    function renderApplications(summary) {
        if (summary) {
            if ($('apps-stat-total')) $('apps-stat-total').textContent = summary.total ?? 0;
            if ($('apps-stat-pending')) $('apps-stat-pending').textContent = summary.pending ?? 0;
            if ($('apps-stat-approved')) $('apps-stat-approved').textContent = summary.approved ?? 0;
            if ($('apps-stat-rejected')) $('apps-stat-rejected').textContent = summary.rejected ?? 0;
            const navBadge = $('nav-apps-pending');
            if (navBadge) {
                const p = Number(summary.pending || 0);
                navBadge.textContent = p > 99 ? '99+' : String(p);
                navBadge.classList.toggle('hidden', p <= 0);
            }
        }
        const tbody = $('apps-tbody');
        if (!tbody) return;
        if (!state.applications.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="admin-empty">No applications match the current filter.</td></tr>';
            return;
        }
        tbody.innerHTML = state.applications.map((a) => {
            const name = a.full_name || a.email?.split('@')[0] || 'Applicant';
            const course = a.track_title || a.course_title || 'Internship';
            const dt = a.applied_at ? new Date(a.applied_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
            const st = (a.status || 'pending').toLowerCase();
            const badgeCls = st === 'approved' ? 'badge-active' : st === 'rejected' ? 'badge-revoked' : 'badge-pending';
            const payMeta = [a.payment_method, a.payment_reference].filter(Boolean).join(' · ');
            const proofHtml = a.payment_screenshot_url
                ? '<button type="button" class="admin-proof-btn" data-proof-app-id="' + escapeHtml(a.id) + '">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>' +
                    '<span>View Receipt</span>' +
                  '</button>' + (payMeta ? '<div class="text-[11px] text-slate-400 mt-1.5">' + escapeHtml(payMeta) + '</div>' : '')
                : '<span class="text-xs text-slate-500">No screenshot</span>';
            const actionsHtml = st === 'pending'
                ? '<button type="button" class="admin-action-btn approve" data-app-decide="approve" data-app-id="' + escapeHtml(a.id) + '">Approve</button> ' +
                  '<button type="button" class="admin-action-btn danger" data-app-decide="reject" data-app-id="' + escapeHtml(a.id) + '">Reject</button>'
                : '<span class="text-xs text-slate-500 capitalize">' + escapeHtml(st) + '</span>';
            return '<tr>' +
                '<td class="admin-cell-primary"><div class="font-semibold text-white">' + escapeHtml(name) + '</div><div class="text-xs text-slate-400">' + escapeHtml(a.email || '') + '</div></td>' +
                '<td class="text-slate-200 font-medium" data-label="Course">' + escapeHtml(course) + '</td>' +
                '<td data-label="Payment">' + proofHtml + '</td>' +
                '<td class="text-xs text-slate-300 whitespace-nowrap" data-label="Submitted">' + escapeHtml(dt) + '</td>' +
                '<td data-label="Status"><span class="badge ' + badgeCls + '">' + escapeHtml(st) + '</span></td>' +
                '<td class="admin-col-actions" data-label="Actions">' + actionsHtml + '</td>' +
            '</tr>';
        }).join('');
    }

    function openProofModal(app) {
        if (!app || !app.payment_screenshot_url) return;
        const overlay = $('admin-proof-overlay');
        if (!overlay) return;
        const name = app.full_name || app.email || 'Applicant';
        const course = app.track_title || app.course_title || 'Internship';
        const payMeta = [app.payment_method, app.payment_reference].filter(Boolean).join(' · ');
        $('proof-modal-title').textContent = 'Payment Proof — ' + name;
        $('proof-modal-meta').textContent = course + (app.email ? ' · ' + app.email : '') + (payMeta ? ' · ' + payMeta : '');
        const imgEl = $('proof-modal-img');
        const errEl = $('proof-modal-img-error');
        if (errEl) errEl.classList.add('hidden');
        imgEl.classList.remove('hidden');
        imgEl.onerror = () => {
            imgEl.classList.add('hidden');
            if (errEl) errEl.classList.remove('hidden');
        };
        imgEl.src = app.payment_screenshot_url;
        $('proof-modal-open').href = app.payment_screenshot_url;
        const actions = $('proof-modal-actions');
        if ((app.status || '').toLowerCase() === 'pending') {
            actions.innerHTML =
                '<button type="button" class="admin-action-btn approve" data-app-decide="approve" data-app-id="' + escapeHtml(app.id) + '">Approve Application</button>' +
                '<button type="button" class="admin-action-btn danger" data-app-decide="reject" data-app-id="' + escapeHtml(app.id) + '">Reject</button>';
        } else {
            actions.innerHTML = '<span class="badge ' + (app.status === 'approved' ? 'badge-active' : 'badge-revoked') + '">' + escapeHtml(app.status || '') + '</span>';
        }
        overlay.classList.remove('hidden');
    }

    function closeProofModal() {
        const overlay = $('admin-proof-overlay');
        if (overlay) overlay.classList.add('hidden');
    }

    async function decideApplication(id, action, btn) {
        if (action === 'reject' && !window.confirm('Reject this application? The applicant will not get Intern Portal access.')) return;
        if (btn) {
            btn.disabled = true;
            btn.textContent = action === 'approve' ? 'Approving...' : 'Rejecting...';
        }
        try {
            const res = await api('/api/admin/applications/' + encodeURIComponent(id) + '/decide', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action }),
            });
            closeProofModal();
            toast(res.message || (action === 'approve' ? 'Application approved' : 'Application rejected'));
            await loadDashboard();
        } catch (err) {
            if (btn) {
                btn.disabled = false;
                btn.textContent = action === 'approve' ? 'Approve' : 'Reject';
            }
            toast(err.message || 'Action failed', true);
        }
    }

    function bindApplicationsUi() {
        if ($('apps-edit-payment-btn')) {
            $('apps-edit-payment-btn').addEventListener('click', () => activateSitePage('payment'));
        }
        if ($('apps-refresh-btn')) {
            $('apps-refresh-btn').addEventListener('click', async () => {
                const btn = $('apps-refresh-btn');
                const orig = btn.textContent;
                btn.disabled = true;
                btn.textContent = 'Refreshing...';
                try {
                    await refreshApplications(true);
                } finally {
                    btn.disabled = false;
                    btn.textContent = orig;
                }
            });
        }
        if ($('admin-proof-close')) {
            $('admin-proof-close').addEventListener('click', closeProofModal);
        }
        if ($('admin-proof-overlay')) {
            $('admin-proof-overlay').addEventListener('click', (e) => {
                if (e.target === $('admin-proof-overlay')) closeProofModal();
            });
        }
        document.addEventListener('click', (e) => {
            const pill = e.target.closest('[data-app-status]');
            if (pill) {
                document.querySelectorAll('[data-app-status]').forEach((b) => b.classList.remove('active'));
                pill.classList.add('active');
                state.appFilter = pill.getAttribute('data-app-status') || '';
                refreshApplications();
                return;
            }
            const proofBtn = e.target.closest('[data-proof-app-id]');
            if (proofBtn) {
                const id = proofBtn.getAttribute('data-proof-app-id');
                const app = state.applications.find((x) => String(x.id) === String(id));
                openProofModal(app);
                return;
            }
            const decBtn = e.target.closest('[data-app-decide]');
            if (decBtn) {
                decideApplication(decBtn.getAttribute('data-app-id'), decBtn.getAttribute('data-app-decide'), decBtn);
            }
        });
    }

    /* ---------- payment details settings ---------- */
    let paymentMethodsDraft = [];

    function populatePaymentEditor() {
        const pay = state.pages.payment || {};
        if ($('pay-heading')) $('pay-heading').value = pay.heading || 'Complete Payment & Upload Proof';
        if ($('pay-instructions')) $('pay-instructions').value = pay.instructions || '';
        paymentMethodsDraft = Array.isArray(pay.methods)
            ? pay.methods.map((m) => ({
                name: m.name || '',
                account_number: m.account_number || '',
                account_title: m.account_title || '',
                note: m.note || '',
                enabled: m.enabled !== false,
            }))
            : [];
        renderPaymentMethodsList();
    }

    function renderPaymentMethodsList() {
        const box = $('pay-methods-list');
        if (!box) return;
        if (!paymentMethodsDraft.length) {
            box.innerHTML = '<div class="dash-empty">No payment methods configured yet. Click "+ Add Payment Method" above.</div>';
            return;
        }
        box.innerHTML = paymentMethodsDraft.map((m, idx) =>
            '<div class="home-edit-row space-y-3" data-pay-idx="' + idx + '">' +
                '<div class="flex items-center justify-between flex-wrap gap-2">' +
                    '<label class="admin-check">' +
                        '<input type="checkbox" data-pay-field="enabled"' + (m.enabled !== false ? ' checked' : '') + '>' +
                        '<span class="font-semibold text-white">Method #' + (idx + 1) + ' (Enabled)</span>' +
                    '</label>' +
                    '<button type="button" class="admin-action-btn danger" data-pay-remove="' + idx + '">Remove</button>' +
                '</div>' +
                '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
                    '<div>' +
                        '<label class="admin-label">Method Name *</label>' +
                        '<input type="text" class="admin-input" data-pay-field="name" value="' + escapeHtml(m.name) + '" placeholder="e.g. JazzCash, EasyPaisa, Meezan Bank" required>' +
                    '</div>' +
                    '<div>' +
                        '<label class="admin-label">Account Number / IBAN *</label>' +
                        '<input type="text" class="admin-input font-mono" data-pay-field="account_number" value="' + escapeHtml(m.account_number) + '" placeholder="e.g. 0300-0000000 or PK00 MEZN ...">' +
                    '</div>' +
                    '<div>' +
                        '<label class="admin-label">Account Title</label>' +
                        '<input type="text" class="admin-input" data-pay-field="account_title" value="' + escapeHtml(m.account_title) + '" placeholder="e.g. ElevateDev Tech">' +
                    '</div>' +
                    '<div>' +
                        '<label class="admin-label">Short Note</label>' +
                        '<input type="text" class="admin-input" data-pay-field="note" value="' + escapeHtml(m.note) + '" placeholder="e.g. Send screenshot with Transaction ID">' +
                    '</div>' +
                '</div>' +
            '</div>'
        ).join('');
    }

    function syncPaymentDraftFromDom() {
        const rows = document.querySelectorAll('#pay-methods-list [data-pay-idx]');
        paymentMethodsDraft = Array.from(rows).map((row) => ({
            name: row.querySelector('[data-pay-field="name"]')?.value.trim() || '',
            account_number: row.querySelector('[data-pay-field="account_number"]')?.value.trim() || '',
            account_title: row.querySelector('[data-pay-field="account_title"]')?.value.trim() || '',
            note: row.querySelector('[data-pay-field="note"]')?.value.trim() || '',
            enabled: Boolean(row.querySelector('[data-pay-field="enabled"]')?.checked),
        }));
    }

    function bindPaymentEditorUi() {
        if ($('pay-add-method-btn')) {
            $('pay-add-method-btn').addEventListener('click', () => {
                syncPaymentDraftFromDom();
                paymentMethodsDraft.push({ name: '', account_number: '', account_title: '', note: '', enabled: true });
                renderPaymentMethodsList();
            });
        }
        document.addEventListener('click', (e) => {
            const rm = e.target.closest('[data-pay-remove]');
            if (!rm) return;
            syncPaymentDraftFromDom();
            const idx = Number(rm.getAttribute('data-pay-remove'));
            paymentMethodsDraft.splice(idx, 1);
            renderPaymentMethodsList();
        });
        const form = $('payment-settings-form');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                syncPaymentDraftFromDom();
                const validMethods = paymentMethodsDraft.filter((m) => m.name);
                if (!validMethods.length) {
                    toast('Add at least one payment method with a name', true);
                    return;
                }
                const btn = $('pay-save-btn');
                if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
                try {
                    const payload = {
                        heading: $('pay-heading')?.value.trim() || 'Complete Payment & Upload Proof',
                        instructions: $('pay-instructions')?.value.trim() || '',
                        methods: validMethods,
                    };
                    const res = await api('/api/admin/pages/payment', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                    });
                    state.pages.payment = res.data || payload;
                    populatePaymentEditor();
                    toast('Payment details saved');
                } catch (err) {
                    toast(err.message || 'Failed to save payment details', true);
                } finally {
                    if (btn) { btn.disabled = false; btn.textContent = 'Save Payment Details'; }
                }
            });
        }
    }

    function boot() {
        bindTabs();
        bindLoginForm();
        bindActions();
        bindApplicationsUi();
        bindPageForms();
        bindHomeEditorUi();
        bindPaymentEditorUi();
        bindUsersUi();
        bindProfileUi();
        bindVerificationsUi();
        bindChatUi();
        checkAuth();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
