import React, { useEffect, useState } from 'react';
import { Layout, TITLES } from './components/Layout.jsx';
import ScanConsole from './components/ScanConsole.jsx';
import History from './components/History.jsx';
import Settings from './components/Settings.jsx';
import { STATIONS, eventFromForm, formFromEvent, freshForm, loadHistory, loadSettings, newId, saveHistory, saveSettings } from './lib/warehouse.js';
import { deliverScan } from './lib/delivery.js';

function activeView() {
  const page = window.location.hash.slice(1);
  return Object.hasOwn(TITLES,page) ? page : 'console';
}
export default function App() {
  const [view,setView]=useState(activeView);
  const [settings,setSettings]=useState(loadSettings);
  const [records,setRecords]=useState(loadHistory);
  const [token,setToken]=useState('');
  const [form,setForm]=useState(freshForm);
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [selected,setSelected]=useState(null);
  const [storageWarning,setStorageWarning]=useState(false);
  const previous=records.some(record=>record.event.event_id===form.eventId);
  useEffect(()=>{
    const change=()=>{setView(activeView());window.scrollTo(0,0);};
    window.addEventListener('hashchange',change);
    return()=>window.removeEventListener('hashchange',change);
  },[]);
  useEffect(()=>{document.title='Dockline — '+TITLES[view];},[view]);
  function changeForm(key,value){
    if(busy)return;
    setResult(null);setError('');
    setForm(current=>{
      const next={...current,[key]:value};
      if(key==='stationId'){
        const station=STATIONS.find(s=>s.id===value);
        if(station){next.scannerId=station.scanner;next.eventType=station.movement;}
      }
      if(previous)next.eventId=newId();
      return next;
    });
  }
  function resetForm(){setForm(freshForm(form.stationId));setResult(null);setError('');}
  async function submit(event){
    event.preventDefault();
    if(busy)return;
    let payload;
    try{payload=eventFromForm(form);}catch(err){setError(err.message);return;}
    setBusy(true);setError('');setResult(null);
    try{
      const outcome=await deliverScan(payload,settings,token);
      const attempt={attemptId:newId(),attemptedAt:new Date().toISOString(),event:payload,...outcome};
      const next=[attempt,...records].slice(0,200);
      setRecords(next);
      try{saveHistory(next);}catch{setStorageWarning(true);}
      setResult(attempt);
      // Make the next normal scan a distinct event; resubmissions are available from history.
      if(outcome.status==='local'||outcome.status==='acknowledged')setForm(freshForm(form.stationId));
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }
  function inspect(record){setSelected(record);window.location.hash='history';}
  function reload(record){if(busy)return;setForm(formFromEvent(record.event));setResult(null);setError('');window.location.hash='console';}
  function updateSettings(next,nextToken){setSettings(next);setToken(nextToken);saveSettings(next);}
  return <Layout view={view} settings={settings}>
    {storageWarning&&<div className="storage-warning" role="alert">Browser storage is unavailable. Records are retained for this session only.</div>}
    {view==='console'&&<ScanConsole records={records} form={form} onChange={changeForm} onSubmit={submit} onReset={resetForm} busy={busy} previous={previous} result={result} error={error} onInspect={inspect}/>}
    {view==='history'&&<History records={records} selected={selected} onInspect={inspect} onClose={()=>setSelected(null)} onReload={reload}/>}
    {view==='settings'&&<Settings settings={settings} token={token} onSave={updateSettings}/>}
  </Layout>;
}
