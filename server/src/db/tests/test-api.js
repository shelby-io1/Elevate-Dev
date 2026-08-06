const BASE = 'http://localhost:3000';
const email = `flow.${Date.now()}@elevatedev.pk`;

async function call(path, { method = 'GET', body, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, cookie: res.headers.get('set-cookie') };
}

let cookie = '';

// 1. Signup
let r = await call('/api/auth/signup', { method: 'POST', body: { name: 'Flow Test', email, password: 'TestPass123!' } });
console.log('SIGNUP', r.status, JSON.stringify(r.data));
cookie = r.cookie?.split(';')[0] || '';

// 2. Signout
r = await call('/api/auth/signout', { method: 'POST', cookie });
console.log('SIGNOUT', r.status);

// 3. Signin
r = await call('/api/auth/signin', { method: 'POST', body: { email, password: 'TestPass123!' } });
console.log('SIGNIN', r.status, JSON.stringify(r.data));
cookie = r.cookie?.split(';')[0] || '';

// 4. Me
r = await call('/api/auth/me', { cookie });
console.log('ME', r.status, JSON.stringify(r.data));

// 5. Me without cookie
r = await call('/api/auth/me');
console.log('ME UNAUTH', r.status);

// 6. Catalogs
r = await call('/api/catalogs');
console.log('CATALOGS', r.status, 'tracks:', r.data?.data?.tracks?.length, 'courses:', r.data?.data?.courses?.length);

// 7. Apply for internship (track 1)
r = await call('/api/applications', { method: 'POST', cookie, body: { type: 'internship', trackId: 1 } });
console.log('APPLY', r.status, JSON.stringify(r.data));

// 8. My applications
r = await call('/api/applications/mine', { cookie });
console.log('MY APPS', r.status, JSON.stringify(r.data?.data));

// 9. Portal dashboard (no intern yet)
r = await call('/api/portal/dashboard', { cookie });
console.log('DASH (no intern)', r.status, JSON.stringify(r.data));

// 10. Contact
r = await call('/api/contact', { method: 'POST', body: { name: 'Test', email: 't@t.pk', subject: 'Hi', message: 'Hello' } });
console.log('CONTACT', r.status, JSON.stringify(r.data));

// 11. Guest chat
r = await call('/api/chat/onboard', { method: 'POST', body: { email: 'guest@x.pk', domain: 'AI', message: 'hello' } });
console.log('CHAT ONBOARD', r.status, JSON.stringify(r.data));
r = await call('/api/chat/send', { method: 'POST', body: { email: 'guest@x.pk', message: 'hi support' } });
console.log('CHAT SEND', r.status, JSON.stringify(r.data));
r = await call('/api/chat/messages?email=guest@x.pk');
console.log('CHAT GET', r.status, 'msgs:', r.data?.data?.length);

process.exit(0);
