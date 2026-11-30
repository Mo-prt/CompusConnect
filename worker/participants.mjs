import {ApiError} from './errors.mjs';
import {readSession} from './auth.mjs';
const filter=ids=>'in.('+[...new Set(ids)].join(',')+')';
export async function participantSnapshot(db,actor,eventId,refs,request){
  if(request){const session=await readSession(request,db);if(session.authUser?.id!==actor)throw new ApiError('Session expirée.',401)}
  const user=await db.profile(actor),event=await db.getEvent(eventId);
  if(!user||user.account_status!=='active'||!user.roles.some(role=>['organizer','admin'].includes(role))||!event||event.organizer_id!==actor&&!user.roles.includes('admin'))throw new ApiError('Accès à la liste interrompu.',403);
  const registrations=[];
  for(let offset=0;offset<50000;offset+=1000){
    const page=await db.all('event_registrations',{event_id:'eq.'+eventId,status:'in.(registered,attended)',order:'registered_at.asc',limit:'1000',offset:String(offset)});registrations.push(...page);if(page.length<1000)break;
  }
  const people=[];
  for(let offset=0;offset<registrations.length;offset+=500)people.push(...await db.all('profiles',{id:filter(registrations.slice(offset,offset+500).map(r=>r.student_id)),select:'id,first_name,last_name,email,program_id',limit:'500'}));
  const peopleById=new Map(people.map(p=>[p.id,p])),programs=new Map(refs.programs.map(p=>[p.uuid,p.id]));
  return {participants:registrations.map(r=>{const person=peopleById.get(r.student_id);return{name:[person?.first_name,person?.last_name].filter(Boolean).join(' ')||'Non renseigné',email:person?.email||'',program:programs.get(person?.program_id)||'',created_at:r.registered_at}})};
}
// Short streams keep each Worker request within its subrequest budget. EventSource
// reconnects automatically; identity and ownership are checked on every snapshot.
export function participantsStream(initial,load,signal,{interval=1000,maxSnapshots=initial.participants.length>=500?1:4}={}){
  const encoder=new TextEncoder();let stopped=false,timer,wake;
  const stop=()=>{stopped=true;clearTimeout(timer);wake?.()};
  const stream=new ReadableStream({
    async start(controller){
      const send=(event,value)=>controller.enqueue(encoder.encode('event: '+event+'\ndata: '+JSON.stringify(value)+'\n\n'));
      const abort=()=>{stop();try{controller.close()}catch{}};signal?.addEventListener('abort',abort,{once:true});
      try{
        if(signal?.aborted)return;
        controller.enqueue(encoder.encode('retry: '+(initial.participants.length>=500?1000:250)+'\n\n'));send('participants',initial);
        let previous=JSON.stringify(initial);
        for(let n=1;n<maxSnapshots&&!stopped;n++){
          await new Promise(resolve=>{wake=resolve;timer=setTimeout(resolve,interval)});if(stopped)break;
          const value=await load();if(stopped)break;
          const serialized=JSON.stringify(value);if(serialized!==previous){send('participants',value);previous=serialized}else controller.enqueue(encoder.encode(': active\n\n'));
        }
      }catch(error){if(!stopped)send([401,403,404].includes(error.status)?'access-revoked':'unavailable',{message:[401,403,404].includes(error.status)?'Votre accès à cette liste a été interrompu.':'Le suivi est momentanément indisponible.'})}
      finally{signal?.removeEventListener('abort',abort);if(!stopped)controller.close();stop()}
    },cancel(){stop()}
  });
  return new Response(stream,{headers:{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'private, no-store','X-Accel-Buffering':'no','X-Content-Type-Options':'nosniff'}});
}
