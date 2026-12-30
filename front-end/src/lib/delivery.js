/** Generic event transport. No vendor credentials belong in the browser. */
export function validateConnection(endpoint, token = '') {
  try {
    const url = new URL(endpoint);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (!(url.protocol === 'https:' || (local && url.protocol === 'http:'))) return 'Use HTTPS for a remote destination.';
    if (url.username || url.password || url.search || url.hash) return 'Enter a URL without credentials, query parameters or fragments.';
    if (!local && !token.trim()) return 'An access token is required for remote destinations.';
    // Keep this generic integration away from direct vendor API hosts.
    if (url.hostname === 'verkada.com' || url.hostname.endsWith('.verkada.com')) return 'Enter the approved event destination.';
    if (url.pathname !== '/api/scans') return 'Enter the full scan event URL ending in /api/scans.';
    return null;
  } catch { return 'Enter a valid connection URL.'; }
}
function headers(token, json = true) {
  return { ...(json ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) };
}
function summarizeResponse(status, body) {
  const result = { httpStatus: status };
  if (typeof body?.delivery_status === 'string') result.deliveryStatus = body.delivery_status.slice(0, 80);
  if (typeof body?.video_event_id === 'string') result.reference = body.video_event_id.slice(0, 160);
  if (typeof body?.code === 'string') result.code = body.code.slice(0, 80);
  // Deliberately retain no raw server body or headers.
  return result;
}
export async function deliverScan(event, settings, token, fetcher = fetch) {
  if (settings.mode === 'local') return { status: 'local', response: {} };
  const error = validateConnection(settings.endpoint, token);
  if (error) throw new Error(error);
  try {
    const response = await fetcher(settings.endpoint, {
      method: 'POST', headers: headers(token), body: JSON.stringify(event),
      signal: AbortSignal.timeout(15000), redirect: 'error'
    });
    const body = await response.json().catch(() => null);
    const result = summarizeResponse(response.status, body);
    if (response.ok && body?.ok === true && body.event_id === event.event_id) return { status: 'acknowledged', response: result };
    if (response.status >= 400 && response.status < 500 && ![408, 429].includes(response.status)) return { status: 'rejected', response: result };
    return { status: 'unconfirmed', response: result };
  } catch {
    return { status: 'unconfirmed', response: {} };
  }
}
export async function checkConnection(endpoint, token, fetcher = fetch) {
  const error = validateConnection(endpoint, token);
  if (error) throw new Error(error);
  try {
    const response = await fetcher(new URL('/health', endpoint), {
      method: 'GET', headers: headers(token, false),
      signal: AbortSignal.timeout(8000), redirect: 'error'
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || body?.ok !== true) throw new Error('Not available.');
    return true;
  } catch { throw new Error('Unable to confirm connectivity. Check the destination and access token.'); }
}
