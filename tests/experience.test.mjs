import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import {editorScript} from './helpers/editor-script.mjs';
import {encodeFormattedText} from '../shared/formatted-text.mjs';

const academic=await fs.readFile(new URL('../src/academic.js',import.meta.url),'utf8');
const spaces=await fs.readFile(new URL('../src/spaces.js',import.meta.url),'utf8');
const core=await fs.readFile(new URL('../src/app.js',import.meta.url),'utf8'),experience=await fs.readFile(new URL('../src/experience.js',import.meta.url),'utf8'),theme=await fs.readFile(new URL('../src/theme.js',import.meta.url),'utf8');
const user={id:'student-id',name:'Amine Test',role:'student',roles:['student'],program:'SIIA',semester:'S9'};
const base={program:'SIIA',semester:'S9',semesterId:'semester-id',academicYear:'2026-2027',programs:[{id:'SIIA',uuid:'program-id',departmentId:'dept',name:'Systèmes intelligents',department:'Informatique',semester:'S9',head:'Responsable Test',initials:'RT',email:'department@example.test',office:'B12',hours:'Mardi'}],semesters:[{id:'semester-id',code:'S9',label:'Semestre 9'}],modules:[['DL','Deep Learning','Enseignant',4,'Apprendre les réseaux','DL']],schedule:[],events:[]};
const articleId='20000000-0000-4000-8000-000000000001';
const publicFixture={institution:{name:'Faculté Polydisciplinaire de Khouribga',university:'Université Sultan Moulay Slimane',city:'Khouribga, Maroc'},departments:[{code:'INFO',name:'Informatique',description:'Sciences informatiques.'}],programs:[{id:'SIIA',name:'Systèmes intelligents',department:'Informatique',description:'Parcours académique.'}],events:[],newsAvailable:true,news:[{id:articleId,title:'Actualité ouverte aux visiteurs',content:'Texte complet de la publication.\n\nInformations sur la vie du campus.',category:'campus',published_at:'2026-11-16T10:00:00Z',cover_url:'/api/public/news/'+articleId+'/cover'}]};
async function context({signedIn=true,offline=false,recoveryValid=false,passwordStatus=200,hash='',account=user,workspace=null,eventRows=base.events,publicData=publicFixture,bootstrapReply=null,profileReply=null,profileSaveReply=null}={}){
  const nodes=new Map(),handlers=[],calls=[];
  const get=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}},focus(){},setSelectionRange(){}});return nodes.get(id)};
  const root={dataset:{},style:{}};
  const document={documentElement:root,getElementById:get,addEventListener(name,fn,capture){handlers.push({name,fn,capture})},querySelector(){return null},querySelectorAll(){return[]},contains(){return true},body:{classList:{add(){},remove(){}}}};
  const location=new URL('https://campus.test/'+hash),history={replaceState(a,b,path){location.href=new URL(path,location.origin).href}};
  const ctx=vm.createContext({document,window:{addEventListener(){},scrollTo(){}},location,history,console,setTimeout,clearTimeout,Date,Intl,URL,URLSearchParams,Blob,Response,FormData:class{constructor(form){this.values=Object.entries(form.values||{})}[Symbol.iterator](){return this.values[Symbol.iterator]()}},fetch:async(url,options={})=>{
    calls.push({url,options});if(offline)throw Error('Hors ligne');
    if(url.endsWith('/public'))return Response.json(structuredClone(publicData));
    if(url.includes('/public/news/'))return Response.json({news:structuredClone(publicFixture.news[0])});
    if(url.endsWith('/auth/options'))return Response.json({google:false});
    if(url.endsWith('/auth/me'))return Response.json({user:signedIn?account:null});
    if(url.endsWith('/profile'))return options.method==='PUT'?(profileSaveReply?profileSaveReply(JSON.parse(options.body)):Response.json({ok:true,user:account})):(profileReply?profileReply():Response.json({user:account,programs:publicData.programs,canChangeProgram:account.roles.includes('admin')||account.roles.includes('student')&&!account.roles.some(role=>['teacher','department_head'].includes(role))}));
    if(url.includes('/bootstrap'))return bootstrapReply?bootstrapReply(url):Response.json({...structuredClone(base),events:structuredClone(eventRows),user:signedIn?account:null});
    if(url.endsWith('/campus'))return Response.json({...vm.runInContext('emptyCampus()',ctx),...structuredClone(workspace||{})});
    if(url.endsWith('/auth/recovery'))return Response.json({valid:recoveryValid});
    if(url.endsWith('/auth/recover'))return Response.json({message:'Si un compte correspond à cette adresse, un lien de réinitialisation vous sera envoyé.'});
    if(url.endsWith('/auth/password'))return passwordStatus===200?Response.json({ok:true,sessionsRevoked:true,message:'Votre mot de passe a été modifié. Connectez-vous avec le nouveau mot de passe.'}):Response.json({error:'Ce lien a expiré.'},{status:passwordStatus});
    if(url.endsWith('/auth/login'))return Response.json({user:account});
    return Response.json({ok:true});
  }});
  vm.runInContext(editorScript,ctx);vm.runInContext(theme,ctx);vm.runInContext(core,ctx);vm.runInContext(spaces,ctx);vm.runInContext(academic,ctx);vm.runInContext(experience,ctx);await new Promise(resolve=>setTimeout(resolve,50));return{ctx,get,calls,handlers,location,root};
}

test('an unassigned student is not offered public programs or a misleading empty timetable',async()=>{
  const message='Aucune filière active n’est affectée à votre compte. Contactez l’administration pour compléter votre profil.';
  const {ctx,get}=await context({hash:'#schedule',account:{...user,program:'',semester:''},publicData:{...publicFixture,programs:[{id:'MBF',name:'Banque et finance'},...publicFixture.programs]},bootstrapReply:()=>Response.json({error:message},{status:403})});
  assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(state.data.programs)',ctx)),[]);
  const html=get('app').innerHTML;assert.match(html,/Affectation académique à compléter/);assert.match(html,/Contactez l’administration/);
  assert.doesNotMatch(html,/id="program-select"|Télécharger PDF|Aucune séance publiée|MBF/);
});

test('student timetable refresh derives the program from the server instead of a stale public selection',async()=>{
  const {ctx,get,calls}=await context({hash:'#schedule'});
  vm.runInContext("state.program='MBF';state.semesterId='';state.error='Ancien refus'",ctx);
  await vm.runInContext('refresh()',ctx);
  const requests=calls.filter(c=>c.url.includes('/bootstrap'));
  assert.ok(requests.length>=2);assert.ok(requests.every(c=>!new URL(c.url,'https://campus.test').searchParams.has('program')));
  assert.equal(vm.runInContext('state.program',ctx),'SIIA');assert.equal(vm.runInContext('state.error',ctx),null);
  assert.match(get('app').innerHTML,/<select id="program-select"[^>]*disabled/);assert.match(get('app').innerHTML,/SIIA · Systèmes intelligents/);assert.doesNotMatch(get('app').innerHTML,/MBF/);
});

test('an unassigned student can select an active program in their profile and refresh all academic state after saving',async()=>{
  let saved=false,account={...user,program:'',semester:''},received;
  const program={id:'MBF',name:'Banque et finance',department:'Économie',semester:'S1'};
  const publicData={...publicFixture,programs:[...publicFixture.programs,program]};
  const {ctx,get,calls,handlers}=await context({hash:'#profile',account,publicData,
    profileReply:()=>Response.json({user:account,programs:publicData.programs,canChangeProgram:true}),
    profileSaveReply:input=>{received=input;saved=true;account={...user,name:input.name,program:input.program,semester:'S1'};return Response.json({ok:true,user:account})},
    bootstrapReply:()=>saved?Response.json({...structuredClone(base),user:account,program:'MBF',programs:[program],semester:'S1',semesterId:'mbf-semester',modules:[['FIN','Finance','Professeur',3,'Objectifs','FIN']]}):Response.json({error:'Choisissez votre filière dans Mon profil.'},{status:403})
  });
  await new Promise(resolve=>setTimeout(resolve,25));
  let html=get('app').innerHTML;assert.match(html,/<select name="program" required>/);assert.match(html,/value="SIIA"/);assert.match(html,/value="MBF"/);assert.doesNotMatch(html,/<input type="hidden" name="program"|contactez l’administration/);
  vm.runInContext("state.week=8;state.semesterId='old-semester';state.academicData={old:true};state.workspace.documents=[{id:'old-document'}]",ctx);
  const submit=handlers.find(h=>h.name==='submit'&&h.capture===true).fn;
  const form={id:'profile-form',values:{name:'Amine Modifié',program:'MBF'},querySelector(selector){return selector.includes('error')?get('profile-error'):{disabled:false}}};
  await submit({target:form,preventDefault(){},stopImmediatePropagation(){}});await new Promise(resolve=>setTimeout(resolve,25));
  assert.deepEqual(received,{name:'Amine Modifié',program:'MBF'});assert.equal(vm.runInContext('state.user.program',ctx),'MBF');assert.equal(vm.runInContext('state.program',ctx),'MBF');assert.equal(vm.runInContext('state.semesterId',ctx),'mbf-semester');assert.equal(vm.runInContext('state.week',ctx),0);
  assert.equal(vm.runInContext('state.error',ctx),null);assert.equal(vm.runInContext('state.academicData',ctx),null);assert.equal(vm.runInContext('state.workspace.documents.length',ctx),0);assert.equal(vm.runInContext('state.data.modules[0][1]',ctx),'Finance');
  html=get('app').innerHTML;assert.match(html,/value="MBF" selected/);assert.doesNotMatch(html,/Aucune filière active/);
  const write=calls.findIndex(c=>c.url==='/api/profile'&&c.options.method==='PUT');assert.ok(write>=0);assert.ok(calls.slice(write+1).some(c=>c.url.includes('/bootstrap')&&!c.url.includes('old-semester')));
});

test('a rejected profile change preserves the current program and displays the server error',async()=>{
  const {ctx,get,handlers,calls}=await context({hash:'#profile',profileSaveReply:()=>Response.json({error:'Sélectionnez une filière active.'},{status:400})});
  await new Promise(resolve=>setTimeout(resolve,20));const count=calls.filter(c=>c.url.includes('/bootstrap')).length;
  const submit=handlers.find(h=>h.name==='submit'&&h.capture===true).fn;
  const form={id:'profile-form',values:{name:'Amine Test',program:'BAD'},querySelector(selector){return selector.includes('error')?get('profile-error'):{disabled:false}}};
  await submit({target:form,preventDefault(){},stopImmediatePropagation(){}});
  assert.match(get('profile-error').innerHTML,/Sélectionnez une filière active/);assert.equal(vm.runInContext('state.user.program',ctx),'SIIA');assert.equal(calls.filter(c=>c.url.includes('/bootstrap')).length,count);
});

test('a saved program does not display the previous modules if academic reloading is temporarily unavailable',async()=>{
  let saved=false,account=user;
  const {ctx,get,handlers}=await context({hash:'#profile',profileReply:()=>Response.json({user:account,programs:publicFixture.programs,canChangeProgram:true}),
    profileSaveReply:()=>{saved=true;account={...user,program:'MBF',semester:'S1'};return Response.json({ok:true,user:account})},
    bootstrapReply:()=>saved?Response.json({error:'Service temporairement indisponible.'},{status:503}):Response.json({...structuredClone(base),user:account})});
  await new Promise(resolve=>setTimeout(resolve,20));
  const submit=handlers.find(h=>h.name==='submit'&&h.capture===true).fn;
  const form={id:'profile-form',values:{name:'Amine Test',program:'MBF'},querySelector(selector){return selector.includes('error')?get('profile-error'):{disabled:false}}};
  await submit({target:form,preventDefault(){},stopImmediatePropagation(){}});await new Promise(resolve=>setTimeout(resolve,20));
  assert.equal(vm.runInContext('state.user.program',ctx),'MBF');assert.equal(vm.runInContext('state.data.modules.length',ctx),0);
  assert.match(get('toast').textContent,/profil est enregistré.*Réessayez/);
  vm.runInContext("state.page='schedule';render()",ctx);
  assert.match(get('app').innerHTML,/Données académiques indisponibles/);assert.match(get('app').innerHTML,/data-action="retry"/);assert.doesNotMatch(get('app').innerHTML,/Deep Learning|Affectation académique à compléter/);
});

test('public, account and academic screens share the theme without rerendering a form or calling the API',async()=>{
  const {ctx,get,calls,root}=await context({signedIn:false});
  for(const page of ['landing','campus','news','events','help','login','register','forgot-password','reset-password','documents']){
    vm.runInContext(`state.page='${page}';render()`,ctx);assert.match(get('app').innerHTML,/data-action="toggle-theme"/,page);
  }
  vm.runInContext("state.page='register';render()",ctx);const before=get('app').innerHTML,requestCount=calls.length;
  await vm.runInContext("onAction('toggle-theme',{dataset:{}})",ctx);assert.equal(root.dataset.theme,'light');assert.equal(get('app').innerHTML,before);assert.equal(calls.length,requestCount);
  vm.runInContext("state.page='login';render()",ctx);assert.match(get('app').innerHTML,/Activer le mode sombre/);assert.doesNotMatch(get('app').innerHTML,/name="program"/);
  const member=await context();
  for(const page of ['choose-profile','dashboard','department','modules','schedule','announcements','documents','library','complaints','events','registrations','organizer','news','lost','collaboration','assistant','recommendations','map','marketplace','profile','help']){
    vm.runInContext(`state.page='${page}';render()`,member.ctx);assert.match(member.get('app').innerHTML,/data-action="toggle-theme"/,page);
  }
});

test('public landing stays usable when Supabase is offline and stays within the academic scope',async()=>{
  const {ctx,get}=await context({signedIn:false,offline:true});
  assert.match(get('app').innerHTML,/Le portail étudiant/);assert.match(get('app').innerHTML,/fpk-campus.jpg/);assert.match(get('app').innerHTML,/Actualités du campus/);assert.match(get('app').innerHTML,/retry-public/);assert.match(get('app').innerHTML,/#register/);assert.doesNotMatch(get('app').innerHTML,/class="news-briefing"/);
  vm.runInContext("state.page='login';render()",ctx);assert.match(get('app').innerHTML,/experience-auth/);assert.match(get('app').innerHTML,/#forgot-password/);assert.ok(!get('app').innerHTML.includes('remember'));assert.ok(!get('app').innerHTML.includes('Formations'));assert.ok(!get('app').innerHTML.includes('Continuer avec Google'));
});

test('anonymous visitors can discover the campus, list news and read a complete article without private API calls',async()=>{
  const {ctx,get,calls}=await context({signedIn:false});
  assert.match(get('app').innerHTML,/Actualités du campus/);assert.match(get('app').innerHTML,/Actualité ouverte aux visiteurs/);
  const landing=get('app').innerHTML,newsStart=landing.indexOf('class="landing-news"'),featured=landing.slice(newsStart,landing.indexOf('</section>',newsStart));
  const heroStart=landing.indexOf('class="landing-hero"'),heroEnd=landing.indexOf('</section>',heroStart);
  assert.ok(heroStart>=0&&heroStart<newsStart&&newsStart<landing.indexOf('class="public-events"'));assert.match(landing.slice(heroEnd,newsStart),/^<\/section><section $/);assert.doesNotMatch(landing,/class="news-briefing"|public-news-preview/);
  assert.equal((landing.match(/<h1[ >]/g)||[]).length,1);assert.match(featured,/<h2 id="landing-news-title">Actualités du campus<\/h2>/);
  assert.match(featured,new RegExp('href="#news/'+articleId+'"'));assert.match(featured,new RegExp('src="/api/public/news/'+articleId+'/cover"'));assert.match(featured,/loading="lazy"/);assert.match(featured,/data-count="1"/);
  vm.runInContext("{const first=state.publicData.news[0];state.publicData.news=[first,...Array.from({length:4},(_,i)=>({...first,id:first.id.slice(0,-1)+(i+2),title:'Autre actualité '+(i+2),cover_url:i===0?null:first.cover_url}))];render()}",ctx);
  assert.equal((get('app').innerHTML.match(/class="landing-news-card"/g)||[]).length,3);assert.match(get('app').innerHTML,/landing-news-placeholder/);assert.match(get('app').innerHTML,/data-count="3"/);assert.doesNotMatch(get('app').innerHTML,/Autre actualité [45]/);
  vm.runInContext("state.publicData.news=[];render()",ctx);assert.match(get('app').innerHTML,/Aucune actualité publiée/);assert.doesNotMatch(get('app').innerHTML,/class="landing-news-card"/);
  vm.runInContext(`state.publicData.news=${JSON.stringify(publicFixture.news)}`,ctx);
  vm.runInContext("state.page='campus';render()",ctx);assert.match(get('app').innerHTML,/Informatique/);assert.match(get('app').innerHTML,/Systèmes intelligents/);assert.ok(!get('app').innerHTML.includes('class="sidebar"'));
  vm.runInContext("state.page='news';render()",ctx);assert.match(get('app').innerHTML,/Actualité ouverte aux visiteurs/);assert.match(get('app').innerHTML,/filter-news/);assert.ok(!get('app').innerHTML.includes('experience-auth'));
  vm.runInContext(`state.page='news/${articleId}';render()`,ctx);await new Promise(resolve=>setTimeout(resolve,25));
  assert.match(get('app').innerHTML,/Texte complet de la publication/);assert.match(get('app').innerHTML,/public-article-cover/);assert.match(get('app').innerHTML,/#news/);
  assert.ok(calls.some(c=>c.url==='/api/public'));assert.ok(!calls.some(c=>c.url.includes('/bootstrap')||c.url==='/api/campus'));
  vm.runInContext("state.page='documents';render()",ctx);assert.match(get('app').innerHTML,/Connectez-vous/);
});

test('public news text is escaped and publishers are told that news will be visible without an account',async()=>{
  const {ctx,get}=await context({signedIn:false});
  vm.runInContext(`state.publicData.news[0].title='<img src=x onerror=alert(1)>';state.page='news';render()`,ctx);
  assert.match(get('app').innerHTML,/&lt;img/);assert.ok(!get('app').innerHTML.includes('<img src=x'));
  vm.runInContext("state.page='landing';render()",ctx);assert.match(get('app').innerHTML,/&lt;img/);assert.ok(!get('app').innerHTML.includes('<img src=x'));
  vm.runInContext("state.user={id:'teacher',role:'teacher',roles:['teacher'],name:'Enseignant',program:'SIIA'};resourceForm('news')",ctx);
  assert.match(get('modal-root').innerHTML,/visibles par tous les visiteurs, sans compte/);
});

test('teacher announcements and organizer news use the editor and render readable public previews',async()=>{
  const {ctx,get}=await context(),message=encodeFormattedText([['p','Programme ',['strong','ouvert à tous les étudiants'],'.'],['ul',['li','Atelier'],['li','Échanges']]]);
  vm.runInContext(`state.user={id:'teacher',roles:['teacher'],role:'teacher',name:'Professeur'};state.workspace.modules=[{id:'module-id',title:'Un module',writable:true}];state.workspace.announcements=[{id:'announcement-id',title:'Informations',body:${JSON.stringify(message)},published_at:'2026-11-24'}];resourceForm('announcement')`,ctx);
  assert.match(get('modal-root').innerHTML,/data-rich-name="body"/);
  await vm.runInContext("onAction('view-announcement',{dataset:{id:'announcement-id'}})",ctx);assert.match(get('modal-root').innerHTML,/<strong>ouvert à tous les étudiants<\/strong>/);assert.doesNotMatch(get('modal-root').innerHTML,/CCRT1/);
  vm.runInContext("resourceForm('news')",ctx);assert.match(get('modal-root').innerHTML,/data-rich-name="content"/);
  vm.runInContext(`state.publicData.news[0].content=${JSON.stringify(message)};state.page='landing';render()`,ctx);assert.match(get('app').innerHTML,/Programme ouvert à tous les étudiants/);assert.doesNotMatch(get('app').innerHTML,/CCRT1/);
  vm.runInContext("state.newsDetail=state.publicData.news[0];state.page='news-detail';render()",ctx);assert.match(get('app').innerHTML,/<strong>ouvert à tous les étudiants<\/strong>/);
});

test('all sixteen-screen routes render with actual program data and no placeholder records',async()=>{
  const {ctx,get}=await context();
  const pages=['landing','register','login','choose-profile','dashboard','department','modules','schedule','announcements','documents','complaints','events','news','lost','collaboration','assistant','map','marketplace','library','recommendations'];
  for(const page of pages){vm.runInContext(`state.page='${page}';render()`,ctx);const html=get('app').innerHTML;assert.ok(html.length>800,page);assert.ok(!html.includes('undefined'),page);assert.ok(!html.includes('NaN'),page)}
  vm.runInContext("state.page='dashboard';render()",ctx);assert.match(get('app').innerHTML,/SIIA/);assert.match(get('app').innerHTML,/S9/);assert.match(get('app').innerHTML,/0 publication/);
});

test('role choice is restricted to assigned roles without an access-request workflow',async()=>{
  const {ctx,get,calls}=await context();
  vm.runInContext("state.page='choose-profile';render()",ctx);
  assert.match(get('app').innerHTML,/data-value="organizer"[^>]*disabled/);
  await vm.runInContext("onAction('select-role',{dataset:{value:'organizer'}})",ctx);
  assert.equal(vm.runInContext('state.selectedRole',ctx),'student');
  assert.ok(!get('app').innerHTML.includes('Demander cet accès'));
  assert.equal(get('modal-root').innerHTML,'');
  assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(state.user.roles)',ctx)),['student']);assert.ok(!calls.some(c=>c.url.includes('/role-requests')));
  vm.runInContext("state.user=null;state.page='complaints';render()",ctx);assert.match(get('app').innerHTML,/Connectez-vous/);assert.ok(!get('app').innerHTML.includes('Nouvelle réclamation'));
});

test('user content is escaped in lists, chat answers and source labels',async()=>{
  const {ctx,get}=await context();
  vm.runInContext(`state.workspace.news=[{id:'test',title:'<img src=x onerror=alert(1)>',content:'<script>danger</script>',created_at:'2026-11-16'}];state.page='news';render()`,ctx);
  assert.ok(!get('app').innerHTML.includes('<script>danger'));assert.match(get('app').innerHTML,/&lt;img/);
  vm.runInContext(`state.chat=[{id:'message',sender:'assistant',content:'<script>danger</script>',sources:[{id:'source',url:'#modules',title:'<b>Source</b>'}]}];state.page='assistant';render()`,ctx);
  assert.ok(!get('app').innerHTML.includes('<script>danger'));assert.match(get('app').innerHTML,/&lt;b&gt;Source/);
});

test('login sends only email and password while registration checks confirmation',async()=>{
  const {ctx,get,calls,handlers}=await context({signedIn:false});
  const submit=handlers.find(h=>h.name==='submit'&&h.capture===true).fn;
  const form={id:'experience-auth',dataset:{mode:'register'},values:{name:'Amine',email:'amine@example.test',password:'password-test',confirmation:'different',program:'SIIA'},elements:{},querySelector(selector){return selector.includes('error')?get('test-error'):{disabled:false}}};
  await submit({target:form,preventDefault(){},stopImmediatePropagation(){}});assert.match(get('test-error').innerHTML,/ne correspondent pas/);assert.ok(!calls.some(c=>c.url.endsWith('/auth/register')));
  form.dataset.mode='login';delete form.values.name;form.values.confirmation='password-test';
  await submit({target:form,preventDefault(){},stopImmediatePropagation(){}});
  const call=calls.find(c=>c.url.endsWith('/auth/login'));assert.deepEqual(Object.keys(JSON.parse(call.options.body)).sort(),['email','password']);assert.equal(vm.runInContext('state.page',ctx),'choose-profile');
});

test('only registration asks for a programme and enforces the university email format',async()=>{
  const {ctx,get,calls,handlers}=await context({signedIn:false});
  vm.runInContext("state.data.programs=[];state.page='login';render()",ctx);let html=get('app').innerHTML;
  assert.doesNotMatch(html,/name="program"|pattern=|type="submit" disabled/);assert.match(html,/#forgot-password/);
  vm.runInContext("state.page='register';render()",ctx);html=get('app').innerHTML;assert.match(html,/name="program" required/);assert.match(html,/pattern=/);assert.match(html,/Format : prenom.nom@usms.ac.ma/);assert.match(html,/type="submit" disabled/);
  const submit=handlers.find(h=>h.name==='submit'&&h.capture===true).fn;
  const form=recoveryForm('register',{name:'Amine Test',email:'amine.test@gmail.com',password:'password-test',confirmation:'password-test',program:'SIIA'},get);
  await submit(submitEvent(form));assert.match(get('test-error').innerHTML,/prenom.nom@usms.ac.ma/);assert.ok(!calls.some(call=>call.url.endsWith('/auth/register')));
  for(const email of ['prenom.nom@usms.ac.ma','Jean-Pierre.El-Alami@USMS.AC.MA'])assert.equal(vm.runInContext(`isUniversityEmail(${JSON.stringify(email)})`,ctx),true);
  for(const email of ['prenom@usms.ac.ma','prenom..nom@usms.ac.ma','prenom.nom@usms.ac.ma.evil'])assert.equal(vm.runInContext(`isUniversityEmail(${JSON.stringify(email)})`,ctx),false);
  form.values.email=' Amine.Test@USMS.AC.MA ';await submit(submitEvent(form));
  const call=calls.find(call=>call.url.endsWith('/auth/register'));assert.deepEqual(JSON.parse(call.options.body),{email:'amine.test@usms.ac.ma',password:'password-test',name:'Amine Test',program:'SIIA'});
});

test('news filters are behind one button and can be applied, edited and reset for visitors and members',async()=>{
  for(const signedIn of [false,true]){
    const {ctx,get,handlers}=await context({signedIn,hash:'#news'}),group=signedIn?'news':'public-news';
    vm.runInContext(`state.publicData.news.push({id:'other',title:'Forum de recherche',content:'Rencontre scientifique.',category:'research',published_at:'2026-11-16'});state.workspace.news=state.publicData.news;render()`,ctx);
    let html=get('app').innerHTML;assert.match(html,/filter-news/);assert.doesNotMatch(html,/id="content-search"|class="tabs"|Les nouvelles de la FPK, accessibles à tous sans connexion/);
    await vm.runInContext(`onAction('filter-news',{dataset:{group:'${group}'}})`,ctx);
    html=get('modal-root').innerHTML;assert.match(html,/name="category"/);assert.match(html,/name="query"/);assert.match(html,/Réinitialiser/);
    const submit=handlers.find(h=>h.name==='submit'&&h.capture===true).fn,form={...recoveryForm('',{category:'research',query:'Forum'},get),id:'news-filter-form',dataset:{group}};
    await submit(submitEvent(form));html=get('app').innerHTML;assert.match(html,/Forum de recherche/);assert.doesNotMatch(html,/Actualité ouverte aux visiteurs/);assert.match(html,/Filtrer \(2\)/);assert.equal(get('modal-root').innerHTML,'');
    await vm.runInContext(`onAction('filter-news',{dataset:{group:'${group}'}})`,ctx);html=get('modal-root').innerHTML;assert.match(html,/value="research" selected/);assert.match(html,/value="Forum"/);
    form.values.query='aucun résultat';await submit(submitEvent(form));assert.doesNotMatch(get('app').innerHTML,/Forum de recherche/);assert.match(get('app').innerHTML,/filter-news/);
    await vm.runInContext(`onAction('reset-news-filters',{dataset:{group:'${group}'}})`,ctx);html=get('app').innerHTML;assert.match(html,/Forum de recherche/);assert.match(html,/Actualité ouverte aux visiteurs/);assert.doesNotMatch(html,/Filtrer \(/);
  }
});

test('legacy news forms and filters only offer the category available in the database',async()=>{
  const {ctx,get}=await context();
  vm.runInContext("state.user={id:'teacher',name:'Enseignant',role:'teacher',roles:['teacher']};state.workspace.newsCategories=false;resourceForm('news')",ctx);
  const form=get('modal-root').innerHTML;assert.match(form,/name="category" value="campus"/);assert.doesNotMatch(form,/select name="category"/);assert.match(form,/visibles par tous les visiteurs/);
  vm.runInContext("closeModal();state.publicData.newsCategories=false;newsFilterForm('public-news')",ctx);
  const filters=get('modal-root').innerHTML;assert.match(filters,/value="campus"/);assert.doesNotMatch(filters,/value="research"|value="clubs"|value="partners"/);
});

function recoveryForm(mode,values,get){return{id:'experience-auth',dataset:{mode},values,elements:{},querySelector(selector){return selector.includes('error')?get('test-error'):{disabled:false}}}}
const submitEvent=form=>({target:form,preventDefault(){},stopImmediatePropagation(){}});

test('forgot-password is accessible without programme data and sends only the account email',async()=>{
  const {ctx,get,calls,handlers}=await context({signedIn:false,hash:'#forgot-password'});
  vm.runInContext('state.data.programs=[];render()',ctx);
  let html=get('app').innerHTML;assert.match(html,/data-mode="forgot-password"/);assert.match(html,/ce même navigateur/);assert.doesNotMatch(html,/name="program"|name="password"|type="submit" disabled/);
  const submit=handlers.find(h=>h.name==='submit'&&h.capture===true).fn;
  await submit(submitEvent(recoveryForm('forgot-password',{email:'unknown@example.test'},get)));
  const sent=calls.find(call=>call.url.endsWith('/auth/recover'));assert.deepEqual(JSON.parse(sent.options.body),{email:'unknown@example.test'});
  html=get('app').innerHTML;assert.match(html,/Si un compte correspond/);assert.match(html,/unknown@example.test/);assert.equal(vm.runInContext('state.user',ctx),null);
});

test('valid recovery checks the link, rejects mismatched passwords, then returns to login with private state cleared',async()=>{
  const {ctx,get,calls,handlers}=await context({signedIn:true,recoveryValid:true,hash:'#reset-password'});
  await new Promise(resolve=>setTimeout(resolve,25));assert.match(get('app').innerHTML,/data-mode="reset-password"/);assert.match(get('app').innerHTML,/autocomplete="new-password"/);assert.ok(calls.some(call=>call.url.endsWith('/auth/recovery')));
  const submit=handlers.find(h=>h.name==='submit'&&h.capture===true).fn,form=recoveryForm('reset-password',{password:'new-password',confirmation:'different'},get);
  await submit(submitEvent(form));assert.match(get('test-error').innerHTML,/ne correspondent pas/);assert.ok(!calls.some(call=>call.url.endsWith('/auth/password')));
  vm.runInContext("state.chat=[{content:'private chat'}];state.workspace.complaints=[{id:'private'}]",ctx);
  form.values.confirmation='new-password';await submit(submitEvent(form));
  const update=calls.find(call=>call.url.endsWith('/auth/password'));assert.deepEqual(JSON.parse(update.options.body),{password:'new-password',confirmation:'new-password'});
  assert.equal(vm.runInContext('state.page',ctx),'login');assert.equal(vm.runInContext('state.user',ctx),null);assert.equal(vm.runInContext('state.workspace.complaints.length+state.chat.length',ctx),0);assert.match(get('app').innerHTML,/Votre mot de passe a été modifié/);
});

test('invalid, expired and unavailable recovery links offer an appropriate way to retry',async()=>{
  const invalid=await context({signedIn:false,hash:'#reset-password'});await new Promise(resolve=>setTimeout(resolve,25));assert.match(invalid.get('app').innerHTML,/Demander un nouveau lien/);assert.doesNotMatch(invalid.get('app').innerHTML,/name="password"/);
  const expired=await context({signedIn:false,recoveryValid:true,passwordStatus:401,hash:'#reset-password'});await new Promise(resolve=>setTimeout(resolve,25));
  await expired.handlers.find(h=>h.name==='submit'&&h.capture===true).fn(submitEvent(recoveryForm('reset-password',{password:'new-password',confirmation:'new-password'},expired.get)));
  assert.match(expired.get('app').innerHTML,/Demander un nouveau lien/);assert.doesNotMatch(expired.get('app').innerHTML,/name="password"/);
  const offline=await context({signedIn:false,offline:true,hash:'#reset-password'});await new Promise(resolve=>setTimeout(resolve,25));assert.match(offline.get('app').innerHTML,/retry-recovery/);
  const callback=await context({signedIn:false,hash:'?recovery=invalid#forgot-password'});assert.match(callback.get('app').innerHTML,/déjà été utilisé/);assert.equal(callback.location.search,'');
});


test('all application screens omit removed branding and out-of-scope entry points',async()=>{
  const {ctx,get}=await context();
  for(const page of ['landing','login','register','choose-profile','dashboard','department','modules','schedule','announcements','documents','library','complaints','events','news','lost','collaboration','assistant','recommendations','map','marketplace','profile']){
    vm.runInContext(`state.page='${page}';render()`,ctx);
    const html=get('app').innerHTML;
    assert.doesNotMatch(html,/Mine &|Innovation|héritage|intelligence de demain|khouribga-mine|Continuer avec Google|Se souvenir|Mes notifications|Demander un accès|Formations|#programs|#about/,page);
  }
  for(const page of ['about','programs']){
    vm.runInContext(`state.page='${page}';render()`,ctx);assert.equal(vm.runInContext('state.page',ctx),'landing');
  }
});

const staffUser={...user,id:'teacher-id',name:'Ahmed Maless',email:'a.maless@usms.ma',role:'teacher',roles:['teacher']};
const teachingFixture={programs:[{id:'SIIA',uuid:'program-id',name:'Systèmes intelligents'},{id:'SCI',uuid:'science-id',name:'Sciences'}],semesters:[{id:'semester-id',label:'Semestre 9',academicYear:'2026-2027'}],modules:[{id:'module-id',code:'DL',title:'Deep Learning',programs:['SIIA'],semester_id:'semester-id',writable:true,weekly_hours:4},{id:'read-only',code:'SCI',title:'Statistiques',programs:['SCI'],semester_id:'semester-id',writable:false,weekly_hours:2}],schedule:[{moduleId:'module-id',program:'SIIA',semesterId:'semester-id',day:0,start:'09:00',end:'11:00',sessionDate:null,title:'Deep Learning',teacher:'Ahmed Maless',room:'B12',type:'Cours'}]};
const staffWorkspace={teaching:teachingFixture,modules:teachingFixture.modules,complaints:[{id:'complaint-managed',subject:'Dossier à traiter',status:'submitted',manageable:true,student_id:'other-student',submitted_at:'2026-11-20'},{id:'complaint-own',subject:'Mon dossier personnel',status:'submitted',manageable:false,student_id:'teacher-id',submitted_at:'2026-11-20'}]};
const ownedEvent={id:'event-owned',owner_id:'organizer-id',title:'Événement de mon espace',description:'Une rencontre du campus.',status:'published',date:'2030-12-01',starts_at:'2030-12-01T09:00:00Z',time:'09:00',endTime:'12:00',endDate:'2030-12-01',location:'Amphi A',category:'Conférence',registered:0,capacity:30,programs:[],targeted:false};

test('teacher workspace shows assigned teaching, scoped publication forms and manageable complaints',async()=>{
  const {ctx,get,handlers}=await context({account:staffUser,workspace:staffWorkspace,hash:'#teaching'});
  assert.match(get('app').innerHTML,/ESPACE ENSEIGNANT/);assert.match(get('app').innerHTML,/Dossier à traiter/);assert.doesNotMatch(get('app').innerHTML,/Mon dossier personnel|href="#registrations"|Créer un événement/);assert.match(get('app').innerHTML,/Changer d’espace/);
  vm.runInContext("state.page='teaching-modules';render()",ctx);assert.match(get('app').innerHTML,/Deep Learning/);assert.match(get('app').innerHTML,/Statistiques/);
  const change=handlers.filter(h=>h.name==='change').at(-1).fn;change({target:{id:'staff-program',value:'SCI'}});assert.match(get('app').innerHTML,/Statistiques/);assert.doesNotMatch(get('app').innerHTML,/<h3>Deep Learning/);
  change({target:{id:'staff-program',value:'all'}});await vm.runInContext("onAction('new-resource',{dataset:{kind:'announcement',parent:'module-id'}})",ctx);
  assert.match(get('modal-root').innerHTML,/value="module-id" selected/);assert.doesNotMatch(get('modal-root').innerHTML,/value="read-only"/);
  vm.runInContext("closeModal();state.page='teaching-schedule';render()",ctx);assert.match(get('app').innerHTML,/B12/);assert.match(get('app').innerHTML,/Ahmed Maless/);
  vm.runInContext("state.page='complaints';render()",ctx);assert.match(get('app').innerHTML,/Réclamations à traiter/);assert.match(get('app').innerHTML,/Dossier à traiter/);assert.doesNotMatch(get('app').innerHTML,/Mon dossier personnel|Nouvelle réclamation/);
});

test('an organizer sees only manageable events and multi-role switching survives a workspace refresh',async()=>{
  const account={...staffUser,id:'organizer-id',role:'organizer',roles:['teacher','organizer']};
  const {ctx,get}=await context({account,workspace:staffWorkspace,eventRows:[ownedEvent,{...ownedEvent,id:'draft',title:'Mon brouillon',status:'draft'},{...ownedEvent,id:'foreign',owner_id:'another',title:'Événement étranger'}],hash:'#organizer'});
  assert.match(get('app').innerHTML,/Créer un événement/);assert.match(get('app').innerHTML,/Publier une actualité/);assert.match(get('app').innerHTML,/Mon brouillon/);assert.doesNotMatch(get('app').innerHTML,/Événement étranger|href="#registrations"/);
  await vm.runInContext("onAction('set-tab',{dataset:{group:'organizer-status',value:'draft'}})",ctx);assert.match(get('app').innerHTML,/Mon brouillon/);assert.doesNotMatch(get('app').innerHTML,/Événement de mon espace/);
  vm.runInContext("state.page='choose-profile';render()",ctx);await vm.runInContext("onAction('select-role',{dataset:{value:'teacher'}});onAction('continue-role',{dataset:{}})",ctx);
  assert.equal(vm.runInContext('state.page',ctx),'teaching');await vm.runInContext('refresh()',ctx);assert.equal(vm.runInContext('state.activeRole',ctx),'teacher');assert.match(get('app').innerHTML,/Publier une annonce/);
  let savedSpace;ctx.window.sessionStorage={getItem:()=>savedSpace,setItem(key,value){savedSpace=value}};
  vm.runInContext("rememberSpace('teacher');state.activeRole=''",ctx);assert.equal(vm.runInContext('spaceRole()',ctx),'teacher');
  vm.runInContext("state.user.roles=['student'];state.user.role='student';state.page='teaching';render()",ctx);assert.match(get('app').innerHTML,/Cet espace est réservé/);assert.doesNotMatch(get('app').innerHTML,/Publier une annonce/);
});

test('participants refresh automatically, pause in a hidden tab, and stop on closure or revoked access',async()=>{
  const account={...user,id:'organizer-id',role:'organizer',roles:['organizer']};
  const {ctx,get,calls}=await context({account,eventRows:[ownedEvent],hash:'#organizer'}),pending=new Set();
  ctx.setTimeout=(fn,ms)=>{assert.equal(ms,1000);pending.add(fn);return fn};ctx.clearTimeout=fn=>pending.delete(fn);
  let count=0,revoked=false;ctx.fetch=async(url,options)=>{calls.push({url,options});if(revoked)return Response.json({error:'Accès refusé'},{status:403});return Response.json({participants:Array.from({length:++count},(_,i)=>({name:'Étudiant '+i,email:'prenom.nom@usms.ac.ma',program:'SIIA',created_at:'2026-11-20'}))})};
  const tick=async()=>{const fn=[...pending][0];assert.ok(fn);pending.delete(fn);await fn()};
  await vm.runInContext("participants('event-owned')",ctx);assert.match(get('modal-root').innerHTML,/Suivi en direct/);assert.equal(count,1);
  await tick();assert.equal(count,2);assert.match(get('participants-count').textContent,/2 inscription/);
  ctx.document.hidden=true;await tick();assert.equal(count,2);ctx.document.hidden=false;
  await vm.runInContext("onAction('refresh-participants',{dataset:{id:'event-owned'}})",ctx);assert.equal(count,3);assert.equal(pending.size,1);
  revoked=true;await tick();assert.match(get('participants-live').innerHTML,/interrompu/);assert.equal(pending.size,0);
  revoked=false;await vm.runInContext("participants('event-owned')",ctx);assert.equal(pending.size,1);vm.runInContext('closeModal()',ctx);assert.equal(pending.size,0);
});

test('live participant updates use a credential-free stream and close on hidden tabs, role revocation and modal closure',async()=>{
  const account={...user,id:'organizer-id',role:'organizer',roles:['organizer']};
  const {ctx,get,handlers}=await context({account,eventRows:[ownedEvent],hash:'#organizer'}),sources=[];
  class Source{
    constructor(url){this.url=url;this.events=new Map();sources.push(this)}
    addEventListener(name,callback){this.events.set(name,callback)}
    close(){this.closed=true}
    emit(name,value){this.events.get(name)?.({data:JSON.stringify(value)})}
  }
  ctx.window.EventSource=Source;ctx.fetch=async()=>Response.json({participants:[]});
  await vm.runInContext("participants('event-owned')",ctx);assert.equal(sources.length,1);assert.equal(sources[0].url,'/api/events/event-owned/participants/stream');
  sources[0].emit('participants',{participants:[{name:'<img src=x onerror=alert(1)>',email:'student@example.test',program:'SIIA',created_at:'2026-11-30'}]});
  assert.match(get('participants-count').textContent,/1 inscription/);assert.match(get('participants-live').innerHTML,/&lt;img/);assert.doesNotMatch(get('participants-live').innerHTML,/<img/);
  const visibility=handlers.find(h=>h.name==='visibilitychange').fn;ctx.document.hidden=true;visibility();assert.ok(sources[0].closed);
  ctx.document.hidden=false;visibility();await new Promise(resolve=>setTimeout(resolve,20));assert.equal(sources.length,2);
  sources[1].emit('access-revoked',{});assert.ok(sources[1].closed);assert.match(get('participants-status').textContent,/arrêté/);
  await vm.runInContext("participants('event-owned')",ctx);vm.runInContext('closeModal()',ctx);assert.ok(sources[2].closed);
});

test('academic management forms preserve scope and timetable screens expose direct PDFs and change markers',async()=>{
  const account={...user,id:'head',role:'teacher',roles:['department_head']},member=await context({account,hash:'#teaching'}),{ctx,get}=member;
  vm.runInContext(`state.academicActor='head';state.academicData={departments:[{id:'dept',name:'Informatique',description:'Présentation',email:'dept@example.test',office_location:'B12'}],heads:[{id:'head-record',department_id:'dept',name:'Chef Test',office_hours:'Lundi',academic_guidance:'Objectifs'}],modules:[{id:'module',title:'Module de test',code:'M1',programs:['SIIA'],weekly_hours:4,description:'Présentation',objectives:'Objectifs',canAssign:true}],teachers:[{id:'teacher',name:'Professeur'}],rooms:[{id:'room',name:'Salle B12'}],programs:[],semesters:[],timetables:[{id:'tt',program:'SIIA'}],sessions:[{id:'session',timetable_id:'tt',module_id:'module',weekday:1,starts_at:'09:00:00',ends_at:'11:00:00',classroom_id:'room',session_type:'lecture',canAssign:true}]};state.page='academic-admin';render()`,ctx);
  assert.match(get('app').innerHTML,/Coordonnées du département/);assert.match(get('app').innerHTML,/data-kind="sessions"/);
  vm.runInContext("academicForm('sessions','session')",ctx);assert.match(get('modal-root').innerHTML,/id="academic-form"/);assert.match(get('modal-root').innerHTML,/name="starts_at"/);assert.match(get('modal-root').innerHTML,/name="teacher_id"/);
  vm.runInContext("state.data.schedule=[{day:0,start:'09:00',end:'11:00',title:'Module',type:'Cours',teacher:'Professeur',room:'Salle B12',color:'purple',changedAt:'2026-11-30T08:00:00Z',changeNote:'Changement de salle'}];state.page='schedule';render()",ctx);
  assert.match(get('app').innerHTML,/\/api\/academic\/timetable\.pdf\?/);assert.match(get('app').innerHTML,/Mis à jour le/);
});
