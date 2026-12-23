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
        const res = await fetch(path, Object.assign({ credentials: 'same-origin' }, options));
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
        el.textContent = message;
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
            const body = await api('/api/auth/me');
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
        try { await api('/api/auth/signout', { method: 'POST' }); } catch (e) { /* ignore */ }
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
                await api('/api/auth/signin', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password }),
                });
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
        about: 'About Us',
        team: 'Our Team',
        contact: 'Contact Us',
        privacy: 'Privacy Policy',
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
        document.querySelectorAll('.admin-panel').forEach((p) => {
            p.classList.toggle('active', p.id === 'tab-' + name);
        });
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
        closeMobileNav();
    }

    function bindTabs() {
        document.querySelectorAll('.admin-tab').forEach((tab) => {
            tab.addEventListener('click', () => {
                activateMainTab(tab.getAttribute('data-tab'));
                closeSettingsMenu();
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

    /* ---------- overview ---------- */
    async function loadDashboard() {
        try {
            const [stats, tracksBody, coursesBody, pagesBody] = await Promise.all([
                api('/api/admin/stats'),
                api('/api/admin/tracks'),
                api('/api/admin/courses'),
                api('/api/admin/pages').catch(() => ({ data: {} })),
            ]);
            const d = stats.data || {};
            $('stat-tracks').textContent = (tracksBody.data || []).filter((t) => t.is_active !== false).length;
            $('stat-courses').textContent = (coursesBody.data || []).filter((c) => c.is_active !== false).length;
            $('stat-interns').textContent = d.activeInterns != null ? d.activeInterns : (d.interns || '-');
            $('stat-pending').textContent = d.pendingApplications != null ? d.pendingApplications : '-';
            state.tracks = tracksBody.data || [];
            state.courses = coursesBody.data || [];
            state.pages = pagesBody.data || {};
            renderTracks();
            renderCourses();
            populatePageForms();
        } catch (err) {
            toast('Failed to load dashboard: ' + err.message, true);
        }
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
            tbody.innerHTML = '<tr><td colspan="4" class="admin-empty">No internship tracks yet. Add one to get started.</td></tr>';
            return;
        }
        tbody.innerHTML = state.tracks.map((t) => {
            const badge = t.is_active === false ? '<span class="badge badge-inactive">Hidden</span>' : '<span class="badge badge-active">Active</span>';
            const img = t.image ? '<img class="admin-img" src="' + escapeHtml(t.image) + '" alt="" onerror="this.remove()">' : '';
            return '<tr>' +
                '<td><div class="admin-title-wrap">' + img + '<span class="admin-title-cell">' + escapeHtml(t.title) + '</span></div></td>' +
                '<td class="text-slate-300">' + escapeHtml(t.category) + '</td>' +
                '<td>' + badge + '</td>' +
                '<td class="admin-col-actions">' +
                    '<button type="button" class="admin-action-btn" data-edit-type="track" data-edit-id="' + t.id + '">Edit</button> ' +
                    '<button type="button" class="admin-action-btn danger" data-del-type="track" data-del-id="' + t.id + '" data-del-title="' + escapeHtml(t.title) + '">Delete</button>' +
                '</td></tr>';
        }).join('');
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
        state.editing = { type, id: item ? item.id : null };

        const isCourse = type === 'course';
        $('item-course-fields').classList.toggle('hidden', !isCourse);
        $('admin-modal-title').textContent = isCourse
            ? (item ? 'Edit Course' : 'Add Course')
            : (item ? 'Edit Track' : 'Add Track');

        $('item-title').value = item ? item.title : '';
        $('item-category').value = item ? (item.category || '') : '';
        $('item-description').value = item ? (item.description || '') : '';
        $('item-image').value = item ? (item.image || '') : '';
        $('item-active').checked = item ? item.is_active !== false : true;
        $('item-duration').value = item && item.duration_weeks != null ? item.duration_weeks : '';
        $('item-price').value = item && item.price_pkr != null ? item.price_pkr : '';
        $('item-original-price').value = item && item.original_price_pkr != null ? item.original_price_pkr : '';

        $('admin-item-error').classList.add('hidden');

        const cats = isCourse ? COURSE_CATEGORIES : TRACK_CATEGORIES;
        $('category-suggestions').innerHTML = cats.map((c) => '<option value="' + escapeHtml(c) + '"></option>').join('');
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

        const payload = {
            title,
            category: $('item-category').value.trim(),
            description: $('item-description').value.trim(),
            image: $('item-image').value.trim(),
            is_active: $('item-active').checked,
        };
        if (editing.type === 'course') {
            payload.duration_weeks = $('item-duration').value ? parseInt($('item-duration').value, 10) : null;
            payload.price_pkr = $('item-price').value ? parseInt($('item-price').value, 10) : null;
            payload.original_price_pkr = $('item-original-price').value ? parseInt($('item-original-price').value, 10) : null;
        }

        const path = '/api/admin/' + editing.type + 's' + (editing.id ? '/' + editing.id : '');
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
            if (e.target.closest('#tracks-add-btn')) { openModal('track', null); return; }
            if (e.target.closest('#courses-add-btn')) { openModal('course', null); return; }
            if (e.target.closest('#admin-modal-close') || e.target.closest('#admin-item-cancel')) { closeModal(); return; }
            if (e.target === $('admin-modal-overlay')) { closeModal(); return; }
            if (e.target.closest('#admin-refresh-btn')) { loadDashboard(); return; }
        });

        $('admin-item-form').addEventListener('submit', (e) => {
            e.preventDefault();
            saveItem();
        });

        $('admin-signout-btn').addEventListener('click', handleSignout);

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (!$('admin-modal-overlay').classList.contains('hidden')) closeModal();
                if ($('admin-profile-overlay') && !$('admin-profile-overlay').classList.contains('hidden')) closeProfileModal();
                closeProfileMenu();
                closeSettingsMenu();
                closeMobileNav();
            }
        });
    }

    /* ---------- boot ---------- */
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

    function boot() {
        bindTabs();
        bindLoginForm();
        bindActions();
        bindPageForms();
        bindProfileUi();
        checkAuth();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
