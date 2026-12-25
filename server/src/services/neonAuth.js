import 'dotenv/config';

function getAuthUrl() {
  const url = process.env.NEON_AUTH_URL;
  if (!url) {
    const err = new Error('NEON_AUTH_URL environment variable is not configured');
    err.status = 500;
    throw err;
  }
  return url;
}

async function call(path, { method = 'GET', body, token } = {}) {
  const authUrl = getAuthUrl();
  const origin = process.env.APP_ORIGIN
    || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
  const headers = { Origin: origin };
  if (token) headers['X-Auth-Token'] = token;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${authUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(data?.message || `NeonAuth ${path} failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    err.data = data;
    throw err;
  }
  return { data, status: res.status, authJwt: res.headers.get('set-auth-jwt') };
}

export async function signUp({ name, email, password }) {
  const { data } = await call('/sign-up/email', {
    method: 'POST',
    body: { name, email, password },
  });
  return data;
}

export async function signIn({ email, password }) {
  const { data } = await call('/sign-in/email', {
    method: 'POST',
    body: { email, password },
  });
  return data;
}

export async function signOut(token) {
  const { data } = await call('/sign-out', { method: 'POST', token });
  return data;
}

export async function getSession(token) {
  const { data, authJwt } = await call('/get-session', { token });
  return { data, authJwt };
}

export async function requestPasswordReset(email) {
  const { data } = await call('/request-password-reset', {
    method: 'POST',
    body: { email },
  });
  return data;
}

export async function resetPassword({ newPassword, token }) {
  const { data } = await call('/reset-password', {
    method: 'POST',
    body: { newPassword, token },
  });
  return data;
}
