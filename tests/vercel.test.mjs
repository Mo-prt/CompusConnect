import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applicationRequest,createVercelHandler} from '../server/vercel.mjs';

test('Vercel restores public API paths and keeps query parameters, JSON, origin and session cookies',async()=>{
  const body=JSON.stringify({email:'prenom.nom@usms.ac.ma',password:'test-only-password'});
  const request=new Request('https://campus.example/api/index?__campus_path=%2Fapi%2Fauth%2Flogin&semester=S9',{
    method:'POST',headers:{'Content-Type':'application/json',Origin:'https://campus.example',Cookie:'campus_access_token=test-only'},body
  });
  const incoming=applicationRequest(request),url=new URL(incoming.url);
  assert.equal(url.origin,'https://campus.example');assert.equal(url.pathname,'/api/auth/login');
  assert.equal(url.searchParams.get('semester'),'S9');assert.equal(url.searchParams.has('__campus_path'),false);
  assert.equal(incoming.method,'POST');assert.equal(incoming.headers.get('Origin'),'https://campus.example');assert.equal(incoming.headers.get('Cookie'),'campus_access_token=test-only');assert.equal(await incoming.text(),body);
});

test('Vercel preserves PDF responses, redirects and separate authentication cookies',async()=>{
  const headers=new Headers({'Content-Type':'application/pdf',Location:'/#reset-password'});
  headers.append('Set-Cookie','campus_access_token=a; HttpOnly; Secure');headers.append('Set-Cookie','campus_refresh_token=b; HttpOnly; Secure');
  const expected=new Response(new Uint8Array([37,80,68,70]),{status:200,headers});
  const environment={SUPABASE_SECRET_KEY:'test-only'};
  const handler=createVercelHandler({fetch(request,env){assert.equal(new URL(request.url).pathname,'/api/academic/timetable.pdf');assert.equal(env,environment);return expected}},()=>environment);
  const actual=await handler.fetch(new Request('https://campus.example/api/index?__campus_path=/api/academic/timetable.pdf'));
  assert.equal(actual,expected);assert.equal(actual.headers.getSetCookie().length,2);assert.equal(actual.headers.get('Content-Type'),'application/pdf');assert.deepEqual([...new Uint8Array(await actual.arrayBuffer())],[37,80,68,70]);
  const redirect=await createVercelHandler({fetch:()=>new Response(null,{status:303,headers:{Location:'/#reset-password'}})}).fetch(new Request('https://campus.example/api/auth/recovery/callback?code=example'));
  assert.equal(redirect.status,303);assert.equal(redirect.headers.get('Location'),'/#reset-password');
});

test('Vercel forwards SSE incrementally and preserves client cancellation',async()=>{
  const controller=new AbortController();let incoming;
  const handler=createVercelHandler({fetch(request){incoming=request;return new Response(new ReadableStream({start(stream){stream.enqueue(new TextEncoder().encode('event: participants\ndata: {}\n\n'));stream.close()}}),{headers:{'Content-Type':'text/event-stream'}})}});
  const response=await handler.fetch(new Request('https://campus.example/api/index?__campus_path=/api/events/test/participants/stream',{signal:controller.signal}));
  assert.equal(response.headers.get('Content-Type'),'text/event-stream');assert.match(new TextDecoder().decode((await response.body.getReader().read()).value),/event: participants/);
  controller.abort();assert.equal(incoming.signal.aborted,true);
});

test('Vercel rejects ambiguous or external rewrite paths without calling the application',async()=>{
  const handler=createVercelHandler({fetch(){assert.fail('Invalid paths must not reach the application')}});
  for(const path of ['//outside.example/api/auth/login','/api/auth/login?other=1','/api/auth/login#fragment','/api/\\outside','/api/\u0000']){
    const url=new URL('https://campus.example/api/index');url.searchParams.set('__campus_path',path);
    assert.equal((await handler.fetch(new Request(url))).status,400);
  }
  assert.equal((await handler.fetch(new Request('https://campus.example/api/index?__campus_path=/api/auth/me&__campus_path=/api/public'))).status,400);
  const direct=new Request('https://campus.example/api/auth/me');assert.equal(applicationRequest(direct),direct);
});
