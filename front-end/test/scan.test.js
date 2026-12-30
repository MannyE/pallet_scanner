import test from 'node:test';
import assert from 'node:assert/strict';
import { freshForm,eventFromForm,formFromEvent,filterHistory,getMetrics } from '../src/lib/warehouse.js';
import { deliverScan,validateConnection,checkConnection } from '../src/lib/delivery.js';

const form={...freshForm(),palletId:' PLT-10482 ',shipmentReference:'SHP-1'};
const event=eventFromForm(form);
const settings={mode:'sync',endpoint:'http://localhost:8787/api/scans'};
test('valid form maps to established event contract',()=>{
  assert.equal(event.pallet_id,'PLT-10482');
  assert.equal(event.site_id,'ATL-01');assert.equal(event.location_id,'DOCK-01');
  assert.equal(event.scanner_id,'SCN-ATL-01');assert.equal(event.event_type,'received');
  assert.ok(event.occurred_at.endsWith('Z'));assert.equal(event.shipment_reference,'SHP-1');
  assert.equal(eventFromForm(formFromEvent(event)).event_id,event.event_id);
  assert.throws(()=>eventFromForm({...form,palletId:' '}));
});
test('local recording makes no request',async()=>{
  const result=await deliverScan(event,{mode:'local'},'',()=>assert.fail('Called fetch'));
  assert.equal(result.status,'local');
});
test('external sync sends JSON and verifies acknowledgment',async()=>{
  const result=await deliverScan(event,settings,'example',async(url,options)=>{
    assert.equal(url,settings.endpoint);assert.equal(options.method,'POST');
    assert.equal(options.headers.Authorization,'Bearer example');
    assert.deepEqual(JSON.parse(options.body),event);
    return Response.json({ok:true,event_id:event.event_id,delivery_status:'received'},{status:202});
  });
  assert.equal(result.status,'acknowledged');
});
test('rejects negative and uncertain acknowledgments',async()=>{
  assert.equal((await deliverScan(event,settings,'',async()=>Response.json({ok:false},{status:400}))).status,'rejected');
  assert.equal((await deliverScan(event,settings,'',async()=>Response.json({ok:true,event_id:'incorrect'},{status:202}))).status,'unconfirmed');
  assert.equal((await deliverScan(event,settings,'',async()=>Response.json({ok:false},{status:429}))).status,'unconfirmed');
  assert.equal((await deliverScan(event,settings,'',async()=>{throw Error('offline')})).status,'unconfirmed');
});
test('validates destination and verifies connection',async()=>{
  assert.equal(validateConnection(settings.endpoint,''),null);
  assert.ok(validateConnection('https://events.example.com/api/scans',''));
  assert.equal(validateConnection('https://events.example.com/api/scans','token'),null);
  assert.ok(validateConnection('https://api.verkada.com/api/scans','token'));
  assert.equal(await checkConnection(settings.endpoint,'',async(url)=>{
    assert.equal(url.pathname,'/health');return Response.json({ok:true});
  }),true);
});
test('reporting and filters use actual records',()=>{
  const records=[{event,status:'local',attemptedAt:new Date().toISOString()}];
  assert.deepEqual(getMetrics(records),{total:1,acknowledged:0,local:1,attention:0});
  assert.equal(filterHistory(records,'10482','all').length,1);
  assert.equal(filterHistory(records,'unknown','all').length,0);
});
