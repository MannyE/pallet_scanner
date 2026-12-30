export const SITE = { id: 'ATL-01', name: 'Atlanta Distribution', city: 'Atlanta, GA' };
export const STATIONS = [
  { id: 'DOCK-01', name: 'Receiving · Dock 01', shortName: 'Receiving 01', scanner: 'SCN-ATL-01', zone: 'Inbound', movement: 'received' },
  { id: 'DOCK-02', name: 'Receiving · Dock 02', shortName: 'Receiving 02', scanner: 'SCN-ATL-02', zone: 'Inbound', movement: 'received' },
  { id: 'PACK-01', name: 'Packing · Station 01', shortName: 'Packing 01', scanner: 'SCN-ATL-03', zone: 'Operations', movement: 'packed' },
  { id: 'SHIP-01', name: 'Shipping · Dock 01', shortName: 'Shipping 01', scanner: 'SCN-ATL-04', zone: 'Outbound', movement: 'shipped' },
];
export const MOVEMENTS = {
  received: 'Receiving', picked: 'Picking', packed: 'Packing', shipped: 'Shipping'
};
export const STATUSES = {
  local: { label: 'Recorded locally', tone: 'neutral' },
  acknowledged: { label: 'Acknowledged', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  unconfirmed: { label: 'Unconfirmed', tone: 'warning' }
};
export function newId() { return crypto.randomUUID(); }
export function localDateTime(value = new Date()) {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}
export function freshForm(stationId = 'DOCK-01') {
  const station = STATIONS.find(s => s.id === stationId) || STATIONS[0];
  return { eventId: newId(), palletId: '', stationId: station.id, scannerId: station.scanner, eventType: station.movement, occurredAt: localDateTime(), shipmentReference: '' };
}
export function eventFromForm(form) {
  const timestamp = new Date(form.occurredAt);
  const pallet = form.palletId.trim(), scanner = form.scannerId.trim(), shipment = form.shipmentReference.trim();
  if (!pallet || !scanner || !form.occurredAt || !Number.isFinite(timestamp.getTime())) throw new Error('Enter a pallet ID, scanner ID and valid scan time.');
  if ([pallet, scanner, shipment].some(v => v.length > 64)) throw new Error('Identifiers must be 64 characters or fewer.');
  if (!STATIONS.some(s => s.id === form.stationId) || !Object.hasOwn(MOVEMENTS, form.eventType)) throw new Error('Select a valid location and movement.');
  return {
    event_id: form.eventId,
    pallet_id: pallet,
    site_id: SITE.id,
    location_id: form.stationId,
    scanner_id: scanner,
    event_type: form.eventType,
    occurred_at: timestamp.toISOString(),
    ...(shipment ? { shipment_reference: shipment } : {})
  };
}
export function formFromEvent(event) {
  return { eventId: event.event_id, palletId: event.pallet_id, stationId: event.location_id, scannerId: event.scanner_id, eventType: event.event_type, occurredAt: localDateTime(event.occurred_at), shipmentReference: event.shipment_reference || '' };
}
export function displayTime(value, date = true) {
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    ...(date ? { month: 'short', day: 'numeric' } : {}),
    hour: 'numeric', minute: '2-digit', second: '2-digit'
  }).format(d);
}
export function todaysAttempts(records, now = new Date()) {
  return records.filter(r => new Date(r.attemptedAt).toDateString() === now.toDateString());
}
export function getMetrics(records) {
  const today = todaysAttempts(records);
  return {
    total: today.length,
    acknowledged: today.filter(r => r.status === 'acknowledged').length,
    local: today.filter(r => r.status === 'local').length,
    attention: today.filter(r => r.status === 'rejected' || r.status === 'unconfirmed').length
  };
}
export function filterHistory(records, query, status) {
  const q = query.trim().toLowerCase();
  return records.filter(r => (status === 'all' || r.status === status) &&
    [r.event.pallet_id, r.event.location_id, r.event.scanner_id, r.event.event_id, r.event.shipment_reference || ''].some(x => x.toLowerCase().includes(q))
  );
}
const keys = { history: 'dockline.react.history.v1', settings: 'dockline.react.settings.v1' };
export const EMPTY_SETTINGS = { mode: 'local', endpoint: '' };
export function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(keys.history) || '[]');
    return Array.isArray(saved) ? saved.filter(r => r && r.event && typeof r.event.pallet_id === 'string' && typeof r.event.event_id === 'string') : [];
  } catch { return []; }
}
export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(keys.settings) || '{}');
    return { mode: saved.mode === 'sync' ? 'sync' : 'local', endpoint: typeof saved.endpoint === 'string' ? saved.endpoint : '' };
  } catch { return { ...EMPTY_SETTINGS }; }
}
export function saveHistory(records) { localStorage.setItem(keys.history, JSON.stringify(records)); }
export function saveSettings(settings) { localStorage.setItem(keys.settings, JSON.stringify(settings)); }
