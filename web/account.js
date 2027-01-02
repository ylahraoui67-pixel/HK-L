// Optional account service client. Without the HK-L service (config.js sets HKL_SERVICE to
// null) it never makes a request, and the app stays a fully offline, browser-only lab.
// Local progress is never deleted or overwritten here: import copies it to the account.
const HKLAccount = (() => {
  const service = typeof window !== 'undefined' ? window.HKL_SERVICE || null : null;
  const listeners = new Set();
  let state = { status: service ? 'checking' : 'unavailable' };
  let csrf = '';

  class AccountError extends Error {
    constructor(kind, message, status = 0, code = '') { super(message); this.kind = kind; this.status = status; this.code = code; }
  }
  const set = next => { state = next; listeners.forEach(fn => fn(state)); };

  async function request(path, { method = 'GET', json, fetcher = fetch } = {}) {
    if (!service) throw new AccountError('unavailable', 'This copy of HK-L runs without the account service.');
    if (typeof navigator !== 'undefined' && navigator.onLine === false)
      throw new AccountError('offline', 'This device is offline. Progress is still saved in this browser.');
    const headers = { accept: 'application/json' };
    if (json !== undefined) headers['content-type'] = 'application/json';
    if (method !== 'GET' && csrf) headers['x-csrf-token'] = csrf;
    let res;
    try {
      res = await fetcher(path.startsWith('/auth/') ? path : service.api + path, { method, headers, body: json === undefined ? undefined : JSON.stringify(json), credentials: 'same-origin', cache: 'no-store' });
    } catch {
      throw new AccountError('offline', 'The account service could not be reached. Progress is still saved in this browser.');
    }
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = null; }
    if (res.status === 401) {
      csrf = '';
      if (state.status === 'signed-in') set({ status: 'signed-out', expired: true });
      throw new AccountError('signed-out', 'Your session has ended. Sign in again; progress in this browser is kept.', 401, 'signed-out');
    }
    if (!res.ok) throw new AccountError(res.status >= 500 ? 'server' : 'rejected', body?.message || 'The account service answered ' + res.status + '.', res.status, body?.error || '');
    return body;
  }

  async function check() {
    if (!service) return state;
    if (state.status !== 'signed-in') set({ status: 'checking' });
    try {
      const s = await request('/session');
      csrf = s.signedIn ? s.csrfToken : '';
      set(s.signedIn ? { status: 'signed-in', user: s.user, expiresAt: s.expiresAt } : { status: 'signed-out' });
    } catch (err) {
      set({ status: err.kind === 'offline' ? 'offline' : 'error', message: err.message });
    }
    return state;
  }

  // Guest progress to import: stable challenge IDs, never lesson positions. A failed import
  // stays pending under the same importId, so a retry cannot apply twice.
  function importRequest(localIds, solvedTimes, accountIds, storage, accountId, newId) {
    const key = 'hkl.pendingImport';
    let pending = null;
    try { pending = JSON.parse(storage.getItem(key)); } catch { pending = null; }
    if (pending && pending.accountId === accountId && typeof pending.importId === 'string' && Array.isArray(pending.items)) return pending;
    const have = new Set(accountIds);
    const items = [...new Set(localIds)].filter(id => !have.has(id)).map(id => ({ challengeId: id, solvedAt: typeof solvedTimes[id] === 'string' ? solvedTimes[id] : null }));
    const next = { accountId, importId: newId(), items };
    storage.setItem(key, JSON.stringify(next));
    return next;
  }
  function clearPending(storage) { storage.removeItem('hkl.pendingImport'); }
  function hasPending(storage, accountId) {
    try { const p = JSON.parse(storage.getItem('hkl.pendingImport')); return !!p && p.accountId === accountId; } catch { return false; }
  }

  async function importProgress(req) {
    return request('/progress/import', { method: 'POST', json: { importId: req.importId, items: req.items } });
  }

  function signInUrl(returnTo) { return service.login + '?return=' + encodeURIComponent(returnTo); }
  async function signOut() {
    await request(service.logout, { method: 'POST' }).catch(err => { if (err.kind !== 'signed-out') throw err; });
    csrf = '';
    set({ status: 'signed-out' });
  }

  return {
    get state() { return state; },
    get enabled() { return !!service; },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    AccountError, request, check, importRequest, clearPending, hasPending, importProgress, signInUrl, signOut,
    progress: () => request('/progress'),
    solve: (id, solvedAt) => request('/progress/' + encodeURIComponent(id), { method: 'PUT', json: { solvedAt } }),
    runs: () => request('/runs'),
    run: id => request('/runs/' + encodeURIComponent(id)),
    saveRun: run => request('/runs', { method: 'POST', json: run }),
    deleteRun: id => request('/runs/' + encodeURIComponent(id), { method: 'DELETE' }),
    exportUrl: () => service.api + '/export',
    deleteAccount: async () => { await request('/me', { method: 'DELETE' }); csrf = ''; set({ status: 'signed-out', deleted: true }); },
  };
})();
if (typeof module !== 'undefined') module.exports = HKLAccount;
