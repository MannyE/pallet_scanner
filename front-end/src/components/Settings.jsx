import React, { useState } from 'react';
import { PageHeading, PanelHeader } from './Layout.jsx';
import { checkConnection, validateConnection } from '../lib/delivery.js';

export default function Settings({settings,token,onSave}) {
  const [draft,setDraft]=useState({...settings});
  const [accessToken,setAccessToken]=useState(token);
  const [notice,setNotice]=useState(null);
  const [checking,setChecking]=useState(false);
  const update=(key,value)=>{setDraft(d=>({...d,[key]:value}));setNotice(null);};
  const save=(event)=>{
    event.preventDefault();
    const next={mode:draft.mode,endpoint:draft.endpoint.trim()};
    const nextToken=accessToken.trim();
    if(next.mode==='sync') {
      const error=validateConnection(next.endpoint,nextToken);
      if(error){setNotice({tone:'danger',text:error});return;}
    }
    try { onSave(next,nextToken);setNotice({tone:'success',text:'Connection settings saved.'}); }
    catch {setNotice({tone:'warning',text:'Settings saved for this session only. Browser storage is unavailable.'});}
  };
  const test=async()=>{
    setChecking(true);setNotice(null);
    try{await checkConnection(draft.endpoint.trim(),accessToken.trim());setNotice({tone:'success',text:'Connectivity confirmed.'});}
    catch(error){setNotice({tone:'danger',text:error.message});}
    finally{setChecking(false);}
  };
  return <>
    <PageHeading title="Settings" description="Manage how your warehouse sends scan records."/>
    <div className="settings-grid">
      <section className="panel settings-panel">
        <PanelHeader title="Event sync" description="Configure the approved destination for scan records."/>
        <form onSubmit={save}>
          <fieldset className="settings-fields" disabled={checking}>
            <legend className="sr-only">Event sync settings</legend>
            <div className="field"><label>Recording mode</label><div className="radio-group">
              <label className={'radio-card'+(draft.mode==='local'?' selected':'')}><input type="radio" name="recording-mode" checked={draft.mode==='local'} onChange={()=>update('mode','local')}/><div><strong>Local recording</strong><span>Save scan records on this device only.</span></div></label>
              <label className={'radio-card'+(draft.mode==='sync'?' selected':'')}><input type="radio" name="recording-mode" checked={draft.mode==='sync'} onChange={()=>update('mode','sync')}/><div><strong>External sync</strong><span>Send new scan records to an approved destination.</span></div></label>
            </div></div>
            {draft.mode==='sync' && <>
              <div className="field"><label htmlFor="endpoint">Destination URL <span className="required">*</span></label><input id="endpoint" type="url" value={draft.endpoint} onChange={e=>update('endpoint',e.target.value)} placeholder="https://events.example.com/api/scans" required autoComplete="off"/></div>
              <div className="field"><label htmlFor="token">Access token</label><input id="token" type="password" value={accessToken} onChange={e=>{setAccessToken(e.target.value);setNotice(null);}} placeholder="Enter access token" autoComplete="off"/><small className="field-help">The token is retained only while this page is open.</small></div>
              <button type="button" className="button secondary test-button" onClick={test} disabled={checking}>{checking?'Checking…':'Test connection'}</button>
            </>}
          </fieldset>
          {notice&&<div role="status" className={'feedback '+notice.tone}>{notice.text}</div>}
          <div className="form-actions"><button type="submit" className="button primary" disabled={checking}>Save settings</button></div>
        </form>
      </section>
    </div>
  </>;
}
