// ElevateDev Apply wiring — routes every "Apply Now" button to the in-app apply page.
(function () {
    function isLegacyApplyLink(link) {
        const href = (link.getAttribute('href') || '').toLowerCase();
        return href.includes('forms.gle') || href.includes('docs.google.com') || href.includes('viewform');
    }

    // Best-effort static rewrite so the URLs are crawler-friendly.
    function rewriteStatic() {
        document.querySelectorAll('a[href]').forEach((a) => {
            if (isLegacyApplyLink(a)) {
                a.setAttribute('href', 'apply.html');
                a.setAttribute('target', '_self');
            }
        });
    }

    function resolveType() {
        const trainingDetail = document.getElementById('training-detail');
        const trainingVisible = trainingDetail && !trainingDetail.classList.contains('hidden') && !trainingDetail.hasAttribute('hidden');
        if (trainingVisible) return 'training';
        return 'internship';
    }

    function resolveTitle(link) {
        const fromAttr = link.getAttribute('data-title');
        if (fromAttr) return fromAttr.trim();

        const cardTitle = link.closest('.career-card') ? link.closest('.career-card').querySelector('h3') : null;
        if (cardTitle && cardTitle.textContent.trim()) return cardTitle.textContent.trim();

        const detailTitle = document.querySelector('#internship-detail-title, #career-detail-title');
        if (detailTitle && detailTitle.textContent.trim()) return detailTitle.textContent.trim();

        // Course selector: grab the currently selected option label.
        const selector = document.querySelector('select');
        if (selector && selector.selectedOptions && selector.selectedOptions[0]) {
            return selector.selectedOptions[0].textContent.trim();
        }
        return '';
    }

    document.addEventListener('click', function (e) {
        const link = e.target.closest('a[href]');
        if (!link) return;
        const href = (link.getAttribute('href') || '').toLowerCase();
        if (href.includes('apply.html')) return; // already points to the app
        if (!isLegacyApplyLink(link)) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        const qs = new URLSearchParams();
        qs.set('type', resolveType());
        const title = resolveTitle(link);
        if (title) qs.set('title', title);
        window.location.href = 'apply.html?' + qs.toString();
    }, true);

    document.addEventListener('DOMContentLoaded', rewriteStatic);
})();
