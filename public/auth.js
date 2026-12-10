const TOKEN_KEY = 'wordcards_token';

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function api(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {
    // keep text
  }
  return { ok: res.ok, status: res.status, data };
}

async function getCurrentUser() {
  if (!getToken()) {
    return null;
  }

  const { ok, data } = await api('/profile');
  if (!ok) {
    clearToken();
    return null;
  }
  return data.user;
}

function showError(id, message) {
  const el = document.getElementById(id);
  if (!el) {
    return;
  }
  el.textContent = message;
  el.classList.toggle('visible', Boolean(message));
}
