import {ApiError} from './errors.mjs';
const filter=ids=>'in.('+[...new Set(ids)].join(',')+')';
export async function academicPrograms(db,refs,user){
  if(!user)return [];
  if(user.roles.includes('admin'))return refs.programs;
  if(user.roles.includes('department_head'))return refs.programs.filter(p=>p.departmentId===user.departmentId);
  const allowed=new Set(user.programId?[user.programId]:[]);
  if(user.roles.includes('teacher')){
    const ownModules=await db.all('modules',{responsible_teacher_id:'eq.'+user.id,select:'id'});
    const links=ownModules.length?await db.all('program_modules',{module_id:filter(ownModules.map(m=>m.id))}):[];
    for(const link of links)allowed.add(link.program_id);
    const assigned=await db.all('timetable_sessions',{teacher_id:'eq.'+user.id,select:'timetable_id'});
    for(const session of assigned){const timetable=refs.timetables.find(t=>t.id===session.timetable_id);if(timetable)allowed.add(timetable.program_id)}
  }
  return refs.programs.filter(p=>allowed.has(p.uuid));
}
export async function academicSelection(db,refs,user,code){
  const programs=await academicPrograms(db,refs,user);
  if(!programs.length&&user.roles.length===1&&user.roles[0]==='student')throw new ApiError('Aucune filière active n’est affectée à votre compte. Contactez l’administration pour compléter votre profil.',403);
  const program=programs.find(p=>p.id===(code||user?.program))||(!code?programs[0]:null);
  if(!program&&!programs.length&&!code&&user.roles.some(role=>['teacher','department_head','organizer','admin'].includes(role)))return {program:null,programs};
  if(!program)throw new ApiError('Cette filière n’est pas accessible dans votre espace académique.',403);
  return {program,programs};
}
const marker='CAMPUS_SCHEDULE_CHANGE_V1\n';
export function scheduleNote(value){
  if(typeof value==='string'&&value.startsWith(marker)){
    try{const data=JSON.parse(value.slice(marker.length));if(typeof data.note==='string'&&data.previous&&Number.isFinite(Date.parse(data.changedAt)))return data}catch{}
  }
  return {note:String(value||''),changedAt:null,previous:null};
}
export function changedScheduleNote(previous,input,changedAt=new Date().toISOString()){
  const note=scheduleNote(previous.notes),keys=['weekday','starts_at','ends_at','classroom_id','teacher_id','module_id','session_date'];
  const changed=keys.some(key=>Object.hasOwn(input,key)&&String(previous[key]??'')!==String(input[key]??''));
  const text=input.note===undefined?note.note:input.note;
  return changed?marker+JSON.stringify({note:text,changedAt,previous:Object.fromEntries(keys.map(key=>[key,previous[key]??null]))}):note.changedAt?marker+JSON.stringify({...note,note:text}):text;
}
