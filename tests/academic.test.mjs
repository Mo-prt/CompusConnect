import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {PDFDocument} from 'pdf-lib';
import {handleApi} from '../worker/api.mjs';
import {postgrestFixture} from './helpers/postgrest.mjs';
import {scheduleNote} from '../worker/academic-scope.mjs';
const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_test_only'};
const id=n=>'40000000-0000-4000-8000-'+String(n).padStart(12,'0');
const people={student:id(1),teacher:id(2),secondTeacher:id(3),head:id(4),otherHead:id(5),organizer:id(6),admin:id(7)};
const refs={department:id(10),otherDepartment:id(11),a:id(20),b:id(21),c:id(22),semester:id(30),ma:id(40),mb:id(41),mc:id(42),shared:id(43),ta:id(50),tb:id(51),tc:id(52),sa:id(60),sb:id(61),sc:id(62),room:id(70),newRoom:id(71),head:id(80)};
const accounts=[],sessions={};let pg,originalFetch;
async function call(path,method='GET',body,actor='student'){
  const response=await handleApi(new Request('https://campus.test/api'+path,{method,headers:{'Content-Type':'application/json',...(sessions[actor]?{Cookie:sessions[actor]}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})}),env);
  return{response,status:response.status,data:response.headers.get('Content-Type')?.includes('application/json')?await response.json():new Uint8Array(await response.arrayBuffer())};
}
before(async()=>{
  pg=new PGlite();await pg.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  await pg.exec(await fs.readFile(new URL('./helpers/existing-schema.sql',import.meta.url),'utf8'));
  await pg.exec('CREATE TABLE files(id uuid PRIMARY KEY,bucket_id text,object_path text,mime_type text);');
  await pg.query("INSERT INTO departments(id,name,code) VALUES($1,'Informatique','INFO'),($2,'Sciences','SCI')",[refs.department,refs.otherDepartment]);
  for(const [key,role]of [['student',1],['teacher',2],['secondTeacher',2],['head',3],['otherHead',3],['organizer',4],['admin',5]]){
    const uid=people[key],other=key==='otherHead';accounts.push({id:uid,email:key.toLowerCase()+'@example.test',password:'password-test',confirmed:true});
    await pg.query('INSERT INTO auth.users(id,email) VALUES($1,$2)',[uid,key.toLowerCase()+'@example.test']);
  }
  await pg.query("INSERT INTO programs(id,department_id,name,code) VALUES($1,$4,'Programme A','A'),($2,$4,'Programme B','B'),($3,$5,'Programme C','C')",[refs.a,refs.b,refs.c,refs.department,refs.otherDepartment]);
  for(const [key,role]of [['student',1],['teacher',2],['secondTeacher',2],['head',3],['otherHead',3],['organizer',4],['admin',5]]){
    const other=key==='otherHead';await pg.query("INSERT INTO profiles(id,program_id,department_id,first_name,last_name,email) VALUES($1,$2,$3,$4,'Test',$5)",[people[key],other?refs.c:refs.a,other?refs.otherDepartment:refs.department,key,key.toLowerCase()+'@example.test']);
    await pg.query('INSERT INTO user_roles(user_id,role_id) VALUES($1,$2)',[people[key],role]);
  }
  await pg.query("INSERT INTO semesters(id,name,number,academic_year) VALUES($1,'Semestre 1',1,'2026-2027')",[refs.semester]);
  await pg.query("INSERT INTO department_heads(id,department_id,user_id,office_hours) VALUES($1,$2,$3,'Mardi')",[refs.head,refs.department,people.head]);
  for(const [module,title,teacher]of [[refs.ma,'Module A',people.teacher],[refs.mb,'Module B',people.secondTeacher],[refs.mc,'Module C',people.otherHead],[refs.shared,'Module partagé',people.teacher]])await pg.query('INSERT INTO modules(id,code,title,semester_id,responsible_teacher_id,weekly_hours) VALUES($1,$2,$3,$4,$5,4)',[module,title,title,refs.semester,teacher]);
  for(const [program,module]of [[refs.a,refs.ma],[refs.b,refs.mb],[refs.c,refs.mc],[refs.a,refs.shared],[refs.c,refs.shared]])await pg.query("INSERT INTO program_modules(program_id,module_id,academic_year) VALUES($1,$2,'2026-2027')",[program,module]);
  for(const [timetable,program]of [[refs.ta,refs.a],[refs.tb,refs.b],[refs.tc,refs.c]])await pg.query("INSERT INTO timetables(id,program_id,semester_id,academic_year,title,is_current) VALUES($1,$2,$3,'2026-2027','EDT courant',true)",[timetable,program,refs.semester]);
  await pg.query("INSERT INTO classrooms(id,name,building) VALUES($1,'Salle initiale','A'),($2,'Nouvelle salle','B')",[refs.room,refs.newRoom]);
  for(const [session,timetable,module,teacher]of [[refs.sa,refs.ta,refs.ma,people.teacher],[refs.sb,refs.tb,refs.mb,people.teacher],[refs.sc,refs.tc,refs.mc,people.otherHead]])await pg.query("INSERT INTO timetable_sessions(id,timetable_id,module_id,teacher_id,classroom_id,weekday,starts_at,ends_at,notes) VALUES($1,$2,$3,$4,$5,1,'09:00','11:00','Note historique.')",[session,timetable,module,teacher,refs.room]);
  originalFetch=globalThis.fetch;globalThis.fetch=postgrestFixture(pg,accounts,['files']);
  for(const key of Object.keys(people)){
    const result=await call('/auth/login','POST',{email:key.toLowerCase()+'@example.test',password:'password-test'},'anonymous');assert.equal(result.status,200);
    sessions[key]=result.response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
  }
});
after(async()=>{globalThis.fetch=originalFetch;await pg.close()});

test('student academic data and PDFs stay scoped to the stored program',async()=>{
  const own=await call('/bootstrap?program=A');assert.equal(own.status,200);assert.deepEqual(own.data.programs.map(p=>p.id),['A']);
  for(const code of ['B','C']){
    assert.equal((await call('/bootstrap?program='+code)).status,403);
    assert.equal((await call('/academic/timetable.pdf?program='+code+'&week=2026-12-07')).status,403);
  }
  assert.equal((await call('/auth/me')).data.user.program,'A');
  assert.equal((await call('/academic/manage')).status,403);assert.equal((await call('/academic/manage','GET',undefined,'organizer')).status,403);
});

test('students can change their own program and department while roles and other profiles remain unchanged',async()=>{
  const old=(await pg.query('SELECT * FROM profiles WHERE id=$1',[people.student])).rows[0];
  try{
    const options=await call('/profile');assert.equal(options.status,200);assert.equal(options.data.canChangeProgram,true);assert.deepEqual(options.data.programs.map(p=>p.id).sort(),['A','B','C']);assert.equal(options.data.modules,undefined);
    const saved=await call('/profile','PUT',{name:'Étudiant Mis à jour',program:'C',id:people.organizer,roles:['admin'],role:'admin',email:'other@example.test'});
    assert.equal(saved.status,200);assert.equal(saved.data.user.program,'C');assert.deepEqual(saved.data.user.roles,['student']);
    const profile=(await pg.query('SELECT * FROM profiles WHERE id=$1',[people.student])).rows[0];
    assert.equal(profile.program_id,refs.c);assert.equal(profile.department_id,refs.otherDepartment);assert.equal(profile.email,old.email);
    assert.equal((await pg.query('SELECT program_id FROM profiles WHERE id=$1',[people.organizer])).rows[0].program_id,refs.a);
    const academic=await call('/bootstrap');assert.equal(academic.status,200);assert.equal(academic.data.program,'C');assert.ok(academic.data.modules.some(m=>m[1]==='Module C'));assert.ok(!academic.data.modules.some(m=>m[1]==='Module A'));
    assert.equal((await call('/bootstrap?program=A')).status,403);assert.equal((await call('/academic/timetable.pdf?program=C&week=2026-12-07')).status,200);
    assert.equal((await call('/academic/manage')).status,403);
    const relogin=await call('/auth/login','POST',{email:'student@example.test',password:'password-test'},'anonymous');assert.equal(relogin.data.user.program,'C');
  }finally{await pg.query('UPDATE profiles SET program_id=$1,department_id=$2,first_name=$3,last_name=$4 WHERE id=$5',[old.program_id,old.department_id,old.first_name,old.last_name,people.student])}
});

test('an unassigned student can retrieve profile choices and save a first academic assignment',async()=>{
  await pg.query('UPDATE profiles SET program_id=NULL,department_id=NULL WHERE id=$1',[people.student]);
  try{
    const options=await call('/profile');assert.equal(options.status,200);assert.equal(options.data.user.program,'');assert.equal(options.data.programs.length,3);
    const result=await call('/profile','PUT',{name:'student Test',program:'B'});assert.equal(result.status,200);assert.equal(result.data.user.program,'B');assert.equal((await call('/bootstrap')).data.program,'B');
  }finally{await pg.query('UPDATE profiles SET program_id=$1,department_id=$2 WHERE id=$3',[refs.a,refs.department,people.student])}
});

test('profile changes reject unknown, empty and inactive programs without changing the stored assignment',async()=>{
  for(const program of ['',null,'UNKNOWN'])assert.equal((await call('/profile','PUT',{name:'student Test',program})).status,400);
  await pg.query('UPDATE programs SET is_active=false WHERE id=$1',[refs.b]);
  try{assert.equal((await call('/profile','PUT',{name:'student Test',program:'B'})).status,400)}
  finally{await pg.query('UPDATE programs SET is_active=true WHERE id=$1',[refs.b])}
  assert.equal((await pg.query('SELECT program_id FROM profiles WHERE id=$1',[people.student])).rows[0].program_id,refs.a);
  assert.equal((await call('/profile','GET',undefined,'anonymous')).status,401);
});

test('staff and student department heads cannot move their privileged department through their profile',async()=>{
  for(const actor of ['teacher','organizer','head']){
    assert.equal((await call('/profile','GET',undefined,actor)).data.canChangeProgram,false);
    assert.equal((await call('/profile','PUT',{name:actor+' Test',program:'C'},actor)).status,403);
  }
  await pg.query('INSERT INTO user_roles(user_id,role_id) VALUES($1,1)',[people.head]);
  try{
    assert.equal((await call('/profile','GET',undefined,'head')).data.canChangeProgram,false);
    assert.equal((await call('/profile','PUT',{name:'head Test',program:'C'},'head')).status,403);
    assert.equal((await pg.query('SELECT department_id FROM profiles WHERE id=$1',[people.head])).rows[0].department_id,refs.department);
  }finally{await pg.query('DELETE FROM user_roles WHERE user_id=$1 AND role_id=1',[people.head])}
});

test('staff academic scope follows assignments and department boundaries',async()=>{
  assert.equal((await call('/bootstrap?program=B','GET',undefined,'teacher')).status,200);
  assert.equal((await call('/bootstrap?program=C','GET',undefined,'head')).status,403);
  // A responsible teacher may read the other program of an explicitly shared module.
  assert.equal((await call('/bootstrap?program=C','GET',undefined,'teacher')).status,200);
  const head=await call('/academic/manage','GET',undefined,'head');assert.equal(head.status,200);assert.deepEqual(head.data.departments.map(d=>d.id),[refs.department]);
  assert.ok(!head.data.modules.some(m=>m.id===refs.shared));assert.ok(!head.data.sessions.some(s=>s.id===refs.sc));
  const teacher=await call('/academic/manage','GET',undefined,'teacher');assert.deepEqual(teacher.data.departments,[]);assert.ok(teacher.data.sessions.some(s=>s.id===refs.sb));assert.ok(!teacher.data.sessions.some(s=>s.id===refs.sc));
});

test('login completes an empty student assignment from signup metadata, ignoring a different program in the request',async()=>{
  const account=accounts.find(a=>a.id===people.student),metadata=account.metadata;
  account.metadata={program_id:refs.b};
  await pg.query('UPDATE profiles SET program_id=NULL,department_id=NULL WHERE id=$1',[people.student]);
  try{
    const login=await call('/auth/login','POST',{email:'student@example.test',password:'password-test',program:'C'},'anonymous');
    assert.equal(login.status,200);assert.equal(login.data.user.program,'B');assert.deepEqual(login.data.user.roles,['student']);
    const stored=(await pg.query('SELECT program_id,department_id FROM profiles WHERE id=$1',[people.student])).rows[0];
    assert.equal(stored.program_id,refs.b);assert.equal(stored.department_id,refs.department);
    const data=await call('/bootstrap');assert.equal(data.status,200);assert.equal(data.data.program,'B');assert.deepEqual(data.data.programs.map(p=>p.id),['B']);assert.ok(data.data.schedule.some(s=>s.title==='Module B'));
    assert.equal((await call('/bootstrap?program=A')).status,403);
  }finally{account.metadata=metadata;await pg.query('UPDATE profiles SET program_id=$1,department_id=$2 WHERE id=$3',[refs.a,refs.department,people.student])}
});

test('signup metadata and login inputs cannot replace an existing student assignment',async()=>{
  const account=accounts.find(a=>a.id===people.student),metadata=account.metadata;account.metadata={program_id:refs.b};
  try{
    const login=await call('/auth/login','POST',{email:'student@example.test',password:'password-test',program:'C'},'anonymous');
    assert.equal(login.status,200);assert.equal(login.data.user.program,'A');
    assert.equal((await pg.query('SELECT program_id FROM profiles WHERE id=$1',[people.student])).rows[0].program_id,refs.a);
  }finally{account.metadata=metadata}
});

test('an unassigned student receives an actionable error and cannot choose another program',async()=>{
  await pg.query('UPDATE profiles SET program_id=NULL,department_id=NULL WHERE id=$1',[people.student]);
  try{
    for(const path of ['/bootstrap','/bootstrap?program=A','/academic/timetable.pdf?program=A']){
      const result=await call(path);assert.equal(result.status,403);assert.match(result.data.error,/Aucune filière active.*Mon profil/);
    }
  }finally{await pg.query('UPDATE profiles SET program_id=$1,department_id=$2 WHERE id=$3',[refs.a,refs.department,people.student])}
});

test('staff without an academic assignment can use their space without receiving another program’s data',async()=>{
  const account=accounts.find(a=>a.id===people.organizer),metadata=account.metadata;account.metadata={program_id:refs.a};
  await pg.query('UPDATE profiles SET program_id=NULL,department_id=NULL WHERE id=$1',[people.organizer]);
  try{
    const login=await call('/auth/login','POST',{email:'organizer@example.test',password:'password-test'},'anonymous');assert.equal(login.status,200);assert.equal(login.data.user.program,'');
    const result=await call('/bootstrap','GET',undefined,'organizer');assert.equal(result.status,200);assert.equal(result.data.user.program,'');assert.deepEqual(result.data.programs,[]);assert.deepEqual(result.data.modules,[]);assert.deepEqual(result.data.schedule,[]);
    assert.equal((await call('/bootstrap?program=A','GET',undefined,'organizer')).status,403);
  }finally{account.metadata=metadata;await pg.query('UPDATE profiles SET program_id=$1,department_id=$2 WHERE id=$3',[refs.a,refs.department,people.organizer])}
});

test('a teacher configured in Supabase is recognized through their role and module assignments without per-account code',async()=>{
  await pg.query('UPDATE profiles SET program_id=NULL,department_id=NULL WHERE id=$1',[people.teacher]);
  try{
    const login=await call('/auth/login','POST',{email:'teacher@example.test',password:'password-test'},'anonymous');assert.equal(login.status,200);assert.ok(login.data.user.roles.includes('teacher'));
    const data=await call('/academic/manage','GET',undefined,'teacher');assert.equal(data.status,200);assert.ok(data.data.modules.some(m=>m.id===refs.ma));assert.ok(data.data.sessions.some(s=>s.id===refs.sa));assert.deepEqual(data.data.departments,[]);
    assert.equal((await call('/bootstrap?program=A','GET',undefined,'teacher')).status,200);
  }finally{await pg.query('UPDATE profiles SET program_id=$1,department_id=$2 WHERE id=$3',[refs.a,refs.department,people.teacher])}
});

test('department and head edits require the matching department, without changing roles or profile identities',async()=>{
  const body={name:'Département Informatique',email:'departement@example.test',office_location:'B12',description:'Présentation mise à jour.'};
  assert.equal((await call('/academic/departments/'+refs.department,'PATCH',body,'teacher')).status,403);
  assert.equal((await call('/academic/departments/'+refs.otherDepartment,'PATCH',body,'head')).status,403);
  assert.equal((await call('/academic/departments/'+refs.department,'PATCH',body,'head')).status,200);
  const result=await call('/academic/heads/'+refs.head,'PATCH',{office_hours:'Lundi 10h–12h',academic_guidance:'Orientations pédagogiques',user_id:people.student},'head');assert.equal(result.status,200);assert.equal(result.data.user_id,people.head);
  assert.equal((await call('/academic/heads/'+refs.head,'PATCH',{office_hours:'Refus'},'otherHead')).status,403);
});

test('module editing preserves assignments for teachers and restricts shared modules and staff reassignments',async()=>{
  const body={title:'Module A actualisé',description:'Description',objectives:'Nouveaux objectifs',weekly_hours:5};
  assert.equal((await call('/academic/modules/'+refs.ma,'PATCH',body,'teacher')).status,200);
  assert.equal((await call('/academic/modules/'+refs.mb,'PATCH',body,'teacher')).status,403);
  assert.equal((await call('/academic/modules/'+refs.ma,'PATCH',{...body,responsible_teacher_id:people.secondTeacher},'teacher')).status,403);
  assert.equal((await call('/academic/modules/'+refs.shared,'PATCH',body,'head')).status,403);
  assert.equal((await call('/academic/modules/'+refs.ma,'PATCH',{...body,responsible_teacher_id:people.otherHead},'head')).status,400);
  assert.equal((await call('/academic/modules/'+refs.ma,'PATCH',{...body,weekly_hours:-1},'teacher')).status,400);
});

const sessionBody={weekday:1,starts_at:'10:00',ends_at:'12:00',classroom_id:refs.newRoom,session_type:'lecture',session_date:'',note:'Changement de salle et d’horaire.'};
test('session edits record a server timestamp and previous values and reach the student timetable',async()=>{
  assert.equal((await call('/academic/sessions/'+refs.sc,'PATCH',sessionBody,'head')).status,403);
  const changed=await call('/academic/sessions/'+refs.sa,'PATCH',{...sessionBody,changedAt:'1990-01-01'},'teacher');assert.equal(changed.status,200,JSON.stringify(changed.data));
  const note=scheduleNote(changed.data.notes);assert.equal(note.note,sessionBody.note);assert.equal(note.previous.classroom_id,refs.room);assert.ok(new Date(note.changedAt)>new Date('2026-01-01'));
  const student=await call('/bootstrap?program=A');const row=student.data.schedule.find(s=>s.sessionId===refs.sa);assert.equal(row.room,'Nouvelle salle · B');assert.equal(row.start,'10:00');assert.equal(row.changedAt,note.changedAt);
  assert.equal((await call('/academic/sessions/'+refs.sa,'PATCH',{...sessionBody,teacher_id:people.secondTeacher},'teacher')).status,403);
  assert.equal((await call('/academic/sessions/'+refs.sa,'PATCH',{...sessionBody,ends_at:'09:00'},'head')).status,400);
  assert.equal((await call('/academic/sessions/'+refs.sa,'PATCH',{...sessionBody,session_date:'2026-12-08'},'head')).status,400);
});

test('PDF downloads are real documents, private, scoped, and validate the requested week',async()=>{
  const result=await call('/academic/timetable.pdf?program=A&semester='+refs.semester+'&week=2026-12-07');assert.equal(result.status,200);
  assert.match(result.response.headers.get('Content-Disposition'),/attachment; filename=.*\.pdf/);assert.match(result.response.headers.get('Cache-Control'),/no-store/);
  assert.equal(new TextDecoder().decode(result.data.slice(0,5)),'%PDF-');const pdf=await PDFDocument.load(result.data);assert.ok(pdf.getPages().length>=1);assert.match(pdf.getTitle(),/Emploi du temps/);
  assert.equal((await call('/academic/timetable.pdf?week=2026-02-31')).status,400);
  assert.equal((await call('/academic/timetable.pdf?program=A','GET',undefined,'anonymous')).status,401);
  const staff=await call('/academic/timetable.pdf?view=teaching&program=B&week=2026-12-07','GET',undefined,'teacher');assert.equal(staff.status,200);assert.ok((await PDFDocument.load(staff.data)).getPages().length);
});

test('the published timetable file is downloadable only through its authorized current program',async()=>{
  const fileId=id(90),bytes=new TextEncoder().encode('%PDF-1.7\nDocument publié pour le test');
  await pg.query("INSERT INTO files(id,bucket_id,object_path,mime_type) VALUES($1,'campus-private','timetables/current.pdf','application/pdf')",[fileId]);
  await pg.query('UPDATE timetables SET file_id=$1 WHERE id=$2',[fileId,refs.ta]);
  const upload=await fetch('https://example.supabase.co/storage/v1/object/campus-private/timetables/current.pdf',{method:'POST',headers:{'Content-Type':'application/pdf',apikey:env.SUPABASE_SECRET_KEY},body:bytes});assert.equal(upload.status,200);
  const result=await call('/academic/timetable-file?program=A&semester='+refs.semester);assert.equal(result.status,200);assert.deepEqual(result.data,bytes);
  assert.equal((await call('/academic/timetable-file?program=A','GET',undefined,'otherHead')).status,403);
  assert.equal((await call('/academic/timetable-file?program=B')).status,403);
  assert.equal((await call('/academic/timetable-file?program=A','GET',undefined,'anonymous')).status,401);
  await pg.query("UPDATE files SET mime_type='text/html' WHERE id=$1",[fileId]);assert.equal((await call('/academic/timetable-file?program=A&semester='+refs.semester)).status,404);
});
