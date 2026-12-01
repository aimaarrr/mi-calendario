const $ = (selector) => document.querySelector(selector);
const monthTitle = $('#monthTitle');
const calendarGrid = $('#calendarGrid');
const selectedDateTitle = $('#selectedDateTitle');
const eventList = $('#eventList');
const eventDialog = $('#eventDialog');
const eventForm = $('#eventForm');
const categoryNames = { exam: 'Examen', task: 'Trabajo / Entrega', plan: 'Plan', other: 'Otros' };
const categorySymbols = { exam: '✎', task: '▤', plan: '✓', other: '✦' };
const monthNames = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const today = new Date();
let visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let selectedDate = dateKey(today);
let currentView = 'month';
let editingId = null;
let events = loadJSON('mi-calendario-events', {});
let tombstones = loadJSON('mi-calendario-tombstones', []);
let syncSession = loadJSON('mi-calendario-session', null);

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function parseDate(key) { const [y,m,d] = key.split('-').map(Number); return new Date(y,m-1,d); }
function loadJSON(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; } }
function saveEvents() { localStorage.setItem('mi-calendario-events', JSON.stringify(events)); }
function saveTombstones() { localStorage.setItem('mi-calendario-tombstones', JSON.stringify(tombstones)); }
function eventsFor(key) { return events[key] || []; }
function allEvents() { return Object.entries(events).flatMap(([date, list]) => list.map(item => ({...item, date}))); }
function makeId() { return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function stamp() { return new Date().toISOString(); }
function formatDate(key, options={weekday:'long',day:'numeric',month:'long'}) { return new Intl.DateTimeFormat('es-ES', options).format(parseDate(key)); }
function titleCase(s) { return s ? s[0].toLocaleUpperCase('es-ES') + s.slice(1) : s; }

function renderCalendar() {
  monthTitle.innerHTML = `${monthNames[visibleMonth.getMonth()]} <span>${visibleMonth.getFullYear()}</span>`;
  calendarGrid.innerHTML = '';
  const first = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - ((first.getDay()+6)%7));
  for (let i=0; i<42; i++) {
    const date = new Date(start); date.setDate(start.getDate()+i);
    const key = dateKey(date), dayEvents = eventsFor(key);
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'day';
    if (date.getMonth() !== visibleMonth.getMonth()) button.classList.add('outside');
    if (key === dateKey(today)) button.classList.add('today');
    if (key === selectedDate) button.classList.add('selected');
    button.setAttribute('aria-label', `${date.getDate()} de ${monthNames[date.getMonth()]}, ${dayEvents.length} eventos`);
    const number = document.createElement('span'); number.className='day-number'; number.textContent=date.getDate(); button.append(number);
    if (dayEvents.length) {
      const chips=document.createElement('span'); chips.className='day-events';
      dayEvents.slice(0,3).forEach(item => {
        const chip=document.createElement('span'); chip.className=`day-event-chip ${item.category||'other'}${item.completed?' completed':''}`;
        chip.title=item.title; chip.textContent=item.title; chips.append(chip);
      });
      if(dayEvents.length>3){const more=document.createElement('span');more.className='more-events';more.textContent=`+${dayEvents.length-3} más`;chips.append(more);}
      button.append(chips);
    }
    button.addEventListener('click',()=>{selectedDate=key;if(date.getMonth()!==visibleMonth.getMonth())visibleMonth=new Date(date.getFullYear(),date.getMonth(),1);render();});
    calendarGrid.append(button);
  }
}
function renderAgenda() {
  selectedDateTitle.textContent=titleCase(formatDate(selectedDate));
  eventList.innerHTML='';
  const list=eventsFor(selectedDate);
  if(!list.length){const empty=document.createElement('div');empty.className='empty-state';empty.textContent='No tienes nada apuntado. Un día despejado ✨';eventList.append(empty);return;}
  list.forEach(item=>{
    const card=document.createElement('article');card.className=`event-card ${item.category||'other'}${item.completed?' is-completed':''}`;
    const symbol=document.createElement('span');symbol.className='event-symbol';symbol.textContent=categorySymbols[item.category]||'✦';
    const content=document.createElement('div');content.className='event-content';
    const title=document.createElement('p');title.className='event-title';title.textContent=item.title;
    const cat=document.createElement('div');cat.className='event-category';cat.textContent=categoryNames[item.category]||'Otros';
    content.append(title,cat);
    if(item.note){const note=document.createElement('p');note.className='event-note';note.textContent=item.note;content.append(note);}
    const actions=document.createElement('div');actions.className='event-actions';
    if(item.category==='task'){
      const done=document.createElement('button');done.type='button';done.className=`task-toggle${item.completed?' checked':''}`;done.textContent=item.completed?'✓':'○';done.title=item.completed?'Marcar como pendiente':'Marcar como completada';
      done.addEventListener('click',()=>updateEvent(selectedDate,item.id,{completed:!item.completed}));actions.append(done);
    }
    const edit=document.createElement('button');edit.type='button';edit.className='icon-action';edit.textContent='✎';edit.title='Editar evento';edit.addEventListener('click',()=>openEdit(selectedDate,item.id));
    const remove=document.createElement('button');remove.type='button';remove.className='icon-action delete-event';remove.textContent='×';remove.title='Eliminar evento';remove.setAttribute('aria-label',`Eliminar ${item.title}`);remove.addEventListener('click',()=>deleteEvent(selectedDate,item.id));
    actions.append(edit,remove);card.append(symbol,content,actions);eventList.append(card);
  });
}
function renderAgendaView() {
  const host=$('#agendaItems');host.innerHTML='';
  const list=allEvents().sort((a,b)=>a.date.localeCompare(b.date));
  if(!list.length){host.innerHTML='<div class="empty-state">Todavía no hay eventos. Cuando empieces a apuntarlos, aparecerán aquí.</div>';return;}
  list.forEach(item=>{
    const row=document.createElement('article');row.className=`agenda-row ${item.category||'other'}`;
    const date=document.createElement('div');date.className='agenda-date';date.innerHTML=`<strong>${parseDate(item.date).getDate()}</strong><span>${monthNames[parseDate(item.date).getMonth()].slice(0,3)}</span>`;
    const info=document.createElement('div');info.className='agenda-info';const title=document.createElement('strong');title.textContent=item.title;const sub=document.createElement('span');sub.textContent=`${titleCase(formatDate(item.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))} · ${categoryNames[item.category]||'Otros'}`;info.append(title,sub);
    const actions=document.createElement('div');actions.className='agenda-row-actions';
    if(item.category==='task'){const done=document.createElement('button');done.className=`task-toggle${item.completed?' checked':''}`;done.textContent=item.completed?'✓':'○';done.title='Cambiar estado';done.addEventListener('click',()=>updateEvent(item.date,item.id,{completed:!item.completed}));actions.append(done);}
    const edit=document.createElement('button');edit.className='icon-action';edit.textContent='✎';edit.title='Editar';edit.addEventListener('click',()=>openEdit(item.date,item.id));
    const del=document.createElement('button');del.className='icon-action';del.textContent='×';del.title='Eliminar';del.addEventListener('click',()=>deleteEvent(item.date,item.id));actions.append(edit,del);
    if(item.completed)row.classList.add('is-completed');row.append(date,info,actions);host.append(row);
  });
}
function renderYear() {
  $('#yearHeading').textContent=String(visibleMonth.getFullYear());
  const host=$('#yearGrid');host.innerHTML='';
  for(let m=0;m<12;m++){
    const card=document.createElement('button');card.type='button';card.className='mini-month';
    const heading=document.createElement('strong');heading.textContent=titleCase(monthNames[m]);card.append(heading);
    const weekdays=document.createElement('div');weekdays.className='mini-weekdays';['L','M','X','J','V','S','D'].forEach(x=>{const s=document.createElement('span');s.textContent=x;weekdays.append(s);});card.append(weekdays);
    const days=document.createElement('div');days.className='mini-days';
    const first=new Date(visibleMonth.getFullYear(),m,1), offset=(first.getDay()+6)%7, count=new Date(visibleMonth.getFullYear(),m+1,0).getDate();
    for(let i=0;i<offset;i++){const blank=document.createElement('span');days.append(blank);}
    for(let d=1;d<=count;d++){const cell=document.createElement('span');cell.textContent=d;const key=dateKey(new Date(visibleMonth.getFullYear(),m,d));if(eventsFor(key).length)cell.classList.add('has-events');if(key===dateKey(today))cell.classList.add('is-today');days.append(cell);}
    card.append(days);card.addEventListener('click',()=>{visibleMonth=new Date(visibleMonth.getFullYear(),m,1);selectedDate=dateKey(new Date(visibleMonth.getFullYear(),m,1));setView('month');});host.append(card);
  }
}
function render() { renderCalendar();renderAgenda();renderAgendaView();renderYear(); }
function setView(view) {
  currentView=view;
  $('#monthView').hidden=view!=='month';$('#agendaView').hidden=view!=='agenda';$('#yearView').hidden=view!=='year';
  document.querySelectorAll('.nav-link').forEach(btn=>btn.classList.toggle('active',btn.dataset.view===view));
  $('.month-heading').classList.toggle('muted-heading',view==='agenda');
  render();
}
function updateEvent(date,id,patch) {
  events[date]=eventsFor(date).map(item=>item.id===id?{...item,...patch,updatedAt:stamp()}:item);
  saveEvents();render();
}
function deleteEvent(date,id) {
  const found=eventsFor(date).find(item=>item.id===id);
  if(!found)return;
  tombstones.push({event_id:id,date,updated_at:stamp()});saveTombstones();
  events[date]=eventsFor(date).filter(item=>item.id!==id);if(!events[date].length)delete events[date];
  saveEvents();render();
}
function openNew() {
  editingId=null;eventForm.reset();$('#eventDate').value=selectedDate;$('#dialogEyebrow').textContent='NUEVO APUNTE';$('#dialogTitle').textContent='Añadir al calendario';eventDialog.showModal();$('#eventTitle').focus();
}
function openEdit(date,id) {
  const item=eventsFor(date).find(x=>x.id===id);if(!item)return;
  editingId=id;eventForm.reset();$('#eventDate').value=date;$('#eventTitle').value=item.title;$('#eventCategory').value=item.category||'other';$('#eventNote').value=item.note||'';
  $('#dialogEyebrow').textContent='EDITAR APUNTE';$('#dialogTitle').textContent='Modificar evento';eventDialog.showModal();$('#eventTitle').focus();
}
function saveForm(e) {
  e.preventDefault();
  const date=$('#eventDate').value,title=$('#eventTitle').value.trim();if(!date||!title)return;
  const category=$('#eventCategory').value,note=$('#eventNote').value.trim();
  if(editingId){
    const oldDate=Object.keys(events).find(key=>events[key].some(x=>x.id===editingId));
    const old=oldDate&&eventsFor(oldDate).find(x=>x.id===editingId);
    if(oldDate){events[oldDate]=eventsFor(oldDate).filter(x=>x.id!==editingId);if(!events[oldDate].length)delete events[oldDate];}
    if(oldDate!==date)tombstones.push({event_id:editingId,date:oldDate,updated_at:stamp()});
    const updated={...old,id:editingId,title,category,note,updatedAt:stamp()};
    events[date]=[...eventsFor(date),updated];
  } else {
    events[date]=[...eventsFor(date),{id:makeId(),title,category,note,completed:false,updatedAt:stamp()}];
  }
  saveEvents();saveTombstones();eventDialog.close();selectedDate=date;visibleMonth=new Date(parseDate(date).getFullYear(),parseDate(date).getMonth(),1);render();
}
function openBackup(){ $('#backupStatus').textContent='';$('#backupDialog').showModal(); }
function exportBackup(){
  const data={app:'Mi calendario',version:3,exportedAt:stamp(),events,tombstones,theme:document.documentElement.dataset.theme};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`mi-calendario-copia-${dateKey(new Date())}.json`;a.click();URL.revokeObjectURL(url);
  $('#backupStatus').textContent='Copia descargada correctamente.';
}
async function importBackup(file){
  try{
    const data=JSON.parse(await file.text());
    if(!data||typeof data.events!=='object')throw new Error('El archivo no parece una copia válida.');
    const merged={...events};
    for(const [date,list] of Object.entries(data.events)){
      if(!Array.isArray(list))continue;
      const byId=new Map(eventsFor(date).map(x=>[x.id,x]));
      list.forEach(item=>{if(item&&item.id&&item.title){const current=byId.get(item.id);if(!current||new Date(item.updatedAt||0)>=new Date(current.updatedAt||0))byId.set(item.id,{completed:false,...item});}});
      merged[date]=[...byId.values()];
    }
    events=merged;tombstones=[...tombstones,...(Array.isArray(data.tombstones)?data.tombstones:[])];
    saveEvents();saveTombstones();if(data.theme)setTheme(data.theme);render();$('#backupStatus').textContent='Copia importada y combinada con los datos actuales.';
  }catch(error){$('#backupStatus').textContent=`No se pudo importar: ${error.message}`;}
}

function setTheme(theme){
  document.documentElement.dataset.theme=theme;localStorage.setItem('mi-calendario-theme',theme);
  $('meta[name="theme-color"]').content=theme==='dark'?'#191819':'#f7f4f2';
  $('#themeBtn').textContent=theme==='dark'?'☼':'☾';
  $('#themeBtn').setAttribute('aria-label',theme==='dark'?'Cambiar a tema claro':'Cambiar a tema oscuro');
}
const savedTheme=localStorage.getItem('mi-calendario-theme');
setTheme(savedTheme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));

function searchEvents(query){
  const host=$('#searchResults');host.innerHTML='';
  if(!query.trim()){host.hidden=true;return;}
  const results=allEvents().filter(item=>(item.title+' '+(item.note||'')+' '+(categoryNames[item.category]||'')).toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'))).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,12);
  host.hidden=false;
  if(!results.length){const p=document.createElement('p');p.className='search-empty';p.textContent='No se encontraron eventos.';host.append(p);return;}
  results.forEach(item=>{const b=document.createElement('button');b.type='button';b.className='search-result';const t=document.createElement('strong');t.textContent=item.title;const d=document.createElement('span');d.textContent=formatDate(item.date,{day:'numeric',month:'short',year:'numeric'});b.append(t,d);b.addEventListener('click',()=>{selectedDate=item.date;visibleMonth=new Date(parseDate(item.date).getFullYear(),parseDate(item.date).getMonth(),1);$('#searchInput').value='';host.hidden=true;setView('month');});host.append(b);});
}

const SUPABASE_CONFIG_KEY='mi-calendario-supabase-config';
function getSupabaseConfig(){return loadJSON(SUPABASE_CONFIG_KEY,{});}
function saveSupabaseConfig(){const config={url:$('#supabaseUrl').value.trim().replace(/\/$/,''),key:$('#supabaseKey').value.trim()};localStorage.setItem(SUPABASE_CONFIG_KEY,JSON.stringify(config));return config;}
function syncMessage(message,isError=false){$('#syncStatus').textContent=message;$('#syncStatus').classList.toggle('error',isError);}
async function supabaseRequest(path,method='GET',body=null,token=null,prefer=''){
  const config=getSupabaseConfig();if(!config.url||!config.key)throw new Error('Introduce primero la URL y la clave pública de Supabase.');
  const headers={'apikey':config.key,'Content-Type':'application/json'};
  if(token)headers.Authorization=`Bearer ${token}`;else headers.Authorization=`Bearer ${config.key}`;
  if(prefer)headers.Prefer=prefer;
  const response=await fetch(`${config.url}${path}`,{method,headers,body:body?JSON.stringify(body):undefined});
  const payload=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(payload?.msg||payload?.message||payload?.error_description||payload?.hint||`Error ${response.status}`);
  return payload;
}
async function authSupabase(mode){
  const config=saveSupabaseConfig(),email=$('#syncEmail').value.trim(),password=$('#syncPassword').value;
  if(!config.url||!config.key||!email||!password)throw new Error('Completa la URL, clave, correo y contraseña.');
  const endpoint=mode==='signup'?'/auth/v1/signup':'/auth/v1/token?grant_type=password';
  const response=await fetch(config.url+endpoint,{method:'POST',headers:{apikey:config.key,'Content-Type':'application/json'},body:JSON.stringify({email,password})});
  const payload=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(payload?.msg||payload?.message||payload?.error_description||'No se pudo iniciar sesión.');
  if(!payload.access_token)throw new Error('Cuenta creada. Si Supabase pide verificar el correo, confirma el mensaje y después inicia sesión.');
  syncSession={access_token:payload.access_token,refresh_token:payload.refresh_token,user:payload.user};localStorage.setItem('mi-calendario-session',JSON.stringify(syncSession));
  syncMessage(`Sesión iniciada: ${payload.user.email||email}. Ya puedes sincronizar.`);
}
async function refreshSession(){
  if(!syncSession?.refresh_token)return null;
  const config=getSupabaseConfig();
  const response=await fetch(config.url+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:config.key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:syncSession.refresh_token})});
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw new Error('La sesión ha caducado. Inicia sesión de nuevo.');
  syncSession={access_token:data.access_token,refresh_token:data.refresh_token,user:data.user};localStorage.setItem('mi-calendario-session',JSON.stringify(syncSession));return syncSession;
}
async function syncCloud(){
  let session=syncSession;
  if(!session?.access_token)throw new Error('Inicia sesión antes de sincronizar.');
  const config=getSupabaseConfig();
  let token=session.access_token;
  // Read cloud records; if token expired, refresh once.
  let response=await fetch(`${config.url}/rest/v1/calendar_events?select=*`,{headers:{apikey:config.key,Authorization:`Bearer ${token}`}});
  if(response.status===401){session=await refreshSession();token=session.access_token;response=await fetch(`${config.url}/rest/v1/calendar_events?select=*`,{headers:{apikey:config.key,Authorization:`Bearer ${token}`}});}
  const remote=await response.json().catch(()=>[]);
  if(!response.ok)throw new Error(remote?.message||'No se pudieron leer los eventos en la nube. Comprueba la tabla y sus permisos.');
  const localRows=allEvents().map(item=>({user_id:session.user.id,event_id:item.id,date:item.date,title:item.title,category:item.category,note:item.note||'',completed:!!item.completed,deleted:false,updated_at:item.updatedAt||stamp()}));
  const deletedRows=tombstones.map(item=>({user_id:session.user.id,event_id:item.event_id,date:item.date,title:'',category:'other',note:'',completed:false,deleted:true,updated_at:item.updated_at||stamp()}));
  const merged=new Map();
  [...remote,...localRows,...deletedRows].forEach(row=>{const previous=merged.get(row.event_id);if(!previous||new Date(row.updated_at)>new Date(previous.updated_at))merged.set(row.event_id,row);});
  const rows=[...merged.values()];
  if(rows.length){
    const up=await fetch(`${config.url}/rest/v1/calendar_events?on_conflict=user_id,event_id`,{method:'POST',headers:{apikey:config.key,Authorization:`Bearer ${token}`,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(rows)});
    if(!up.ok){const err=await up.json().catch(()=>null);throw new Error(err?.message||'No se pudieron guardar los eventos en la nube.');}
  }
  const nextEvents={};
  const nextTombstones=[];
  rows.forEach(row=>{if(row.deleted)nextTombstones.push({event_id:row.event_id,date:row.date,updated_at:row.updated_at});else{(nextEvents[row.date]??=[]).push({id:row.event_id,title:row.title,category:row.category,note:row.note||'',completed:!!row.completed,updatedAt:row.updated_at});}});
  events=nextEvents;tombstones=nextTombstones;saveEvents();saveTombstones();render();
  syncMessage(`Sincronización completada. ${allEvents().length} eventos disponibles en este dispositivo.`);
}
function openSync(){
  const config=getSupabaseConfig();$('#supabaseUrl').value=config.url||'';$('#supabaseKey').value=config.key||'';
  syncMessage(syncSession?.user?.email?`Sesión guardada: ${syncSession.user.email}`:'Configura Supabase para activar la sincronización entre dispositivos.');
  $('#syncDialog').showModal();
}

$('#prevMonth').addEventListener('click',()=>{visibleMonth=currentView==='year'?new Date(visibleMonth.getFullYear()-1,visibleMonth.getMonth(),1):new Date(visibleMonth.getFullYear(),visibleMonth.getMonth()-1,1);render();});
$('#nextMonth').addEventListener('click',()=>{visibleMonth=currentView==='year'?new Date(visibleMonth.getFullYear()+1,visibleMonth.getMonth(),1):new Date(visibleMonth.getFullYear(),visibleMonth.getMonth()+1,1);render();});
$('#todayBtn').addEventListener('click',()=>{visibleMonth=new Date(today.getFullYear(),today.getMonth(),1);selectedDate=dateKey(today);setView('month');});
$('#addEventBtn').addEventListener('click',openNew);
$('#agendaAddBtn').addEventListener('click',openNew);
$('#closeDialog').addEventListener('click',()=>eventDialog.close());
$('#cancelDialog').addEventListener('click',()=>eventDialog.close());
eventForm.addEventListener('submit',saveForm);
document.querySelectorAll('[data-close]').forEach(btn=>btn.addEventListener('click',()=>$('#'+btn.dataset.close).close()));
$('#backupBtn').addEventListener('click',openBackup);
$('#exportBtn').addEventListener('click',exportBackup);
$('#importInput').addEventListener('change',e=>{if(e.target.files[0])importBackup(e.target.files[0]);e.target.value='';});
$('#syncBtn').addEventListener('click',openSync);
$('#signUpBtn').addEventListener('click',()=>authSupabase('signup').catch(e=>syncMessage(e.message,true)));
$('#signInBtn').addEventListener('click',()=>authSupabase('signin').catch(e=>syncMessage(e.message,true)));
$('#syncNowBtn').addEventListener('click',()=>syncCloud().catch(e=>syncMessage(e.message,true)));
$('#signOutBtn').addEventListener('click',()=>{syncSession=null;localStorage.removeItem('mi-calendario-session');syncMessage('Sesión cerrada en este dispositivo. Los eventos locales no se han borrado.');});
$('#themeBtn').addEventListener('click',()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
$('#searchInput').addEventListener('input',e=>searchEvents(e.target.value));
document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))$('#searchResults').hidden=true;});
document.querySelectorAll('.nav-link').forEach(btn=>btn.addEventListener('click',()=>setView(btn.dataset.view)));
render();

if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('Service Worker:',err)));}
