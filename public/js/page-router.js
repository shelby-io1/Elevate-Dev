(function () {
    function resolvePath(path) {
        if (!path) return path;
        
        // Handle root path
        if (path === '/') {
            return window.location.protocol === 'file:' ? 'index.html' : path;
        }

        // If running locally (file://, localhost, or local IP), append .html if it's missing
        const isLocal = window.location.protocol === 'file:' || 
                        window.location.hostname === 'localhost' || 
                        window.location.hostname === '127.0.0.1' || 
                        window.location.hostname.startsWith('192.168.') ||
                        window.location.hostname.startsWith('10.') ||
                        window.location.hostname.endsWith('.local');

        if (isLocal) {
            if (path.startsWith('/')) path = path.slice(1);
            if (!path.endsWith('.html') && !path.includes('.') && !path.includes('?')) {
                return path + '.html';
            }
        }
        return path;
    }

    const routeToPage = {
        '#home': 'index.html',
        '#internships': 'internships.html',
        '#training-courses': 'training.html',
        '#contact-us': 'contact.html',
        '#privacy-policy': 'privacy.html',
        '#about-us': 'about.html',
        '#team': 'team.html',
        '#verification': 'verification.html'
    };

    const idToPage = {
        'nav-verification': 'verification.html',
        'nav-verification-mobile': 'verification.html',
        'hero-verify-btn': 'verification.html'
    };

    function openPage(page) {
        if (!page) return;
        window.location.href = resolvePath(page);
    }

    function tryOpenFromHash(hash) {
        const page = routeToPage[hash];
        if (page) {
            openPage(page);
            return true;
        }
        return false;
    }

    document.addEventListener('click', function (event) {
        const target = event.target;
        if (!target) return;

        const byId = target.closest('[id]');
        if (byId && idToPage[byId.id]) {
            event.preventDefault();
            event.stopImmediatePropagation();
            openPage(idToPage[byId.id]);
            return;
        }

        const link = target.closest('a[href]');
        if (link) {
            const href = link.getAttribute('href') || '';

            // Never intercept API calls, emails, phone links or external URLs
            if (href.startsWith('/api/') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('http')) {
                return;
            }

            // Support opening pages directly via file:// by converting /page.html to page.html
            if (window.location.protocol === 'file:' && href.startsWith('/')) {
                event.preventDefault();
                event.stopImmediatePropagation();
                openPage(href);
                return;
            }

            if (href.startsWith('#') && tryOpenFromHash(href)) {
                event.preventDefault();
                event.stopImmediatePropagation();
                return;
            }
            
            // If it's a clean URL (no extension) and it's a relative path to the same site
            if (!href.startsWith('http') && !href.startsWith('#') && !href.includes('.') && href.trim() !== '') {
                event.preventDefault();
                event.stopImmediatePropagation();
                openPage(href);
                return;
            }

            // In multi-page mode, always open direct html links explicitly.
            if (/\.html($|[?#])/i.test(href)) {
                event.preventDefault();
                event.stopImmediatePropagation();
                openPage(href);
                return;
            }
        }

        const button = target.closest('button[onclick]');
        if (button) {
            const inline = button.getAttribute('onclick') || '';
            
            // Intercept window.location.href buttons to apply our smart routing
            const match = inline.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/);
            if (match) {
                let href = match[1];
                if (!href.startsWith('http') && !href.startsWith('#')) {
                    if (href.endsWith('.html')) {
                        href = href.replace('.html', '');
                    }
                    if (!href.startsWith('/')) {
                        href = '/' + href;
                    }
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    openPage(href);
                    return;
                }
            }

            if (inline.includes("#internships")) {
                event.preventDefault();
                openPage('internships.html');
                return;
            }
            if (inline.includes("#contact-us")) {
                event.preventDefault();
                openPage('contact.html');
                return;
            }
        }
    }, true);

    if (typeof window.printSiteMap !== 'function') {
        window.printSiteMap = function () {
            const links = Array.from(document.querySelectorAll('a[href]'));
            const siteMap = links
                .map(function (link) {
                    return {
                        text: (link.textContent || '').trim().replace(/\s+/g, ' '),
                        href: link.getAttribute('href') || ''
                    };
                })
                .filter(function (item) {
                    return item.text && item.href;
                })
                .filter(function (item, index, arr) {
                    return arr.findIndex(function (x) {
                        return x.text === item.text && x.href === item.href;
                    }) === index;
                });

            console.group('Site Map');
            console.table(siteMap);
            console.groupEnd();
            return siteMap;
        };
    }
})();

