// =============================================
// ElevateDev Intern Portal (rewritten for Node API)
// =============================================

let currentPortalEmail = '';
let portalUser = null;
let portalData = null;
let chatPollTimer = null;
let chatHistory = [];
let selectedChatImage = null;

const $ = (id) => document.getElementById(id);

// ---------- Auth / Session ----------
async function apiGet(path) {
  const res = await fetch(path, { credentials: 'same-origin' });
  let body;
  try { body = await res.json(); } catch { body = null; }
  return { status: res.status, body };
}

async function apiPost(path, payload) {
  const res = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
  let body;
  try { body = await res.json(); } catch { body = null; }
  return { status: res.status, body };
}

function showError(msg) {
  const el = $('ol-error');
  if (!el) return;
  el.textContent = msg || 'Something went wrong. Please try again.';
  el.classList.remove('hidden');
}

function clearError() {
  const el = $('ol-error');
  if (el) el.classList.add('hidden');
}

function showLoading(text, percent) {
  const overlay = $('ol-loading-overlay');
  if (!overlay) return;
  overlay.classList.remove('hidden');
  overlay.style.display = 'flex';
  const t = $('ol-overlay-text');
  const p = $('ol-overlay-percent');
  if (t) t.textContent = text || 'Loading...';
  if (p) p.textContent = (percent || '') + '%';
}

function hideLoading() {
  const overlay = $('ol-loading-overlay');
  if (!overlay) return;
  overlay.classList.add('hidden');
  overlay.style.display = 'none';
}

function setPortalChromeVisible(visible) {
  if (!$('ol-search') && !$('ol-result')) return;
  const footer = document.querySelector('#content-wrapper > footer');
  if (footer) footer.classList.toggle('hidden', !visible);
}

function showSearch() {
  $('ol-search')?.classList.remove('hidden');
  $('ol-result')?.classList.add('hidden');
  setPortalChromeVisible(false);
}

function showDashboard() {
  $('ol-search')?.classList.add('hidden');
  setPortalChromeVisible(true);
  const result = $('ol-result');
  if (result) {
    result.classList.remove('hidden');
    requestAnimationFrame(() => result.classList.remove('opacity-0'));
  }
}

// ---------- Login ----------
async function portalLogin() {
  const email = $('ol-email-input').value.trim();
  const password = $('ol-password-input').value.trim();
  if (!email || !password) { showError('Please enter your email and password.'); return; }

  clearError();
  const btn = $('ol-submit');
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Signing in...';

  try {
    const { status, body } = await apiPost('/api/auth/signin', { email, password });
    if (status === 200 && body.success) {
      portalUser = body.user;
      currentPortalEmail = body.user.email;
      const loaded = await loadDashboard();
      if (loaded) {
        startChatPolling();
        loadChatMessages();
      }
    } else {
      showError(body?.error || 'Invalid email or password.');
    }
  } catch (err) {
    showError('Network error. Please try again.');
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

// Called by "Refresh" button and inline handlers
async function lookupOfferLetter(email) {
  clearError();
  await loadDashboard();
}

async function clearSavedPortal() {
  await apiPost('/api/auth/signout', {});
  portalUser = null;
  portalData = null;
  currentPortalEmail = '';
  if (chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = null;
  hideLoading();
  showSearch();
}

function getSavedEmail() {
  return currentPortalEmail;
}

// ---------- Dashboard ----------
async function loadDashboard() {
  showLoading('Loading dashboard', '30');
  try {
    const { status, body } = await apiGet('/api/portal/dashboard');
    hideLoading();

    if (status !== 200 || !body.success) {
      showError(body?.error || 'Failed to load dashboard.');
      return;
    }

    if (!body.data) {
      renderNoInternship(body);
      return false;
    }

    portalData = body.data;
    currentPortalEmail = portalData.email || currentPortalEmail;
    renderDashboard(portalData);
    showDashboard();
    return true;
  } catch (err) {
    hideLoading();
    showError('Failed to load dashboard. Please try again.');
    return false;
  }
}

function renderNoInternship(body) {
  showSearch();
  // Clear unapproved session so the user cannot stay logged into the portal before approval
  apiPost('/api/auth/signout', {}).catch(() => {});
  portalUser = null;
  portalData = null;

  const status = body?.applicationStatus || 'none';
  const msg = body?.message || 'No approved internship found for this account yet. Your application may still be under review.';
  const el = $('ol-error');
  if (el) {
    const safeMsg = msg.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const link = status === 'pending'
      ? ''
      : ' <a href="internships.html" class="text-cyan-400 underline ml-1">Browse internships</a>';
    el.innerHTML = safeMsg + link;
    el.classList.remove('hidden');
  }
}

function fmtDate(iso) {
  if (!iso) return '--';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function renderDashboard(d) {
  // Hero
  const firstName = d.firstName || d.fullName?.split(' ')[0] || 'there';
  $('portal-welcome').textContent = `Welcome, ${firstName}!`;
  $('portal-track').textContent = d.track || d.domain || 'Internship Program';
  $('portal-email').textContent = d.email || '--';
  $('portal-mentor').textContent = d.mentor || 'Assigned soon';
  $('portal-start').textContent = fmtDate(d.startDate);
  $('portal-end').textContent = fmtDate(d.endDate);

  // Progress
  const pct = Math.max(0, Math.min(100, Number(d.progressPercent) || 0));
  $('portal-progress-fill').style.width = `${pct}%`;
  $('portal-progress-label').textContent = `${pct}% complete`;
  $('portal-next-milestone').textContent = `Next: ${d.nextMilestone || 'Complete your current milestone'}`;

  // Certificate
  const certStatus = d.certificateStatus || 'pending';
  const certBtn = $('portal-certificate-btn');
  const certStatusEl = $('portal-certificate-status');
  if (certStatus === 'available') {
    certStatusEl.textContent = 'Ready to download';
    certBtn.disabled = false;
  } else if (certStatus === 'locked') {
    certStatusEl.textContent = `Unlocks after ${fmtDate(d.endDate)}`;
    certBtn.disabled = true;
  } else if (certStatus === 'submit-needed') {
    certStatusEl.textContent = 'Action required — contact HR';
    certBtn.disabled = true;
  } else {
    certStatusEl.textContent = 'Pending program completion';
    certBtn.disabled = true;
  }

  // Offer letter
  const offerStatus = d.offerLetterStatus || 'pending';
  const offerBtn = document.querySelector('[data-offer-download]');
  if (offerStatus !== 'pending' && d.offerLetterUrl) {
    $('portal-offer-status').textContent = offerStatus === 'downloaded' ? 'Downloaded' : 'Ready to download';
    if (offerBtn) offerBtn.disabled = false;
  } else {
    $('portal-offer-status').textContent = 'Not issued yet';
    if (offerBtn) offerBtn.disabled = true;
  }

  // LOR
  const lorStatus = d.lorStatus || 'pending';
  const lorBtn = $('portal-lor-btn');
  if (lorStatus === 'available' || lorStatus === 'issued') {
    $('portal-lor-status').textContent = 'Ready to download';
    lorBtn.disabled = false;
  } else if (lorStatus === 'locked') {
    $('portal-lor-status').textContent = `Unlocks after ${fmtDate(d.endDate)}`;
    lorBtn.disabled = true;
  } else {
    $('portal-lor-status').textContent = 'Pending program completion';
    lorBtn.disabled = true;
  }

  // Projects
  renderProjects(d.projects || []);

  // Checkpoints
  renderCheckpoints(d.checkpoints || []);

  // Invoice
  renderInvoice(d);

  // Announcements / notifications
  window.__portalAnnouncements = d.announcements || [];
}

function renderProjects(projects) {
  const empty = $('portal-projects-empty');
  const wrap = $('portal-projects-table-wrap');
  const tbody = $('portal-projects');

  if (!projects.length) {
    if (empty) empty.classList.remove('hidden');
    if (wrap) wrap.classList.add('hidden');
    return;
  }

  if (empty) empty.classList.add('hidden');
  if (wrap) wrap.classList.remove('hidden');
  tbody.innerHTML = '';

  for (const p of projects) {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-800/40 transition-colors';

    const nameTd = document.createElement('td');
    nameTd.className = 'py-4 pr-4';
    const nameWrap = document.createElement('div');
    nameWrap.className = 'flex items-center gap-3';
    const statusDot = document.createElement('span');
    statusDot.className = 'w-2 h-2 rounded-full flex-shrink-0 ' + (p.status === 'completed' ? 'bg-emerald-400' : p.status === 'locked' ? 'bg-slate-600' : 'bg-cyan-400 animate-pulse');
    const title = document.createElement('span');
    title.className = 'font-medium text-slate-200';
    title.textContent = `Project ${p.number}: ${p.title || ''}`;
    nameWrap.appendChild(statusDot);
    nameWrap.appendChild(title);
    nameTd.appendChild(nameWrap);
    tr.appendChild(nameTd);

    const dueTd = document.createElement('td');
    dueTd.className = 'py-4 pr-4 text-slate-400';
    dueTd.textContent = fmtDate(p.dueDate);
    tr.appendChild(dueTd);

    const linkTd = document.createElement('td');
    linkTd.className = 'py-4 text-right';
    if (p.status === 'locked') {
      const span = document.createElement('span');
      span.className = 'text-xs text-slate-500';
      span.textContent = 'Locked';
      linkTd.appendChild(span);
    } else if (p.submissionUrl) {
      const a = document.createElement('a');
      a.href = p.submissionUrl;
      a.target = '_blank';
      a.rel = 'noopener';
      a.className = 'inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 text-sm font-medium';
      a.textContent = p.status === 'completed' ? 'View' : 'Open';
      linkTd.appendChild(a);
    } else {
      const span = document.createElement('span');
      span.className = 'text-xs text-slate-500';
      span.textContent = p.status === 'completed' ? 'Submitted' : 'In progress';
      linkTd.appendChild(span);
    }
    tr.appendChild(linkTd);

    tbody.appendChild(tr);
  }
}

function renderCheckpoints(checkpoints) {
  const wrap = $('portal-checkpoints');
  if (!wrap) return;
  wrap.innerHTML = '';

  if (!checkpoints.length) {
    wrap.innerHTML = '<div class="text-slate-500 text-sm italic pt-4 text-center">No checkpoints yet.</div>';
    return;
  }

  for (const c of checkpoints) {
    const item = document.createElement('div');
    item.className = 'flex items-start gap-3';
    const icon = document.createElement('span');
    icon.className = 'w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 border ' +
      (c.done ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400' : 'bg-slate-800 border-slate-700 text-slate-500');
    icon.innerHTML = c.done
      ? '<svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>'
      : '<svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>';
    const label = document.createElement('span');
    label.className = 'text-sm ' + (c.done ? 'text-slate-300' : 'text-slate-500');
    label.textContent = c.label || '';
    item.appendChild(icon);
    item.appendChild(label);
    wrap.appendChild(item);
  }
}

function renderInvoice(d) {
  const title = $('invoice-status-title');
  const desc = $('invoice-status-desc');
  const btn = $('invoice-download-btn');
  const icon = $('invoice-status-icon');

  if (!d.invoiceStatus || d.invoiceStatus === 'unpaid' || d.invoiceStatus === 'pending') {
    title.textContent = d.invoiceStatus === 'unpaid' ? 'Payment Required' : 'No Invoice Data';
    desc.textContent = 'Your invoice will appear here once issued.';
    btn.classList.add('hidden');
    if (icon) {
      icon.innerHTML = '<svg class="w-8 h-8 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>';
    }
  } else if (d.invoiceStatus === 'paid') {
    title.textContent = 'Invoice Paid';
    desc.textContent = `PKR ${Number(d.invoice?.amountPkr || 0).toLocaleString()} — thank you!`;
    if (d.invoiceUrl) {
      btn.href = d.invoiceUrl;
      btn.classList.remove('hidden');
    } else {
      btn.classList.add('hidden');
    }
    if (icon) {
      icon.innerHTML = '<svg class="w-8 h-8 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>';
    }
  }
}

// ---------- Documents ----------
function downloadFile(url) {
  if (!url) return;
  window.location.href = url;
}

async function downloadCertificate() {
  const btn = $('portal-certificate-btn');
  const status = $('portal-certificate-status');
  if (!portalData || portalData.certificateStatus !== 'available') {
    if (status) status.textContent = 'Certificate is not available yet.';
    return;
  }
  btn.disabled = true;
  try {
    const res = await fetch('/api/portal/certificate', { credentials: 'same-origin' });
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      if (status) status.textContent = b.error || 'Certificate not available yet.';
      return;
    }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ElevateDev-Certificate.pdf';
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (e) {
    if (status) status.textContent = 'Download failed. Please try again.';
  } finally {
    btn.disabled = false;
  }
}

async function printOfferLetter() {
  const btn = document.querySelector('[data-offer-download]');
  if (btn) btn.disabled = true;
  try {
    const res = await fetch('/api/portal/offer-letter', { credentials: 'same-origin' });
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      $('portal-offer-status').textContent = b.error || 'Offer letter not available yet.';
      return;
    }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ElevateDev-Offer-Letter.pdf';
    a.click();
    URL.revokeObjectURL(a.href);
    $('portal-offer-status').textContent = 'Downloaded';
  } catch (e) {
    $('portal-offer-status').textContent = 'Download failed.';
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function downloadLOR() {
  const btn = $('portal-lor-btn');
  if (!portalData || (portalData.lorStatus !== 'available' && portalData.lorStatus !== 'issued')) return;
  btn.disabled = true;
  try {
    const res = await fetch('/api/portal/lor', { credentials: 'same-origin' });
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      $('portal-lor-status').textContent = b.error || 'LOR not available yet.';
      return;
    }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ElevateDev-LOR.pdf';
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (e) {
    $('portal-lor-status').textContent = 'Download failed.';
  } finally {
    btn.disabled = false;
  }
}

// ---------- Notifications ----------
function showNotifications() {
  const announcements = window.__portalAnnouncements || [];
  if (!announcements.length) {
    alert('No new notifications.');
    return;
  }
  const lines = announcements.map((a) => `• ${a.title}: ${a.body}`).join('\n');
  alert('Announcements\n\n' + lines);
}

// ---------- Checkpoints expand ----------
function toggleCheckpointsExpand() {
  const card = $('portal-checkpoints-card');
  const btn = document.querySelector('#toggle-checkpoints-btn span');
  const icon = $('toggle-checkpoints-icon');
  if (!card) return;
  if (card.classList.contains('max-h-[400px]')) {
    card.classList.remove('max-h-[400px]');
    card.style.maxHeight = 'none';
    if (btn) btn.textContent = 'Collapse';
    if (icon) icon.style.transform = 'rotate(180deg)';
  } else {
    card.classList.add('max-h-[400px]');
    card.style.maxHeight = '';
    if (btn) btn.textContent = 'Expand';
    if (icon) icon.style.transform = '';
  }
}

// ---------- Portal Chat ----------
function toggleChatMaximize() {
  const card = $('portal-chat-card');
  if (!card) return;
  const btn = $('chat-maximize-btn');
  if (card.classList.contains('max-h-[400px]')) {
    card.classList.remove('max-h-[400px]');
    card.style.maxHeight = '70vh';
    if (btn) btn.title = 'Minimize';
  } else {
    card.classList.add('max-h-[400px]');
    card.style.maxHeight = '';
    if (btn) btn.title = 'Maximize';
  }
}

function renderChatMessages(messages) {
  const container = $('chat-messages');
  if (!container) return;
  const meId = portalUser ? portalUser.id : '';
  chatHistory = messages;
  container.innerHTML = '';

  if (!messages.length) {
    container.innerHTML = '<div class="text-slate-500 text-xs italic text-center py-4 mt-auto">Start a conversation with HR or your Mentor.</div>';
    return;
  }

  for (const m of messages) {
    const isMine = m.sender_user_id === meId;
    const row = document.createElement('div');
    row.className = 'flex ' + (isMine ? 'justify-end' : 'justify-start');

    const bubble = document.createElement('div');
    bubble.className = 'max-w-[80%] p-2.5 rounded-2xl text-sm ' +
      (isMine ? 'bg-teal-600/80 text-white rounded-tr-none' : 'bg-slate-800 border border-slate-700 text-slate-200 rounded-tl-none');

    if (m.image_url) {
      const img = document.createElement('img');
      img.src = m.image_url;
      img.className = 'w-full max-h-40 object-cover rounded-lg mb-1.5 cursor-pointer border border-slate-700/50';
      img.onclick = () => window.open(m.image_url, '_blank');
      bubble.appendChild(img);
    }
    const text = document.createElement('span');
    text.textContent = m.body || '';
    bubble.appendChild(text);

    const time = document.createElement('div');
    time.className = 'text-[10px] text-slate-500 mt-1 ' + (isMine ? 'text-right' : 'text-left');
    time.textContent = m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

    row.appendChild(bubble);
    bubble.appendChild(time);
    container.appendChild(row);
  }

  container.scrollTop = container.scrollHeight;
}

async function loadChatMessages() {
  try {
    const { status, body } = await apiGet('/api/portal/messages');
    if (status === 200 && body.success && Array.isArray(body.data)) {
      renderChatMessages(body.data);
    }
  } catch (e) { /* silent */ }
}

async function handleChatSubmit(e) {
  e.preventDefault();
  const input = $('chat-input');
  const btn = $('chat-send-btn');
  const message = input.value.trim();
  if (!message && !selectedChatImage) return;

  const optimistic = {
    sender_user_id: portalUser ? portalUser.id : 'me',
    body: message,
    image_url: selectedChatImage,
    created_at: new Date().toISOString(),
  };
  renderChatMessages([...chatHistory, optimistic]);

  const imgPayload = selectedChatImage;
  input.value = '';
  clearPortalImagePreview();
  btn.disabled = true;

  try {
    const payload = { body: message };
    if (imgPayload) {
      payload.image = imgPayload.split(',')[1];
      payload.imageMimeType = imgPayload.split(';')[0].split(':')[1];
    }
    const { status, body } = await apiPost('/api/portal/messages', payload);
    if (status !== 200 || !body.success) {
      alert(body?.error || 'Failed to send message.');
    }
  } catch (err) {
    alert('Failed to send message.');
  } finally {
    btn.disabled = false;
    loadChatMessages();
  }
}

function setupPortalChat() {
  const upload = $('portal-image-upload');
  const preview = $('portal-image-preview-container');
  const previewImg = $('portal-image-preview-img');
  const previewName = $('portal-image-preview-name');

  if (upload) {
    upload.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { alert('Only image files are allowed.'); upload.value = ''; return; }
      if (file.size > 5 * 1024 * 1024) { alert('Image must be less than 5MB.'); upload.value = ''; return; }
      const reader = new FileReader();
      reader.onload = (ev) => {
        selectedChatImage = ev.target.result;
        previewImg.src = selectedChatImage;
        previewName.textContent = file.name;
        preview.classList.remove('hidden');
      };
      reader.readAsDataURL(file);
    });
  }

  const removeBtn = $('portal-remove-image-btn');
  if (removeBtn) removeBtn.addEventListener('click', clearPortalImagePreview);
}

function clearPortalImagePreview() {
  selectedChatImage = null;
  const upload = $('portal-image-upload');
  if (upload) upload.value = '';
  const preview = $('portal-image-preview-container');
  if (preview) preview.classList.add('hidden');
}

function startChatPolling() {
  if (chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = setInterval(() => {
    const card = $('portal-chat-card');
    if (card && !card.classList.contains('max-h-[400px]')) {
      loadChatMessages();
    }
  }, 5000);
}

// ---------- Init ----------
async function init() {
  if (!$('ol-search') && !$('ol-result')) return;
  setupPortalChat();

  const { status, body } = await apiGet('/api/auth/me');
  if (status === 200 && body.user && body.user.role !== 'admin') {
    portalUser = body.user;
    currentPortalEmail = body.user.email;
    const emailInput = $('ol-email-input');
    if (emailInput) emailInput.value = body.user.email;
    const loaded = await loadDashboard();
    if (loaded) {
      startChatPolling();
      loadChatMessages();
    }
  } else {
    // Logged out (or admin browsing Intern Portal) -> show login form without wiping session
    showSearch();
  }
}

document.addEventListener('DOMContentLoaded', init);

// Expose handlers used by inline onclick/onsubmit
window.portalLogin = portalLogin;
window.lookupOfferLetter = lookupOfferLetter;
window.clearSavedPortal = clearSavedPortal;
window.getSavedEmail = getSavedEmail;
window.downloadCertificate = downloadCertificate;
window.printOfferLetter = printOfferLetter;
window.downloadLOR = downloadLOR;
window.showNotifications = showNotifications;
window.toggleCheckpointsExpand = toggleCheckpointsExpand;
window.toggleChatMaximize = toggleChatMaximize;
window.handleChatSubmit = handleChatSubmit;
