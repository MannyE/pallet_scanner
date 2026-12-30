import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeading, PanelHeader } from './Layout.jsx';
import { MOVEMENTS, STATUSES, displayTime, filterHistory } from '../lib/warehouse.js';

export function StatusBadge({ status }) {
  const s = STATUSES[status] || { label: 'Unknown', tone: 'neutral' };
  return <span className={'status-badge ' + s.tone}><span className="status-dot"/>{s.label}</span>;
}
export function HistoryTable({ records, onInspect, emptyText = 'Recorded pallet movements will appear here.' }) {
  if (!records.length) return <div className="empty-state"><div className="empty-symbol" aria-hidden="true">▤</div><strong>No scan records</strong><span>{emptyText}</span></div>;
  return <div className="table-wrap"><table><thead><tr><th scope="col">Pallet</th><th scope="col">Location</th><th scope="col">Movement</th><th scope="col">Scan time</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead><tbody>{records.map(record=><tr key={record.attemptId}><td data-label="Pallet"><strong>{record.event.pallet_id}</strong><small>{record.event.scanner_id}</small></td><td data-label="Location">{record.event.location_id}</td><td data-label="Movement">{MOVEMENTS[record.event.event_type]||record.event.event_type}</td><td data-label="Scan time">{displayTime(record.event.occurred_at)}</td><td data-label="Status"><StatusBadge status={record.status}/></td><td><button type="button" className="text-button" onClick={()=>onInspect(record)}>Details</button></td></tr>)}</tbody></table></div>;
}
function downloadCSV(records) {
  const quote = value => {
    let safe=String(value??'');
    if (/^[=+\-@\t\r]/.test(safe)) safe="'"+safe;
    return '"'+safe.replaceAll('"','""')+'"';
  };
  const columns=['event_id','pallet_id','site_id','location_id','scanner_id','event_type','occurred_at','shipment_reference','attempted_at','status'];
  const rows=records.map(r=>columns.map(k=>quote(k==='attempted_at'?r.attemptedAt:k==='status'?r.status:r.event[k])).join(','));
  const url=URL.createObjectURL(new Blob([[columns.join(','),...rows].join('\r\n')],{type:'text/csv;charset=utf-8;'}));
  const a=document.createElement('a');a.href=url;a.download='dockline-scan-history.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function RecordDetail({ record, onClose, onReload }) {
  const detailRef=useRef(null);
  useEffect(()=>{if(record) detailRef.current?.scrollIntoView({block:"nearest",behavior:"smooth"});},[record]);
  if (!record) return null;
  const info = [
    ['Pallet ID', record.event.pallet_id],['Location',record.event.location_id],['Scanner ID',record.event.scanner_id],['Movement',MOVEMENTS[record.event.event_type]],['Scan time',displayTime(record.event.occurred_at)],['Shipment reference',record.event.shipment_reference||'—'],['Recorded at',displayTime(record.attemptedAt)],['Event reference',record.event.event_id]
  ];
  if(record.response?.reference)info.push(['External reference',record.response.reference]);
  if(record.response?.code)info.push(['Issue code',record.response.code]);
  return <section className="panel record-details" ref={detailRef}>
    <PanelHeader title={record.event.pallet_id} description="Scan details"><button type="button" className="button secondary small" onClick={onClose}>Close</button></PanelHeader>
    <div className="detail-content"><StatusBadge status={record.status}/><dl className="details-list">{info.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'—'}</dd></div>)}</dl></div>
    <div className="form-actions"><button className="button secondary" type="button" onClick={()=>onReload(record)}>Open in scan console</button></div>
  </section>;
}
export default function History({records,onInspect,selected,onClose,onReload}) {
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('all');
  const filtered=useMemo(()=>filterHistory(records,query,status),[records,query,status]);
  return <>
    <PageHeading title="Event history" description="Review and manage recorded warehouse movements."><button type="button" className="button secondary" disabled={!filtered.length} onClick={()=>downloadCSV(filtered)}>Export CSV <span aria-hidden="true">↓</span></button></PageHeading>
    <section className="panel history-panel">
      <PanelHeader title="Scan records" description={filtered.length+' of '+records.length+' records'}/>
      <div className="table-filters"><div className="field search-field"><label htmlFor="search" className="sr-only">Search records</label><input id="search" placeholder="Search pallet, scanner or location" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="field"><label htmlFor="status-filter" className="sr-only">Filter status</label><select id="status-filter" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{Object.entries(STATUSES).map(([key,s])=><option value={key} key={key}>{s.label}</option>)}</select></div></div>
      <HistoryTable records={filtered} onInspect={onInspect} emptyText={records.length?'Try another search or filter.':'Recorded pallet movements will appear here.'}/>
    </section>
    <RecordDetail record={selected} onClose={onClose} onReload={onReload}/>
  </>;
}
