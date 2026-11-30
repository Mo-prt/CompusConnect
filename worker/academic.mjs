import {ApiError} from './errors.mjs';
import {academicPrograms,academicSelection,scheduleNote,changedScheduleNote} from './academic-scope.mjs';
import {bootstrap} from './storage/catalog.mjs';
import {academicScope} from './campus.mjs';
import {teachingWorkspace} from './teaching.mjs';
import {timetablePDF} from './timetable-pdf.mjs';
const check=(ok,message='Cette opération est réservée au personnel autorisé.',status=403)=>{if(!ok)throw new ApiError(message,status)};
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const filter=ids=>'in.('+[...new Set(ids)].join(',')+')';
const text=(value,max=200)=>typeof value==='string'?value.trim().slice(0,max):'';
const has=(user,...roles)=>user.roles.includes('admin')||roles.some(role=>user.roles.includes(role));
const isHead=(user,department)=>user.roles.includes('admin')||user.roles.includes('department_head')&&user.departmentId===department;
const one=rows=>rows?.[0];
const name=person=>[person?.first_name,person?.last_name].filter(Boolean).join(' ');
function weekRange(value){
  const first=value||new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Casablanca'}).format(new Date());
  check(/^\d{4}-\d{2}-\d{2}$/.test(first)&&Number.isFinite(Date.parse(first))&&new Date(first+'T12:00:00Z').toISOString().slice(0,10)===first,'Semaine invalide.',400);
  const end=new Date(first+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+6);return [first,end.toISOString().slice(0,10)];
}
async function management(db,refs,user){
  check(has(user,'teacher','department_head'));
  const scope=await academicScope(db,user,refs),programs=await academicPrograms(db,refs,user);
  const departments=await db.all('departments'),heads=await db.all('department_heads');
  const departmentIds=new Set(user.roles.includes('admin')?departments.map(d=>d.id):user.departmentId?[user.departmentId]:[]);
  const headIds=[...new Set(heads.filter(h=>departmentIds.has(h.department_id)).map(h=>h.user_id))];
  const roleIds=await db.all('roles'),teacherRoleIds=roleIds.filter(r=>['teacher','department_head','admin'].includes(r.code)).map(r=>r.id);
  const links=teacherRoleIds.length?await db.all('user_roles',{role_id:filter(teacherRoleIds)}):[];
  const staffIds=[...new Set(links.map(link=>link.user_id))];
  const [staff,headPeople,rooms]=await Promise.all([
    staffIds.length?db.all('profiles',{id:filter(staffIds),account_status:'eq.active',...(user.roles.includes('admin')?{}:user.departmentId?{department_id:'eq.'+user.departmentId}:{id:'eq.'+user.id}),select:'id,first_name,last_name,department_id'}):[],
    headIds.length?db.all('profiles',{id:filter(headIds),select:'id,first_name,last_name'}):[],
    db.all('classrooms')
  ]);
  const teachers=staff.filter(p=>links.some(link=>link.user_id===p.id)).map(p=>({id:p.id,name:name(p),departmentId:p.department_id}));
  const modules=scope.modules.filter(module=>scope.canTeach(module)).map(module=>{
    const modulePrograms=scope.links.filter(link=>link.module_id===module.id).map(link=>refs.programs.find(p=>p.uuid===link.program_id)).filter(Boolean);
    return {...module,programs:modulePrograms.map(p=>p.id),canAssign:user.roles.includes('admin')||modulePrograms.length>0&&modulePrograms.every(p=>isHead(user,p.departmentId))};
  }).filter(module=>!user.roles.includes('department_head')||user.roles.includes('admin')||module.canAssign);
  const timetables=refs.timetables.filter(t=>programs.some(p=>p.uuid===t.program_id));
  const sessions=timetables.length?await db.all('timetable_sessions',{timetable_id:filter(timetables.map(t=>t.id)),order:'weekday.asc,starts_at.asc'}):[];
  return {
    departments:departments.filter(d=>departmentIds.has(d.id)&&isHead(user,d.id)),
    heads:heads.filter(h=>departmentIds.has(h.department_id)&&isHead(user,h.department_id)).map(h=>({...h,name:name(headPeople.find(p=>p.id===h.user_id))})),
    modules,programs,semesters:refs.semesters,teachers,rooms,
    timetables:timetables.map(t=>({...t,program:programs.find(p=>p.uuid===t.program_id)?.id})),
    sessions:sessions.filter(s=>{
      const t=timetables.find(t=>t.id===s.timetable_id),p=programs.find(p=>p.uuid===t?.program_id),module=scope.allModules.find(m=>m.id===s.module_id);
      return isHead(user,p?.departmentId)||s.teacher_id===user.id||!s.teacher_id&&module?.responsible_teacher_id===user.id;
    }).map(s=>({...s,moduleTitle:scope.allModules.find(m=>m.id===s.module_id)?.title,canAssign:isHead(user,programs.find(p=>p.uuid===timetables.find(t=>t.id===s.timetable_id)?.program_id)?.departmentId),note:scheduleNote(s.notes).note,changedAt:scheduleNote(s.notes).changedAt}))
  };
}

export async function handleAcademic({request,db,user,refs,path,method,body}){
  if(!path.startsWith('/academic/'))return null;
  check(user,'Connectez-vous pour continuer.',401);check(user.accountStatus==='active');
  const respond=(value,status=200)=>({value,status});
  if(path==='/academic/timetable-file'){
    check(method==='GET','Méthode non autorisée.',405);
    const query=new URL(request.url).searchParams,{program}=await academicSelection(db,refs,user,query.get('program'));check(program,'Aucune filière affectée.',404);
    const semester=refs.semesters.find(s=>s.id===query.get('semester'))||refs.semesters.find(s=>'S'+s.number===(query.get('semester')||program.semester));
    const timetable=refs.timetables.find(t=>t.program_id===program.uuid&&t.semester_id===semester?.id);
    check(timetable?.file_id&&uuid(timetable.file_id),'Aucun fichier PDF publié pour cet emploi du temps.',404);
    const file=await db.one('files',{id:'eq.'+timetable.file_id});
    check(file?.mime_type==='application/pdf'&&/^[a-zA-Z0-9._-]+$/.test(file.bucket_id)&&typeof file.object_path==='string'&&!file.object_path.split('/').includes('..'),'Document PDF publié indisponible.',404);
    const remote=await db.storage(file.bucket_id+'/'+file.object_path);
    return new Response(remote.body,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="emploi-du-temps-publie-FPK.pdf"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
  }
  if(path==='/academic/timetable.pdf'){
    check(method==='GET','Méthode non autorisée.',405);
    const query=new URL(request.url).searchParams,[week,end]=weekRange(query.get('week'));let rows,title,subtitle;
    if(query.get('view')==='teaching'){
      check(has(user,'teacher','department_head'));
      const data=await teachingWorkspace(db,user,refs,await academicScope(db,user,refs)),program=query.get('program'),semester=query.get('semester');
      if(program&&program!=='all')check(data.programs.some(p=>p.id===program),'Filière non autorisée.',403);
      rows=data.schedule.filter(s=>(!program||program==='all'||s.program===program)&&(!semester||semester==='all'||s.semesterId===semester));
      title=user.roles.includes('department_head')?'Emploi du temps du département':'Emploi du temps enseignant';subtitle=user.name;
    }else{
      const selection=await academicSelection(db,refs,user,query.get('program'));
      check(selection.program,'Aucune filière ne vous est encore affectée.',404);
      const data=await bootstrap(db,refs,selection.program.id,query.get('semester'),user);
      check(data.timetable,'Aucun emploi du temps courant pour cette sélection.',404);
      rows=data.schedule.map(row=>({...row,program:selection.program.id}));title='Emploi du temps · '+selection.program.id;subtitle=selection.program.name+' · '+data.semester+' · '+data.academicYear;
    }
    rows=rows.filter(row=>!row.sessionDate||row.sessionDate>=week&&row.sessionDate<=end).sort((a,b)=>a.day-b.day||a.start.localeCompare(b.start));
    const bytes=await timetablePDF({title,subtitle,week,rows});
    return new Response(bytes,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="emploi-du-temps-FPK-'+week+'.pdf"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  check(has(user,'teacher','department_head'));
  if(path==='/academic/manage'&&method==='GET')return respond(await management(db,refs,user));
  const match=path.match(/^\/academic\/(departments|heads|modules|sessions)\/([^/]+)$/);
  if(!match)return respond({error:'Ressource introuvable.'},404);
  check(method==='PATCH','Méthode non autorisée.',405);check(uuid(match[2]),'Identifiant invalide.',400);
  const input=await body(),id=match[2];
  if(match[1]==='departments'){
    const row=await db.one('departments',{id:'eq.'+id});check(row,'Département introuvable.',404);check(isHead(user,row.id));
    const fields={name:text(input.name),description:text(input.description,4000),email:text(input.email,180),office_location:text(input.office_location)};
    check(fields.name.length>=3&&(!fields.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)),'Vérifiez le nom et l’email du département.',400);
    return respond(one(await db.update('departments',id,fields)));
  }
  if(match[1]==='heads'){
    const row=await db.one('department_heads',{id:'eq.'+id});check(row,'Fiche du chef introuvable.',404);check(isHead(user,row.department_id));
    return respond(one(await db.update('department_heads',id,{office_hours:text(input.office_hours,1000),academic_guidance:text(input.academic_guidance,4000)})));
  }
  if(match[1]==='modules'){
    const scope=await academicScope(db,user,refs),row=scope.allModules.find(m=>m.id===id);check(row,'Module introuvable.',404);check(scope.canTeach(row));
    const programs=scope.links.filter(link=>link.module_id===id).map(link=>refs.programs.find(p=>p.uuid===link.program_id)).filter(Boolean);
    const assign=user.roles.includes('admin')||programs.length>0&&programs.every(p=>isHead(user,p.departmentId));
    if(user.roles.includes('department_head')&&!user.roles.includes('admin'))check(assign,'Ce module partagé doit être géré par l’administration.');
    const fields={title:text(input.title),description:text(input.description,4000),objectives:text(input.objectives,4000),weekly_hours:Number(input.weekly_hours)};
    check(fields.title.length>=3&&Number.isFinite(fields.weekly_hours)&&fields.weekly_hours>=0&&fields.weekly_hours<=60,'Vérifiez le titre et le volume horaire.',400);
    if(input.responsible_teacher_id!==undefined){
      const teacherId=input.responsible_teacher_id||null;check(assign||teacherId===row.responsible_teacher_id);
      if(assign&&teacherId&&teacherId!==row.responsible_teacher_id){check(uuid(teacherId),'Enseignant invalide.',400);const person=await db.profile(teacherId);check(person&&person.account_status==='active'&&has(person,'teacher','department_head')&&(user.roles.includes('admin')||person.department_id===user.departmentId),'Enseignant non autorisé pour ce département.',400)}
      if(assign)fields.responsible_teacher_id=teacherId;
    }
    return respond(one(await db.update('modules',id,fields)));
  }
  const row=await db.one('timetable_sessions',{id:'eq.'+id});check(row,'Séance introuvable.',404);
  const timetable=refs.timetables.find(t=>t.id===row.timetable_id),program=refs.programs.find(p=>p.uuid===timetable?.program_id);check(timetable&&program,'Cet emploi du temps n’est plus courant.',409);
  const module=await db.one('modules',{id:'eq.'+row.module_id}),head=isHead(user,program.departmentId);
  check(head||row.teacher_id===user.id||!row.teacher_id&&module?.responsible_teacher_id===user.id);
  const fields={weekday:Number(input.weekday),starts_at:text(input.starts_at,5)+':00',ends_at:text(input.ends_at,5)+':00',classroom_id:input.classroom_id||null,session_date:input.session_date||null,session_type:text(input.session_type,30)||row.session_type};
  check(Number.isInteger(fields.weekday)&&fields.weekday>=1&&fields.weekday<=7&&/^([01]\d|2[0-3]):[0-5]\d:00$/.test(fields.starts_at)&&/^([01]\d|2[0-3]):[0-5]\d:00$/.test(fields.ends_at)&&fields.ends_at>fields.starts_at,'Vérifiez le jour et les horaires de la séance.',400);
  check(['lecture','course','tutorial','td','practical','tp','workshop'].includes(fields.session_type),'Type de séance invalide.',400);
  if(fields.session_date)check(/^\d{4}-\d{2}-\d{2}$/.test(fields.session_date)&&Number.isFinite(Date.parse(fields.session_date))&&new Date(fields.session_date+'T12:00:00Z').toISOString().slice(0,10)===fields.session_date&&(new Date(fields.session_date+'T12:00:00Z').getUTCDay()||7)===fields.weekday,'La date doit correspondre au jour sélectionné.',400);
  if(fields.classroom_id)check(uuid(fields.classroom_id)&&await db.one('classrooms',{id:'eq.'+fields.classroom_id}),'Salle invalide.',400);
  if(input.teacher_id!==undefined){
    const teacherId=input.teacher_id||null;check(head||teacherId===(row.teacher_id||null));
    if(head&&teacherId&&teacherId!==row.teacher_id){check(uuid(teacherId),'Enseignant invalide.',400);const person=await db.profile(teacherId);check(person&&person.account_status==='active'&&has(person,'teacher','department_head')&&(user.roles.includes('admin')||person.department_id===program.departmentId),'Enseignant invalide pour cette séance.',400)}
    if(head)fields.teacher_id=teacherId;
  }
  fields.notes=changedScheduleNote(row,{...fields,note:input.note===undefined?scheduleNote(row.notes).note:text(input.note,4000)});
  return respond(one(await db.update('timetable_sessions',id,fields)));
}
