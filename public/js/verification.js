const VERIFY_API_URL = "/api/verify";

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('verification-form');
    const inputField = document.getElementById('verify-input');

    const btnText = document.getElementById('verify-btn-text');
    const btnSpinner = document.getElementById('verify-btn-spinner');
    const verifyBtn = document.getElementById('verify-btn');
    const verifyBtnProgress = document.getElementById('verify-btn-progress');

    const resultSection = document.getElementById('verification-result');
    const resultValid = document.getElementById('result-valid');
    const resultInvalid = document.getElementById('result-invalid');
    const resultPending = document.getElementById('result-pending');
    const resultSubmit = document.getElementById('result-submit');

    const resName = document.getElementById('res-name');
    const resDomain = document.getElementById('res-domain');
    const resIssueDate = document.getElementById('res-issue-date');
    const resId = document.getElementById('res-id');
    const resLink = document.getElementById('res-link');
    const resPendingDate = document.getElementById('res-pending-date');

    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const inputValue = inputField.value.trim();
        if (!inputValue) return;

        const isEmail = inputValue.includes('@');
        const queryParam = isEmail
            ? `email=${encodeURIComponent(inputValue)}`
            : `studentId=${encodeURIComponent(inputValue)}`;

        // UI Loading State
        verifyBtn.disabled = true;
        btnText.textContent = "Verifying...";
        btnText.classList.replace('text-slate-300', 'text-white');
        btnSpinner.classList.remove('hidden');
        resultSection.classList.add('hidden');
        resultValid.classList.add('hidden');
        resultInvalid.classList.add('hidden');
        if (resultPending) resultPending.classList.add('hidden');
        if (resultSubmit) resultSubmit.classList.add('hidden');

        if (verifyBtnProgress) {
            verifyBtnProgress.style.transitionDuration = '1500ms';
            verifyBtnProgress.style.width = '90%';
        }

        try {
            const response = await fetch(`${VERIFY_API_URL}?${queryParam}`);
            let body;
            try { body = await response.json(); } catch { body = null; }

            if (verifyBtnProgress) {
                verifyBtnProgress.style.transitionDuration = '300ms';
                verifyBtnProgress.style.width = '100%';
            }
            await new Promise(resolve => setTimeout(resolve, 300));

            verifyBtn.disabled = false;
            btnText.textContent = "Verify Certificate";
            btnText.classList.replace('text-white', 'text-slate-300');
            btnSpinner.classList.add('hidden');
            resultSection.classList.remove('hidden');

            if (verifyBtnProgress) {
                verifyBtnProgress.style.transitionDuration = '0ms';
                verifyBtnProgress.style.width = '0%';
            }

            const ok = body && body.success === true;
            const payload = ok ? body.data : null;
            const status = payload ? payload.status : 'not_found';

            if (!ok || !payload || status === 'not_found') {
                resultInvalid.classList.remove('hidden');
                return;
            }

            const studentId = payload.studentId || payload.certificateId || '';
            resName.textContent = payload.fullName || payload.firstName || 'Student';
            resDomain.textContent = payload.domain || payload.course || 'Internship Program';
            resId.textContent = studentId;

            if (payload.endDate) {
                const d = new Date(payload.endDate + (String(payload.endDate).includes('T') ? '' : 'T00:00:00'));
                if (!isNaN(d.getTime())) {
                    resIssueDate.textContent = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
                } else {
                    resIssueDate.textContent = payload.endDate;
                }
            } else {
                resIssueDate.textContent = 'N/A';
            }

            if (status === 'valid') {
                if (studentId) {
                    resLink.href = `/api/verify/certificate?studentId=${encodeURIComponent(studentId)}`;
                    resLink.textContent = 'View Original Certificate';
                } else {
                    resLink.href = '#';
                    resLink.textContent = 'View Original Certificate';
                }
                try {
                    sessionStorage.setItem('elevatedev_verification_data', JSON.stringify(payload));
                } catch (e) {}
                resultValid.classList.remove('hidden');
            } else if (status === 'pending') {
                if (resPendingDate) resPendingDate.textContent = resIssueDate.textContent || 'N/A';
                resultPending.classList.remove('hidden');
            } else if (status === 'submit-needed') {
                const submitLink = resultSubmit.querySelector('a');
                if (submitLink) {
                    submitLink.href = '/login.html?next=/intern-portal.html';
                    submitLink.textContent = 'Login to Portal';
                }
                resultSubmit.classList.remove('hidden');
            } else {
                resultInvalid.classList.remove('hidden');
            }
        } catch (error) {
            console.error("Verification Error:", error);
            verifyBtn.disabled = false;
            btnText.textContent = "Verify Certificate";
            btnText.classList.replace('text-white', 'text-slate-300');
            btnSpinner.classList.add('hidden');
            if (verifyBtnProgress) {
                verifyBtnProgress.style.transitionDuration = '0ms';
                verifyBtnProgress.style.width = '0%';
            }
            resultSection.classList.remove('hidden');
            resultInvalid.classList.remove('hidden');
        }
    });
});
