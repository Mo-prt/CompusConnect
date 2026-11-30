Object.assign(state,{academicData:null,academicActor:null,academicLoading:false,academicError:''});
async function loadAcademic(){
  if(state.academicLoading)return;
  const actor=state.user?.id;if(!actor)return;
  state.academicLoading=true;
  try{const data=await api('/academic/manage');if(state.user?.id===actor){state.academicData=data;state.academicActor=actor;state.academicError=''}}
  catch(error){if(state.user?.id===actor)state.academicError=error.message}
  finally{state.academicLoading=false;if(state.page==='academic-admin'&&state.user?.id===actor)render()}
}
function academicPage(){
  if(!roleAllowed('teacher'))return spaceDenied('pédagogique');
  if(state.academicActor!==state.user.id)state.academicData=null;
  const data=state.academicData;
  if(!data){if(!state.academicLoading&&!state.academicError)loadAcademic();return heading('Gestion pédagogique')+(state.academicError?notice(state.academicError,'error')+action('retry-academic','Réessayer','btn secondary'):'<p role="status">Chargement des informations de votre périmètre…</p>')}
  const edit=(kind,id,label='Modifier')=>action('edit-academic',label,'btn secondary small',`data-kind="${kind}" data-id="${esc(id)}"`);
  return heading('Gestion pédagogique','Modifiez les informations autorisées pour votre compte.')+
    data.departments.map(d=>`<section class="panel academic-panel"><div class="section-heading"><h2>${esc(d.name)}</h2>${edit('departments',d.id,'Coordonnées du département')}</div><p>${esc(d.description)}</p><p>${esc(d.email)} · ${esc(d.office_location)}</p>${data.heads.filter(h=>h.department_id===d.id).map(h=>`<div class="resource-row"><div><h3>Chef de département · ${esc(h.name)}</h3><p>${esc(h.office_hours||'Permanence à renseigner')}</p><p>${esc(h.academic_guidance)}</p></div>${edit('heads',h.id,'Modifier la fiche')}</div>`).join('')}</section>`).join('')+
    `<section class="academic-section"><div class="section-heading"><h2>Modules modifiables</h2></div>${panelList(data.modules,m=>`<div class="resource-row"><span class="file-symbol">${icon('book')}</span><div><h3>${esc(m.title)}</h3><p>${esc(m.code)} · ${esc(m.programs.join(', '))} · ${esc(m.weekly_hours)} h / semaine</p></div>${edit('modules',m.id)}</div>`,'Aucun module ne vous est attribué')}</section>`+
    `<section class="academic-section"><div class="section-heading"><h2>Séances des emplois du temps courants</h2></div>${panelList(data.sessions,s=>{const t=data.timetables.find(t=>t.id===s.timetable_id),m=data.modules.find(m=>m.id===s.module_id),room=data.rooms.find(room=>room.id===s.classroom_id);return `<div class="resource-row"><span class="file-symbol">${icon('calendar')}</span><div><h3>${esc(m?.title||s.moduleTitle||'Séance')} · ${esc(t?.program)}</h3><p>${['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'][s.weekday-1]} · ${esc(s.starts_at.slice(0,5))} – ${esc(s.ends_at.slice(0,5))} · ${esc(room?.name||'Salle à renseigner')}</p>${s.changedAt?`<small>Modifiée le ${shortDate(s.changedAt)}</small>`:''}</div>${edit('sessions',s.id)}</div>`},'Aucune séance modifiable pour ce compte')}</section>`;
}
function academicForm(kind,id){
  const data=state.academicData,row=data?.[kind]?.find(item=>item.id===id);if(!row)return;
  const input=(name,label,value,type='text',extra='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value??'')}" ${extra}></label>`;
  const area=(name,label,value,max=4000)=>`<label class="span2">${label}<textarea name="${name}" maxlength="${max}" rows="4">${esc(value||'')}</textarea></label>`;
  const select=(name,label,options,current)=>`<label>${label}<select name="${name}">${options.map(([value,label])=>`<option value="${esc(value)}" ${String(current??'')===String(value)?'selected':''}>${esc(label)}</option>`).join('')}</select></label>`;
  let fields,title;
  if(kind==='departments'){
    title='Coordonnées du département';fields=input('name','Nom',row.name,'text','required minlength="3" maxlength="200"')+input('email','Email',row.email,'email')+input('office_location','Bureau',row.office_location)+area('description','Présentation',row.description);
  }else if(kind==='heads'){
    title='Fiche du chef de département';fields=`<p class="span2">${esc(row.name)}</p>`+area('office_hours','Permanences et créneaux de réception',row.office_hours,1000)+area('academic_guidance','Orientations pédagogiques',row.academic_guidance);
  }else if(kind==='modules'){
    title='Modifier le module';fields=input('title','Intitulé',row.title,'text','required minlength="3" maxlength="200"')+input('weekly_hours','Heures par semaine',row.weekly_hours,'number','required min="0" max="60" step="0.5"')+area('description','Présentation',row.description)+area('objectives','Objectifs pédagogiques',row.objectives);
    if(row.canAssign)fields+=select('responsible_teacher_id','Enseignant responsable',[['','Non affecté'],...data.teachers.map(t=>[t.id,t.name]),...(row.responsible_teacher_id&&!data.teachers.some(t=>t.id===row.responsible_teacher_id)?[[row.responsible_teacher_id,'Enseignant actuel']]:[])],row.responsible_teacher_id);
  }else if(kind==='sessions'){
    title='Modifier une séance';const canAssign=row.canAssign;
    fields=select('weekday','Jour',['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'].map((day,index)=>[index+1,day]),row.weekday)+input('session_date','Date précise (facultative)',row.session_date,'date')+input('starts_at','Début',row.starts_at.slice(0,5),'time','required')+input('ends_at','Fin',row.ends_at.slice(0,5),'time','required')+select('classroom_id','Salle',[['','Sans salle'],...data.rooms.map(r=>[r.id,r.name+(r.building?' · '+r.building:'')])],row.classroom_id)+select('session_type','Type',[['lecture','Cours'],['tutorial','TD'],['practical','TP'],['workshop','Atelier']],({course:'lecture',td:'tutorial',tp:'practical'})[row.session_type]||row.session_type)+area('note','Note de mise à jour',row.note);
    if(canAssign)fields+=select('teacher_id','Enseignant de la séance',[['','Responsable du module'],...data.teachers.map(t=>[t.id,t.name]),...(row.teacher_id&&!data.teachers.some(t=>t.id===row.teacher_id)?[[row.teacher_id,'Enseignant actuel']]:[])],row.teacher_id);
    fields+='<p class="form-note span2">Sans date précise, la séance se répète chaque semaine. Les changements de salle et d’horaire seront signalés aux étudiants.</p>';
  }else return;
  modal(`<div class="modal-content"><h2 id="modal-title">${title}</h2><form id="academic-form" data-kind="${kind}" data-id="${esc(id)}"><div class="form-grid">${fields}</div><div id="academic-error"></div><div class="detail-footer">${action('close-modal','Annuler','btn secondary')}<button type="submit" class="btn">Enregistrer</button></div></form></div>`,true);
}
function timetableDownload(teaching=false){
  const query=new URLSearchParams({week:monday().toISOString().slice(0,10)});
  if(teaching){query.set('view','teaching');query.set('program',state.staffProgram);query.set('semester',state.staffSemester)}
  else{query.set('program',state.program);query.set('semester',state.semesterId||state.semester)}
  return `<div class="academic-download"><a class="btn" href="/api/academic/timetable.pdf?${esc(query.toString())}">${icon('download')} Télécharger PDF</a>${!teaching&&state.data?.timetable?.hasPublishedPdf?`<a class="btn secondary" href="/api/academic/timetable-file?${esc(query.toString())}">PDF publié</a>`:''}${action('print','Imprimer','btn secondary')}</div>`;
}
function scheduleChangeBadge(session){return session.changedAt?`<span class="schedule-changed" title="${esc(session.changeNote||'Salle ou horaire mis à jour')}">Mis à jour le ${shortDate(session.changedAt)}</span>`:''}
async function saveAcademic(form,input){
  await api('/academic/'+form.dataset.kind+'/'+encodeURIComponent(form.dataset.id),{method:'PATCH',body:JSON.stringify(input)});
  closeModal();state.academicData=null;state.academicError='';await refresh();toast('Les informations pédagogiques ont été mises à jour.');
}
