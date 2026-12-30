import React from 'react';
import { PanelHeader, PageHeading } from './Layout.jsx';
import { HistoryTable } from './History.jsx';
import { MOVEMENTS, SITE, STATIONS, displayTime, getMetrics, localDateTime, todaysAttempts } from '../lib/warehouse.js';

const descriptions = {
  local: ['Scan recorded', 'This scan is saved on this device.'],
  acknowledged: ['Scan acknowledged', 'The event has been acknowledged by the configured destination.'],
  rejected: ['Scan rejected', 'Review the event details before recording again.'],
  unconfirmed: ['Acknowledgment not confirmed', 'Check the event status before sending it again.']
};
function Metrics({ records }) {
  const m = getMetrics(records);
  const items = [
    { label: 'Scan attempts', value: m.total, desc: 'Today', icon: '▤', tone: 'blue' },
    { label: 'Acknowledged', value: m.acknowledged, desc: 'Today', icon: '✓', tone: 'green' },
    { label: 'Local records', value: m.local, desc: 'Today', icon: '▣', tone: 'slate' },
    { label: 'Needs attention', value: m.attention, desc: 'Today', icon: '!', tone: 'amber' }
  ];
  return <div className="metric-grid">{items.map(item => <article className="metric-card" key={item.label}><div className="metric-label">{item.label}<span className={'metric-icon ' + item.tone} aria-hidden="true">{item.icon}</span></div><div className="metric-number">{item.value}</div><div className="metric-note">{item.desc}</div></article>)}</div>;
}
function ScanForm({ form, onChange, onSubmit, onReset, busy, previous, result, error }) {
  return <section className="panel scan-card">
    <PanelHeader title="Register pallet scan" description="Enter the pallet and movement details."/>
    <form onSubmit={onSubmit}>
      <fieldset disabled={busy} className="scan-fields">
        <div className="field full"><label htmlFor="pallet">Pallet ID <span className="required">*</span></label><div className="barcode-input"><span aria-hidden="true">▥</span><input id="pallet" autoComplete="off" autoFocus required maxLength={64} value={form.palletId} onChange={e=>onChange('palletId',e.target.value)} placeholder="e.g. PLT-10482"/></div></div>
        <div className="field"><label htmlFor="location">Scan location <span className="required">*</span></label><select id="location" value={form.stationId} onChange={e=>onChange('stationId',e.target.value)}>{STATIONS.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></div>
        <div className="field"><label htmlFor="scanner">Scanner ID <span className="required">*</span></label><input id="scanner" value={form.scannerId} onChange={e=>onChange('scannerId',e.target.value)} required maxLength={64}/></div>
        <div className="field"><label htmlFor="movement">Movement <span className="required">*</span></label><select id="movement" value={form.eventType} onChange={e=>onChange('eventType',e.target.value)}>{Object.entries(MOVEMENTS).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></div>
        <div className="field"><label htmlFor="time">Scan time <span className="required">*</span></label><div className="datetime-row"><input type="datetime-local" step="1" id="time" required value={form.occurredAt} onChange={e=>onChange('occurredAt',e.target.value)}/><button type="button" className="text-button" onClick={()=>onChange('occurredAt',localDateTime())}>Now</button></div></div>
        <div className="field full"><label htmlFor="shipment">Shipment reference <span className="optional">Optional</span></label><input id="shipment" value={form.shipmentReference} onChange={e=>onChange('shipmentReference',e.target.value)} maxLength={64} placeholder="e.g. SHP-0182" autoComplete="off"/></div>
      </fieldset>
      {previous && <div className="inline-note"><strong>Existing scan</strong><span>Submitting again retains its original reference.</span></div>}
      {error && <div role="alert" className="feedback danger"><strong>Unable to record scan</strong><span>{error}</span></div>}
      {result && <div role="status" className={'feedback ' + (result.status === 'acknowledged' || result.status === 'local' ? 'success' : 'warning')}><strong>{descriptions[result.status][0]}</strong><span>{descriptions[result.status][1]}</span></div>}
      <div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={onReset}>Clear</button><button type="submit" className="button primary" disabled={busy}>{busy ? 'Recording…' : previous ? 'Resubmit scan' : 'Record scan'} <span aria-hidden="true">→</span></button></div>
    </form>
  </section>;
}
function StationOverview({ records, stationId, onSelect }) {
  const today = todaysAttempts(records);
  return <section className="panel station-panel">
    <PanelHeader title="Warehouse stations" description={SITE.id + ' · ' + SITE.name}><span className="subtle-pill">{STATIONS.length} stations</span></PanelHeader>
    <div className="station-list">{STATIONS.map(station=>{
      const attempts = today.filter(r=>r.event.location_id===station.id);
      const last = records.find(r=>r.event.location_id===station.id);
      return <button className={'station-row' + (station.id===stationId ? ' selected' : '')} key={station.id} onClick={()=>onSelect('stationId',station.id)} type="button" aria-pressed={station.id===stationId}>
        <div className="station-icon" aria-hidden="true">{station.zone==='Outbound'?'↗':station.zone==='Inbound'?'↙':'▦'}</div>
        <div className="station-copy"><strong>{station.shortName}</strong><span>{station.id} · {station.zone}</span>{last && <small>Last scan {displayTime(last.event.occurred_at,false)}</small>}</div>
        <div className="station-count"><strong>{attempts.length}</strong><span>today</span></div>
      </button>;
    })}</div>
    <div className="station-footer"><span className="selected-dot"/>Selected station: <strong>{stationId}</strong></div>
  </section>;
}
export default function ScanConsole(props) {
  return <>
    <PageHeading title="Scan console" description="Record pallet movements across your warehouse."/>
    <Metrics records={props.records}/>
    <div className="console-grid"><ScanForm {...props}/><StationOverview records={props.records} stationId={props.form.stationId} onSelect={props.onChange}/></div>
    <section className="panel recent-panel"><PanelHeader title="Recent scans" description="Latest pallet movement records"><a className="text-button" href="#history">View history <span aria-hidden="true">→</span></a></PanelHeader><HistoryTable records={props.records.slice(0,5)} onInspect={props.onInspect}/></section>
  </>;
}
