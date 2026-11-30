import {test} from 'node:test';
import assert from 'node:assert/strict';
import {participantsStream,participantSnapshot} from '../worker/participants.mjs';
import {ApiError} from '../worker/errors.mjs';
test('live participant streams deliver changes and stop when authorization is revoked',async()=>{
  let n=0;const initial={participants:[]};
  const response=participantsStream(initial,async()=>{if(++n===1)return{participants:[{name:'Étudiant',email:'student@example.test'}]};throw new ApiError('private SQL details',403)},null,{interval:1,maxSnapshots:4});
  const body=await response.text();assert.match(response.headers.get('Content-Type'),/text\/event-stream/);assert.match(body,/event: participants/);assert.match(body,/Étudiant/);assert.match(body,/event: access-revoked/);assert.doesNotMatch(body,/private SQL/);assert.equal(n,2);
});
test('closing or aborting a live stream stops further queries and bounded streams reconnect',async()=>{
  const controller=new AbortController();let calls=0;
  const response=participantsStream({participants:[]},async()=>{calls++;return{participants:[]}},controller.signal,{interval:20,maxSnapshots:4});
  const reader=response.body.getReader();await reader.read();controller.abort();await reader.read();await reader.read();await new Promise(resolve=>setTimeout(resolve,30));assert.equal(calls,0);
  let bounded=0;const body=await participantsStream({participants:[]},async()=>{bounded++;return{participants:[]}},null,{interval:1,maxSnapshots:3}).text();assert.equal(bounded,2);assert.match(body,/retry: 250/);
});
test('each live snapshot checks current account status, ownership, and role',async()=>{
  let roles=['organizer'],owner='organizer',status='active';
  const db={profile:async()=>({roles,account_status:status}),getEvent:async()=>({organizer_id:owner}),all:async table=>table==='event_registrations'?[{student_id:'student',registered_at:'2026-11-30'}]:[{id:'student',first_name:'A',last_name:'Test',program_id:'p'}]};
  const refs={programs:[{uuid:'p',id:'SIIA'}]};const valid=await participantSnapshot(db,'organizer','event',refs);assert.equal(valid.participants[0].program,'SIIA');
  roles=[];await assert.rejects(()=>participantSnapshot(db,'organizer','event',refs),error=>error.status===403);
  roles=['organizer'];owner='another';await assert.rejects(()=>participantSnapshot(db,'organizer','event',refs),error=>error.status===403);
  owner='organizer';status='suspended';await assert.rejects(()=>participantSnapshot(db,'organizer','event',refs),error=>error.status===403);
});
