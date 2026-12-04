const STORE_KEY = 'hotel-pro-native-demo-v1';
const NAV = [
  {id:'recepcion',label:'Recepción',icon:'◫',group:'OPERACIÓN'},
  {id:'configuracion',label:'Configuración del hotel',icon:'⌘',group:'HOTEL'},
  {id:'habitaciones',label:'Habitaciones',icon:'▧',group:'HOTEL'},
  {id:'huespedes',label:'Huéspedes',icon:'♙',group:'HOTEL'},
  {id:'servicios',label:'Servicios del hotel',icon:'✳',group:'HOTEL'},
  {id:'reservas',label:'Reservas',icon:'▤',group:'OPERACIÓN'},
  {id:'solicitudes',label:'Solicitudes de huéspedes',icon:'↗',group:'OPERACIÓN'}
];
const appMode = new URLSearchParams(location.search).has('admin') ? 'admin' : 'public';
const BRAND_NAME = 'Hotel Sol del Caribe';
let seed;
let state;
let currentPage = location.hash.slice(1) || 'recepcion';
let searchTerm = '';
let reservationFilter = 'todas';
let toastTimer;

const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const addDays = (value,count) => { const d=new Date(`${value}T12:00:00`); d.setDate(d.getDate()+count); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const money = value => new Intl.NumberFormat('es-ES',{style:'currency',currency:state.hotel.currency || 'EUR',maximumFractionDigits:2}).format(Number(value)||0);
const dateShort = value => value ? new Intl.DateTimeFormat('es-ES',{day:'2-digit',month:'short'}).format(new Date(`${value}T12:00:00`)).replace('.','') : '—';
const dateLong = value => value ? new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'long',year:'numeric'}).format(new Date(`${value}T12:00:00`)) : '—';
const initials = name => String(name||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
const slug = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
const id = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,6)}`;
const nights = (start,end) => Math.max(0,Math.round((new Date(`${end}T00:00:00`)-new Date(`${start}T00:00:00`))/86400000));
const guest = guestId => state.guests.find(g=>g.id===guestId) || {name:'Huésped eliminado',email:'',phone:''};
const room = roomId => state.rooms.find(r=>r.id===roomId) || {name:'Habitación eliminada',number:'—',rate:0,capacity:0};
const statusLabel = status => ({solicitud_pendiente:'Pendiente',confirmada:'Confirmada',check_in:'En hospedaje',check_out:'Finalizada',cancelada:'Cancelada',no_disponible:'No disponible',no_show:'No se presentó',estado_no_registrado:'Estado no registrado',nueva:'Nueva',en_revision:'En revisión',convertida:'Convertida'}[status] || status);
const statusClass = status => status;
const isBlocking = status => !['cancelada','check_out','no_disponible','no_show'].includes(status);
const overlap = (aStart,aEnd,bStart,bEnd) => aStart < bEnd && bStart < aEnd;
const currentRoomReservation = roomId => state.reservations.find(r=>r.roomId===roomId && isBlocking(r.status) && r.start<=today() && r.end>today());
const hotelName = () => state.hotel.name && state.hotel.name !== 'Mi Hotel' ? state.hotel.name : BRAND_NAME;
const whatsappUrl = (message='') => {
 const number=String(state.hotel.whatsapp||'').replace(/[\s()-]/g,'');
 return /^\+?[1-9]\d{7,14}$/.test(number)?`https://wa.me/${number.replace(/^\+/,'')}?text=${encodeURIComponent(message)}`:'';
};

function publicRoomCards(rooms, label='Consultar por WhatsApp'){
 if(!rooms.length)return '<div class="public-empty"><span>⌂</span><h3>No hay habitaciones para esos criterios</h3><p>Prueba otras fechas o una cantidad diferente de huéspedes.</p></div>';
 return rooms.map((r,index)=>{
   const photo=r.image||`assets/rooms/${index+1}.png`;
   const message=`Hola, quisiera consultar por ${r.name} para una estadía. ¿Podrían ayudarme?`;
   const contact=r.active?whatsappUrl(message):'';
   const action=r.active?(contact?`<a class="button primary" href="${contact}" target="_blank" rel="noopener">${label} ↗</a>`:'<span class="button disabled" aria-disabled="true">WhatsApp por configurar</span>'):'<span class="button disabled" aria-disabled="true">Fuera de servicio · demo</span>';
   const availabilityNote=r.active?'':` <span class="inactive-room-note">Fuera de servicio en el catálogo de demostración.</span>`;
   return `<article class="public-room-card ${r.active?'':'is-inactive'}"><button class="public-room-photo" type="button" data-gallery-src="${esc(photo)}" data-gallery-title="${esc(r.name)}"><img src="${esc(photo)}" alt="${esc(r.name)}" loading="lazy"><span class="photo-zoom">Ampliar foto ↗</span></button><div class="public-room-content"><div class="public-room-kicker">${esc(r.category)}</div><div class="public-room-title"><h3>${esc(r.name)}</h3><span class="room-price">${money(r.rate)}<small> / noche · demo</small></span></div><p>${esc(r.description||'Una estancia cómoda para disfrutar del Caribe.')}${availabilityNote}</p><div class="public-room-meta"><span>♙ Hasta ${r.capacity} huéspedes</span><span>⌂ Hab. ${esc(r.number)}</span></div><div class="public-room-action">${action}</div></div></article>`;
 }).join('');
}
function renderPublic(){
 const h=state.hotel;
 const activeRooms=state.rooms;
 const contactReady=h.publicContactEnabled===true;
 const wa=contactReady?whatsappUrl(`Hola, quisiera información sobre ${hotelName()}.`):'';
 const contactRows=contactReady?[
   h.phone?`<a href="tel:${esc(h.phone.replace(/[^+\d]/g,''))}"><span>☎</span><span><small>Teléfono</small><b>${esc(h.phone)}</b></span></a>`:'',
   h.email?`<a href="mailto:${esc(h.email)}"><span>✉</span><span><small>Correo</small><b>${esc(h.email)}</b></span></a>`:'',
   h.address||h.city?`<div><span>⌖</span><span><small>Ubicación</small><b>${esc([h.address,h.city].filter(Boolean).join(', '))}</b></span></div>`:''
 ].filter(Boolean).join(''):'<p class="contact-unset">Los datos de contacto se mostrarán cuando se confirmen en la configuración administrativa.</p>';
 $('#publicSite').innerHTML=`
 <div class="demo-ribbon"><span>VERSIÓN DE DEMOSTRACIÓN</span> El catálogo y la consulta usan datos de muestra; no confirman disponibilidad ni envían reservas a un servidor.</div>
 <header class="site-header"><div class="site-nav-wrap"><a class="site-brand" href="#inicio" aria-label="${esc(hotelName())}, inicio"><img src="assets/brand/logo-compacto.png" alt="${esc(hotelName())}"></a><button class="site-menu-toggle" id="publicMenuButton" aria-expanded="false" aria-controls="publicNav">☰ <span>Menú</span></button><nav class="site-nav" id="publicNav"><a href="#inicio">Inicio</a><a href="#habitaciones">Habitaciones</a><a href="#consulta">Disponibilidad</a><a href="#contacto">Contacto</a></nav><div class="site-header-actions"><a class="admin-entry" href="?admin=1#recepcion">Administración ↗</a></div></div></header>
 <main>
  <section class="public-hero" id="inicio"><div class="hero-glow"></div><div class="hero-inner"><div class="hero-copy"><span class="hero-eyebrow"><i></i> Hospitalidad junto al Caribe</span><h1>Descansa.<br><em>Disfruta.</em><br>Vuelve.</h1><p>Un lugar para bajar el ritmo, sentir la brisa y disfrutar cada momento de tu estadía.</p><div class="hero-buttons"><a class="button hero-cta" href="#consulta">Consultar estadía <span>↓</span></a>${wa?`<a class="hero-whatsapp" href="${wa}" target="_blank" rel="noopener">WhatsApp ↗</a>`:''}</div><div class="hero-note">Habitaciones con fotografías del establecimiento</div></div><div class="hero-art"><img src="assets/brand/logo.png" alt="Hotel Sol del Caribe, descanso, disfruta y vuelve"><div class="hero-art-caption"><span>Una bienvenida cálida</span><span>Desde el primer momento</span></div></div></div><div class="hero-bottomline"><span>HOTEL SOL DEL CARIBE</span><span>DESCANSA · DISFRUTA · VUELVE</span></div></section>
  <section class="booking-section" id="consulta"><div class="booking-card"><div class="booking-intro"><span class="section-eyebrow">PLANEA TU VISITA</span><h2>Encuentra tu espacio</h2><p>Explora una vista previa de habitaciones para las fechas que tienes en mente.</p></div><form id="publicSearchForm" class="booking-form"><label>Check-in<input type="date" name="start" min="${today()}" value="${today()}" required></label><label>Check-out<input type="date" name="end" min="${addDays(today(),1)}" value="${addDays(today(),1)}" required></label><label>Huéspedes<select name="guests">${[1,2,3,4,5,6].map(n=>`<option value="${n}">${n}${n===1?' huésped':' huéspedes'}</option>`).join('')}</select></label><button class="button search-cta" type="submit"><span>⌕</span> Consultar</button></form><p class="booking-disclaimer">Consulta demostrativa local · La confirmación requiere contacto directo con el hotel.</p></div><div class="public-search-results" id="publicSearchResults" aria-live="polite"></div></section>
  <section class="rooms-section" id="habitaciones"><div class="section-heading"><div><span class="section-eyebrow">UN LUGAR PARA CADA VIAJE</span><h2>Habitaciones para disfrutar</h2><p>Descubre las opciones de alojamiento y elige el ambiente de tu próxima visita.</p></div><span class="section-index">01 <i>—</i> 08</span></div><div class="public-room-grid">${publicRoomCards(activeRooms)}</div><p class="catalog-note">Tarifas, descripciones y capacidad son datos de demostración cargados en esta aplicación.</p></section>
  <section class="experience-band"><div class="experience-brand"><img src="assets/brand/logo-compacto.png" alt="Hotel Sol del Caribe"></div><div><span class="section-eyebrow">TU PRÓXIMA PAUSA</span><h2>El Caribe te espera.</h2><p>Consulta tus fechas y conversemos sobre tu estadía.</p></div><a class="button light-cta" href="#consulta">Ver habitaciones <span>↗</span></a></section>
  <section class="contact-section-public" id="contacto"><div class="contact-copy"><span class="section-eyebrow">HABLEMOS</span><h2>Estamos para ayudarte</h2><p>Consulta directamente con el hotel para confirmar tarifas, servicios y disponibilidad.</p>${wa?`<a class="button primary" href="${wa}" target="_blank" rel="noopener">Contactar por WhatsApp ↗</a>`:'<div class="contact-unset">WhatsApp no está configurado con un número internacional. Puedes añadirlo desde Configuración del hotel.</div>'}</div><div class="contact-details">${contactRows}</div></section>
 </main><footer class="site-footer"><a href="#inicio"><img src="assets/brand/logo-compacto.png" alt="Hotel Sol del Caribe"></a><span>Descansa · Disfruta · Vuelve</span><a class="admin-entry" href="?admin=1#recepcion">Acceso de administración ↗</a><small>Portal de demostración local · No recibe reservas reales</small></footer>
 <dialog class="lightbox" id="publicLightbox"><button type="button" class="lightbox-close" data-action="close-lightbox" aria-label="Cerrar imagen">×</button><img id="lightboxImage" alt=""><p id="lightboxCaption"></p></dialog>`;
 $('#publicSearchResults').innerHTML='';
 loadSatiaPublicChat();
}
function loadSatiaPublicChat(){
 if(appMode!=='public'||document.querySelector('script[data-hotel-satia-chat]'))return;
 const widget=document.createElement('script');
 widget.src='https://satia.so/embed.js';
 widget.dataset.src='https://satia.so/shared/view/709e970057255061adcf588b';
 widget.dataset.mode='bubble';
 widget.dataset.title='Habla con Lucho';
 widget.dataset.color='#3498DB';
 widget.dataset.position='right';
 widget.defer=true;
 widget.dataset.hotelSatiaChat='true';
 document.head.append(widget);
}
function runPublicSearch(form){
 const fd=new FormData(form);const start=String(fd.get('start')||''),end=String(fd.get('end')||''),guests=Number(fd.get('guests')||1);
 const box=$('#publicSearchResults');
 if(start<today()||!start||!end||start>=end){box.innerHTML='<div class="search-message error">El check-out debe ser posterior al check-in y las fechas no pueden estar en el pasado.</div>';return;}
 const available=state.rooms.filter(r=>r.active&&Number(r.capacity)>=guests&&!state.reservations.some(x=>x.roomId===r.id&&isBlocking(x.status)&&overlap(start,end,x.start,x.end)));
 box.innerHTML=`<div class="search-results-head"><div><span class="section-eyebrow">RESULTADO DE DEMOSTRACIÓN</span><h3>${available.length?`${available.length} opciones para tu estadía`:'No hay opciones en el conjunto de muestra'}</h3><p>${dateLong(start)} – ${dateLong(end)} · ${nights(start,end)} ${nights(start,end)===1?'noche':'noches'} · ${guests} ${guests===1?'huésped':'huéspedes'}</p></div><span class="demo-result-badge">No es disponibilidad en tiempo real</span></div><div class="public-room-grid search-room-grid">${publicRoomCards(available,'Consultar esta habitación')}</div>`;
 box.scrollIntoView({behavior:'smooth',block:'start'});
}

async function start(){
  seed = await fetch('data/demo-seed.json').then(r=>{if(!r.ok)throw Error('No se pudo cargar el conjunto de demostración');return r.json();});
  try { state=JSON.parse(localStorage.getItem(STORE_KEY)); } catch { state=null; }
  if(!state || state.version!==1){ state={...structuredClone(seed),version:1}; persist(false); }
  state.hotel ||= structuredClone(seed.hotel); state.rooms ||= []; state.guests ||= []; state.services ||= []; state.reservations ||= []; state.requests ||= []; state.inventory ||= [];
  state.hotel.whatsapp ??= ''; state.hotel.publicContactEnabled ??= false;
  if(appMode==='public'){
    document.body.classList.add('mode-public');
    renderPublic(); bindPublic();
    const hash=location.hash.slice(1);
    if(hash)requestAnimationFrame(()=>document.getElementById(hash)?.scrollIntoView());
    return;
  }
  document.body.classList.add('mode-admin');
  $('#workspaceHotelName').textContent=hotelName();
  $('.breadcrumb span').textContent=hotelName();
  renderNav(); render(); bindGlobal();
}
function persist(show=true){ localStorage.setItem(STORE_KEY,JSON.stringify(state)); if(show) toast('Cambios guardados en este navegador'); }
function renderNav(){
  const nav=$('#navigation'); let last='';
  nav.innerHTML=NAV.map(item=>{
    const group=item.group!==last?`<div class="nav-section">${item.group}</div>`:''; last=item.group;
    return `${group}<a class="nav-link ${currentPage===item.id?'active':''}" href="#${item.id}" data-page="${item.id}"><span class="nav-icon">${item.icon}</span>${item.label}</a>`;
  }).join('');
}
function render(){
  const page=NAV.find(x=>x.id===currentPage)||NAV[0];
  $('#workspaceHotelName').textContent=hotelName();
  $('.breadcrumb span').textContent=hotelName();
  $('#crumbCurrent').textContent=page.label;
  const views={recepcion:renderReception,configuracion:renderHotelSettings,habitaciones:renderRooms,huespedes:renderGuests,servicios:renderServices,reservas:renderReservations,solicitudes:renderRequests};
  $('#app').innerHTML=views[currentPage]?.()||renderReception();
  renderNav();
}
function pageHead(kicker,title,description,action='') { return `<div class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(description)}</p></div>${action}</div>`; }
function warning(){return `<div class="local-warning">◉ <b>Modo de demostración local.</b> Los cambios se guardan en este navegador; no se envían a Satia ni a MariaDB.</div>`;}
function statusBadge(s){return `<span class="status ${statusClass(s)}">${esc(statusLabel(s))}</span>`;}
function guestCell(g){return `<div class="guest-cell"><span class="avatar">${esc(initials(g.name))}</span><span class="guest-details"><span class="guest-name">${esc(g.name)}</span><span class="subtext">${esc(g.email||g.phone||'')}</span></span></div>`;}
function resActions(r){
  const actions=[];
  if(r.status==='solicitud_pendiente') actions.push(`<button class="mini-action" data-action="confirm" data-id="${esc(r.id)}">Confirmar</button>`);
  if(r.status==='confirmada'&&r.start<=today()) actions.push(`<button class="mini-action" data-action="checkin" data-id="${esc(r.id)}">Check-in</button>`);
  if(r.status==='check_in') actions.push(`<button class="mini-action" data-action="checkout" data-id="${esc(r.id)}">Check-out</button>`);
  if(['solicitud_pendiente','confirmada'].includes(r.status)) actions.push(`<button class="mini-action" data-action="cancel" data-id="${esc(r.id)}" title="Cancelar">Cancelar</button>`);
  return `<div class="row-actions">${actions.join('')||'<span class="subtext">Sin acciones</span>'}</div>`;
}
function reservationRows(list){
  if(!list.length)return `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">▤</div><b>No hay reservas para mostrar</b><p>Crea una reserva o cambia los filtros.</p></div></td></tr>`;
  return list.map(r=>{const g=guest(r.guestId),rm=room(r.roomId),stayNights=nights(r.start,r.end);return `<tr><td data-label="Código"><b>${esc(r.id)}</b></td><td data-label="Huésped">${guestCell(g)}</td><td data-label="Habitación"><span class="room-pill">${esc(rm.number)} · ${esc(rm.category)}</span></td><td data-label="Estadía">${dateShort(r.start)} – ${dateShort(r.end)}<div class="subtext">${stayNights} ${stayNights===1?'noche':'noches'}</div></td><td data-label="Personas">${r.guests} pax</td><td data-label="Estado">${statusBadge(r.status)}</td><td data-label="Acciones">${resActions(r)}</td></tr>`;}).join('');
}
function renderReception(){
  const arrivals=state.reservations.filter(r=>r.start===today()&&['confirmada','solicitud_pendiente'].includes(r.status));
  const departures=state.reservations.filter(r=>r.end===today()&&r.status==='check_in');
  const occupied=state.rooms.filter(r=>r.active&&currentRoomReservation(r.id)).length;
  const rows=[...state.reservations].filter(r=>!['cancelada','check_out'].includes(r.status)).sort((a,b)=>a.start.localeCompare(b.start)).slice(0,6);
  const action=`<button class="button primary" data-action="new-reservation">＋ Nueva reserva</button>`;
  return `${pageHead(`HOY · ${dateLong(today())}`, 'Recepción', 'La operación del hotel, clara y al día.', action)}${warning()}
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-top">Habitaciones ocupadas<span class="stat-icon">▧</span></div><div class="stat-value">${occupied}<span class="subtext"> / ${state.rooms.filter(r=>r.active).length}</span></div><div class="stat-foot"><span class="up">${Math.round(occupied/Math.max(1,state.rooms.filter(r=>r.active).length)*100)}%</span> ocupación hoy</div></div>
      <div class="stat-card"><div class="stat-top">Llegadas de hoy<span class="stat-icon">↘</span></div><div class="stat-value">${arrivals.length}</div><div class="stat-foot">${arrivals.filter(r=>r.status==='confirmada').length} confirmadas</div></div>
      <div class="stat-card"><div class="stat-top">Salidas pendientes<span class="stat-icon">↗</span></div><div class="stat-value">${departures.length}</div><div class="stat-foot">Check-out previsto hoy</div></div>
      <div class="stat-card"><div class="stat-top">Solicitudes nuevas<span class="stat-icon">✳</span></div><div class="stat-value">${state.requests.filter(r=>['nueva','en_revision'].includes(r.status)).length}</div><div class="stat-foot">Requieren seguimiento</div></div>
    </div>
    <div class="dashboard-grid"><section class="panel"><div class="panel-heading"><h2>Reservas próximas</h2><a href="#reservas" data-page="reservas">Ver todas →</a></div><div class="table-wrap"><table class="data-table"><thead><tr><th>HUÉSPED</th><th>HABITACIÓN</th><th>ESTADÍA</th><th>ESTADO</th><th>ACCIÓN</th></tr></thead><tbody>${rows.length?rows.map(r=>`<tr><td data-label="Huésped">${guestCell(guest(r.guestId))}</td><td data-label="Habitación"><span class="room-pill">${esc(room(r.roomId).number)}</span></td><td data-label="Estadía">${dateShort(r.start)} – ${dateShort(r.end)}</td><td data-label="Estado">${statusBadge(r.status)}</td><td data-label="Acción">${resActions(r)}</td></tr>`).join(''):`<tr><td colspan="5"><div class="empty-state"><b>Sin reservas próximas</b></div></td></tr>`}</tbody></table></div></section>
    <section class="panel"><div class="panel-heading"><h2>Agenda de hoy</h2><a href="#solicitudes" data-page="solicitudes">Solicitudes →</a></div><div class="arrivals-list">${arrivals.length?arrivals.map(r=>`<div class="arrival"><span class="arrival-date"><b>${new Date(`${r.start}T12:00:00`).getDate()}</b><small>hoy</small></span><span><b>${esc(guest(r.guestId).name)}</b><small>${r.guests} huéspedes · ${esc(r.id)}</small></span><span class="arrival-room">${esc(room(r.roomId).number)}</span></div>`).join(''):`<div class="empty-state"><div class="empty-icon">◷</div><b>Día tranquilo</b><p>No hay llegadas previstas para hoy.</p></div>`}</div></section></div>
    <p class="page-footer">${esc(hotelName())} · administración local · datos de demostración</p>`;
}
function renderReservations(){
  let list=[...state.reservations].sort((a,b)=>a.start.localeCompare(b.start));
  if(reservationFilter!=='todas')list=list.filter(r=>r.status===reservationFilter);
  if(searchTerm){const q=searchTerm.toLowerCase();list=list.filter(r=>r.id.toLowerCase().includes(q)||guest(r.guestId).name.toLowerCase().includes(q)||room(r.roomId).number.toLowerCase().includes(q));}
  return `${pageHead('OPERACIÓN', 'Reservas', 'Consulta y gestiona las estadías del hotel.', '<button class="button primary" data-action="new-reservation">＋ Nueva reserva</button>')}${warning()}
   <div class="toolbar"><div class="filters"><label class="searchbox"><span>⌕</span><input id="searchInput" type="search" placeholder="Buscar huésped, habitación o código…" value="${esc(searchTerm)}"></label><select id="reservationFilter"><option value="todas">Todos los estados</option>${[['solicitud_pendiente','Pendiente'],['confirmada','Confirmada'],['check_in','En hospedaje'],['check_out','Finalizada'],['cancelada','Cancelada'],['no_show','No se presentó']].map(([v,l])=>`<option value="${v}" ${reservationFilter===v?'selected':''}>${l}</option>`).join('')}</select></div><span class="subtext">${list.length} reservas</span></div>
   <div class="content-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>CÓDIGO</th><th>HUÉSPED</th><th>HABITACIÓN</th><th>ESTADÍA</th><th>PERSONAS</th><th>ESTADO</th><th>ACCIONES</th></tr></thead><tbody>${reservationRows(list)}</tbody></table></div></div>`;
}
function roomAvailability(r){
 const active=state.reservations.find(x=>x.roomId===r.id&&isBlocking(x.status)&&x.start<=today()&&x.end>today());
 return active?`<span class="occupied-label">Ocupada hoy · ${esc(active.id)}</span>`:`<span class="available-label">Disponible hoy</span>`;
}
function renderRooms(){
 const cards=state.rooms.map(r=>`<article class="room-card"><div class="room-image">${r.image?`<img src="${esc(r.image)}" alt="${esc(r.name)}" onerror="this.style.display='none'">`:''}<span class="room-number">N.º ${esc(r.number)}</span></div><div class="room-card-body"><div class="room-title"><span><h3>${esc(r.name)}</h3><p>${esc(r.category)}</p></span><span class="room-rate">${money(r.rate)}<small> / noche</small></span></div><div class="room-meta"><span>♙ ${r.capacity} personas</span><span>${r.active?'<span class="available-label">Activa</span>':'<span class="occupied-label">Inactiva</span>'}</span></div><div class="subtext">${esc(r.description)}</div><div class="room-bottom"><span>${r.active?roomAvailability(r):'<span class="occupied-label">Fuera de servicio</span>'}</span><button class="mini-action" data-action="edit-room" data-id="${esc(r.id)}">Editar</button></div></div></article>`).join('');
 return `${pageHead('HOTEL', 'Habitaciones', 'Unidades físicas, categorías, capacidad y tarifa.', '<button class="button primary" data-action="new-room">＋ Añadir habitación</button>')}${warning()}<div class="toolbar"><span class="subtext">${state.rooms.length} unidades · ${state.rooms.filter(r=>r.active).length} activas</span><div class="filters"><select id="roomFilter"><option value="all">Todas las habitaciones</option><option value="active">Activas</option><option value="inactive">Inactivas</option></select></div></div><div class="room-grid" id="roomGrid">${cards}</div>`;
}
function renderGuests(){
 const q=searchTerm.toLowerCase(); const guests=state.guests.filter(g=>!q||[g.name,g.email,g.phone,g.city].join(' ').toLowerCase().includes(q));
 return `${pageHead('HOTEL', 'Huéspedes', 'Directorio de huéspedes y su historial de estadías.', '<button class="button primary" data-action="new-guest">＋ Nuevo huésped</button>')}${warning()}<div class="toolbar"><div class="filters"><label class="searchbox"><span>⌕</span><input id="searchInput" type="search" placeholder="Buscar huésped…" value="${esc(searchTerm)}"></label></div><span class="subtext">${guests.length} huéspedes</span></div><div class="content-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>HUÉSPED</th><th>TELÉFONO</th><th>CIUDAD</th><th>ESTADÍAS</th><th>ESTADO</th><th>ACCIÓN</th></tr></thead><tbody>${guests.length?guests.map(g=>`<tr><td data-label="Huésped">${guestCell(g)}</td><td data-label="Teléfono">${esc(g.phone||'—')}</td><td data-label="Ciudad">${esc(g.city||'—')}</td><td data-label="Estadías">${state.reservations.filter(r=>r.guestId===g.id).length}</td><td data-label="Estado"><span class="status confirmada">Activo</span></td><td data-label="Acción"><button class="mini-action" data-action="edit-guest" data-id="${esc(g.id)}">Editar</button></td></tr>`).join(''):`<tr><td colspan="6"><div class="empty-state"><b>No encontramos huéspedes</b></div></td></tr>`}</tbody></table></div></div>`;
}
function renderServices(){
 return `${pageHead('HOTEL', 'Servicios del hotel', 'Catálogo de servicios, minibar y artículos disponibles.', '<button class="button primary" data-action="new-service">＋ Añadir servicio</button>')}${warning()}<p class="section-note">Los precios y el catálogo provienen de los artículos de demostración del inventario. El registro de consumos y los movimientos de existencias quedan para la siguiente fase.</p><div class="service-list">${state.services.map(s=>{const stock=state.inventory.find(x=>x.serviceId===s.id);return `<article class="service-card"><div class="service-card-top"><span class="service-icon">${s.category==='Minibar'?'◉':'✦'}</span><button class="mini-action" data-action="edit-service" data-id="${esc(s.id)}">Editar</button></div><h3>${esc(s.name)}</h3><p>${esc(s.category)} · ${s.active?'Activo':'Inactivo'}</p><div class="service-price">${money(s.price)}</div><p>${stock?`${stock.stock} unidades de demostración`:'Sin control de existencias'}</p></article>`;}).join('')}</div>`;
}
function renderRequests(){
 return `${pageHead('OPERACIÓN', 'Solicitudes de huéspedes', 'Entradas recibidas por formulario y canales de atención.', '<button class="button secondary" data-action="new-request">＋ Registrar solicitud</button>')}${warning()}<div class="toolbar"><span class="subtext">${state.requests.filter(r=>['nueva','en_revision'].includes(r.status)).length} por atender · ${state.requests.length} en total</span></div><div class="request-grid">${state.requests.length?state.requests.map(r=>`<article class="request-card"><div class="request-top"><span class="request-id">${esc(r.id)} · ${esc(r.channel)}</span>${statusBadge(r.status)}</div><h3>${esc(guest(r.guestId).name)}</h3><div class="request-dates">${dateLong(r.start)} – ${dateLong(r.end)}</div><div class="request-details"><span>♙ ${r.guests} huéspedes</span><span>⌂ ${esc(r.roomCategory)}</span></div><div class="request-note">${esc(r.note||'Sin notas adicionales')}</div><div class="request-footer"><span class="subtext">Recibida ${dateShort((r.createdAt||'').slice(0,10))}</span><div class="row-actions">${r.status!=='convertida'?`<button class="mini-action" data-action="convert-request" data-id="${esc(r.id)}">Crear reserva</button>`:''}<button class="mini-action" data-action="request-review" data-id="${esc(r.id)}">${r.status==='en_revision'?'Marcar nueva':'Revisar'}</button></div></div></article>`).join(''):`<div class="empty-state"><div class="empty-icon">↗</div><b>No hay solicitudes</b><p>Las solicitudes de huéspedes aparecerán aquí.</p></div>`}</div>`;
}
function renderHotelSettings(){
 const h=state.hotel;
 return `${pageHead('HOTEL', 'Configuración del hotel', 'Datos principales que alimentan el portal, las reservas y la operación.', '<button class="button secondary" data-action="reset-demo">↺ Restaurar datos demo</button>')}${warning()}<div class="two-col"><section class="info-card"><h2>Identidad y contacto</h2><form id="hotelForm"><div class="settings-list">${[['name','Nombre del hotel','text'],['website','Sitio web','url'],['email','Correo electrónico','email'],['phone','Teléfono','tel'],['whatsapp','WhatsApp internacional','tel'],['city','Ciudad','text'],['address','Dirección','text']].map(([k,l,t])=>`<div class="setting-row"><label for="hotel-${k}">${l}</label><input id="hotel-${k}" name="${k}" type="${t}" value="${esc(h[k]||'')}" ${k==='whatsapp'?'placeholder="+57…"':''}></div>`).join('')}</div><p class="small-muted">WhatsApp requiere el código internacional, por ejemplo +57…; solo se publican los datos de contacto cuando se activa la opción de abajo.</p><label class="publish-contact"><input type="checkbox" name="publicContactEnabled" ${h.publicContactEnabled?'checked':''}><span><b>Mostrar datos de contacto en el portal público</b><small>Revísalos antes de activarlo: los datos iniciales son de demostración.</small></span></label><div class="divider"></div><h2>Operación</h2><div class="settings-list"><div class="setting-row"><label for="hotel-currency">Moneda</label><select id="hotel-currency" name="currency" class="field"><option value="EUR" ${h.currency==='EUR'?'selected':''}>EUR · Euro</option><option value="COP" ${h.currency==='COP'?'selected':''}>COP · Peso colombiano</option><option value="USD" ${h.currency==='USD'?'selected':''}>USD · Dólar</option></select></div><div class="setting-row"><label for="hotel-checkInTime">Hora de check-in</label><input id="hotel-checkInTime" name="checkInTime" type="time" value="${esc(h.checkInTime||'15:00')}"></div><div class="setting-row"><label for="hotel-checkOutTime">Hora de check-out</label><input id="hotel-checkOutTime" name="checkOutTime" type="time" value="${esc(h.checkOutTime||'11:00')}"></div></div><div class="form-actions"><button class="button primary">Guardar configuración</button></div></form></section><section class="info-card"><h2>Áreas del producto</h2><p class="small-muted">Las seis áreas funcionales se conservan: configuración del hotel, habitaciones, huéspedes, servicios, reservas y solicitudes de huéspedes.</p><div class="divider"></div><h2>Persistencia y portal</h2><div class="help-callout">Los datos se guardan en <b>localStorage</b> de este navegador. El portal público muestra catálogo y disponibilidad de demostración; no hay conexión con PHP, SQL, una API ni Satia, y no se confirman reservas.</div><div class="divider"></div><h2>Restauración</h2><p class="small-muted">“Restaurar datos demo” vuelve a cargar el conjunto inicial en el navegador. No afecta archivos ni bases de datos.</p><button class="button secondary" data-action="reset-demo">Restaurar conjunto inicial</button></section></div>`;
}

function modalStart(title,subtitle,body,footer=''){const m=$('#modal');$('#modalContent').innerHTML=`<div class="modal-head"><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div><button class="icon-button close-modal" type="button" data-action="close-modal" aria-label="Cerrar">×</button></div><div class="modal-body">${body}</div><div class="modal-footer">${footer||'<span></span>'}<button class="button primary" type="submit">Guardar</button></div>`;m.showModal();}
function inputField(name,label,value='',type='text',attrs=''){return `<div class="form-field"><label for="f-${name}">${label}</label><input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${attrs}></div>`;}
function selectField(name,label,options,value=''){return `<div class="form-field"><label for="f-${name}">${label}</label><select id="f-${name}" name="${name}" required>${options.map(([v,l])=>`<option value="${esc(v)}" ${String(value)===String(v)?'selected':''}>${esc(l)}</option>`).join('')}</select></div>`;}
function newReservationModal(prefill={}){
 const activeRooms=state.rooms.filter(r=>r.active); const activeGuests=state.guests.filter(g=>g.active);
 const roomOptions=activeRooms.map(r=>[r.id,`${r.number} · ${r.category} · ${money(r.rate)}/noche`]);
 const guestOptions=activeGuests.map(g=>[g.id,g.name]);
 const selectedRoom=prefill.roomId||activeRooms.find(r=>!state.reservations.some(x=>x.roomId===r.id&&isBlocking(x.status)&&overlap(today(),addDays(today(),1),x.start,x.end)))?.id||roomOptions[0]?.[0]||''; const selectedGuest=prefill.guestId||guestOptions[0]?.[0]||'';
 const body=`<div id="formError"></div><div class="form-grid">${selectField('guestId','Huésped',guestOptions,selectedGuest)}${selectField('roomId','Habitación',roomOptions,selectedRoom)}${inputField('start','Check-in',prefill.start||today(),'date',`min="${today()}" required`)}${inputField('end','Check-out',prefill.end||addDays(today(),1),'date',`min="${today()}" required`)}${inputField('guests','Número de huéspedes',prefill.guests||1,'number','min="1" required')}${inputField('note','Nota interna',prefill.note||'','text','placeholder="Preferencias o detalles de llegada"')}</div><div class="summary-strip"><span>Las fechas se consideran como noches: <b>la salida no ocupa habitación</b>.</span></div>`;
 modalStart('Nueva reserva','Comprueba disponibilidad y capacidad antes de guardar.',body,`<button class="button secondary" type="button" data-action="check-availability">Comprobar disponibilidad</button>`);
 const form=$('#modalContent');form.dataset.form='reservation';
}
function newGuestModal(record){
 const g=record||{};const body=`<div id="formError"></div><div class="form-grid">${inputField('name','Nombre completo',g.name||'','text','required')}${inputField('email','Correo electrónico',g.email||'','email')}${inputField('phone','Teléfono',g.phone||'','tel')}${inputField('city','Ciudad',g.city||'','text')}</div>`;
 modalStart(record?'Editar huésped':'Nuevo huésped','Los datos quedan en el conjunto local de demostración.',body);$('#modalContent').dataset.form='guest';if(record)$('#modalContent').dataset.id=record.id;
}
function roomModal(record){
 const r=record||{};const categories=[...new Set(state.rooms.map(x=>x.category))];
 const body=`<div id="formError"></div><div class="form-grid">${inputField('number','Número de habitación',r.number||'','text','required')}${inputField('name','Nombre visible',r.name||'','text','required')}${selectField('category','Categoría',categories.map(x=>[x,x]),r.category||categories[0])}${inputField('capacity','Capacidad',r.capacity||2,'number','min="1" required')}${inputField('rate','Tarifa por noche',r.rate||0,'number','min="0" step="0.01" required')}${selectField('active','Estado',[['true','Activa'],['false','Inactiva']],String(r.active!==false))}<div class="form-field full"><label for="f-description">Descripción</label><textarea id="f-description" name="description">${esc(r.description||'')}</textarea></div></div>`;
 modalStart(record?'Editar habitación':'Añadir habitación','Las habitaciones son unidades físicas con número y capacidad.',body);$('#modalContent').dataset.form='room';if(record)$('#modalContent').dataset.id=record.id;
}
function serviceModal(record){
 const s=record||{};const body=`<div id="formError"></div><div class="form-grid">${inputField('name','Nombre del servicio',s.name||'','text','required')}${selectField('category','Categoría',[['Minibar','Minibar'],['Ropa de cama','Ropa de cama'],['Experiencia','Experiencia'],['Otro','Otro']],s.category||'Minibar')}${inputField('price','Precio',s.price||0,'number','min="0" step="0.01" required')}${selectField('active','Estado',[['true','Activo'],['false','Inactivo']],String(s.active!==false))}</div>`;
 modalStart(record?'Editar servicio':'Añadir servicio','Catálogo de servicios del hotel.',body);$('#modalContent').dataset.form='service';if(record)$('#modalContent').dataset.id=record.id;
}
function newRequestModal(){
 const guests=state.guests.filter(g=>g.active).map(g=>[g.id,g.name]);const categories=[...new Set(state.rooms.map(r=>r.category))];
 const body=`<div id="formError"></div><div class="form-grid">${selectField('guestId','Huésped',guests)}${selectField('roomCategory','Categoría solicitada',categories.map(x=>[x,x]))}${inputField('start','Check-in',today(),'date',`min="${today()}" required`)}${inputField('end','Check-out',today(),'date',`min="${today()}" required`)}${inputField('guests','Número de huéspedes',1,'number','min="1" required')}${selectField('channel','Canal',[['Formulario web','Formulario web'],['WhatsApp','WhatsApp'],['Teléfono','Teléfono'],['Recepción','Recepción']])}<div class="form-field full"><label for="f-note">Solicitud</label><textarea id="f-note" name="note" placeholder="Preferencias, preguntas o necesidades"></textarea></div></div>`;
 modalStart('Registrar solicitud','Añade una solicitud recibida por el hotel.',body);$('#modalContent').dataset.form='request';
}
function showError(message){const el=$('#formError');if(el)el.innerHTML=`<div class="modal-error">${esc(message)}</div>`;}
function checkAvailability(form){
 const fd=new FormData(form); const start=fd.get('start'),end=fd.get('end'),guests=Number(fd.get('guests')),roomId=fd.get('roomId'),rm=room(roomId);
 if(!start||!end||start>=end)return 'La salida debe ser posterior a la fecha de llegada.';
 if(start<today())return 'La fecha de llegada no puede ser anterior a hoy.';
 if(guests<1||guests>Number(rm.capacity))return `La capacidad máxima de esta habitación es ${rm.capacity} huésped${rm.capacity===1?'':'es'}.`;
 const conflict=state.reservations.some(r=>r.roomId===roomId&&isBlocking(r.status)&&overlap(start,end,r.start,r.end));
 return conflict?`La habitación ${rm.number} ya tiene una reserva o solicitud para esas fechas.`:'';
}
function handleSubmit(form){
 const fd=new FormData(form);const data=Object.fromEntries(fd.entries());
 if(form.dataset.form==='reservation'){
   const error=checkAvailability(form);if(error){showError(error);return;}
   const rm=room(data.roomId);const count=nights(data.start,data.end);const booking={id:`R-${new Date().getFullYear()}-${String(Math.floor(Math.random()*900)+100)}`,roomId:data.roomId,guestId:data.guestId,guests:Number(data.guests),start:data.start,end:data.end,status:'solicitud_pendiente',note:data.note||'',checkInAt:null,checkOutAt:null,estimatedTotal:rm.rate*count};
   state.reservations.push(booking);const reqId=form.dataset.requestId;if(reqId){const request=state.requests.find(x=>x.id===reqId);if(request)request.status='convertida';}persist(false);closeModal();toast('Reserva creada como pendiente');
 } else if(form.dataset.form==='guest'){
   if(!data.name.trim()){showError('Escribe el nombre del huésped.');return;}
   if(form.dataset.id){Object.assign(state.guests.find(g=>g.id===form.dataset.id),data);}else state.guests.push({id:id('guest'),...data,active:true});persist(false);closeModal();toast('Huésped guardado');
 } else if(form.dataset.form==='room'){
   const duplicate=state.rooms.some(r=>r.number===data.number&&r.id!==form.dataset.id);if(duplicate){showError('Ya existe una habitación con ese número.');return;}
   const record={...data,capacity:Number(data.capacity),rate:Number(data.rate),active:data.active==='true',color:'#648b72'};
   if(form.dataset.id)Object.assign(state.rooms.find(r=>r.id===form.dataset.id),record);else state.rooms.push({id:id('room'),...record});persist(false);closeModal();toast('Habitación guardada');
 } else if(form.dataset.form==='service'){
   const record={...data,price:Number(data.price),active:data.active==='true'};
   if(form.dataset.id)Object.assign(state.services.find(s=>s.id===form.dataset.id),record);else state.services.push({id:id('service'),...record});persist(false);closeModal();toast('Servicio guardado');
 } else if(form.dataset.form==='request'){
   if(data.start>=data.end){showError('La salida debe ser posterior a la llegada.');return;}
   state.requests.unshift({id:`SOL-${String(Date.now()).slice(-3)}`,guestId:data.guestId,roomCategory:data.roomCategory,guests:Number(data.guests),start:data.start,end:data.end,status:'nueva',channel:data.channel,createdAt:new Date().toISOString(),note:data.note});persist(false);closeModal();toast('Solicitud registrada');
 }
 render();
}
function closeModal(){const m=$('#modal');if(m.open)m.close();}
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2500);}
function changeReservation(idValue, action){
 const r=state.reservations.find(x=>x.id===idValue);if(!r)return;
 if(action==='confirm'){
   if(r.status!=='solicitud_pendiente')return;
   const conflict=state.reservations.some(x=>x.id!==r.id&&x.roomId===r.roomId&&isBlocking(x.status)&&overlap(r.start,r.end,x.start,x.end));if(conflict){toast('No se puede confirmar: la habitación tiene un cruce de fechas.');return;}
   r.status='confirmada';toast('Reserva confirmada');
 } else if(action==='checkin'){
   if(r.status!=='confirmada'||r.start>today())return;
   const now=new Date();const started=now.toISOString();r.status='check_in';r.checkInAt=started;toast('Check-in registrado');
 } else if(action==='checkout'){
   if(r.status!=='check_in')return;
   r.status='check_out';r.checkOutAt=new Date().toISOString();r.finalTotal=r.estimatedTotal||room(r.roomId).rate*nights(r.start,r.end);toast(`Check-out registrado · ${money(r.finalTotal)}`);
 } else if(action==='cancel'){
   if(!['solicitud_pendiente','confirmada'].includes(r.status))return;
   if(!confirm(`¿Cancelar la reserva ${r.id}?`))return;r.status='cancelada';toast('Reserva cancelada');
 }
 persist(false);render();
}
function convertRequest(requestId){
 const req=state.requests.find(r=>r.id===requestId);if(!req)return;
 const candidate=state.rooms.find(r=>r.active&&r.category===req.roomCategory&&r.capacity>=req.guests&&!state.reservations.some(x=>x.roomId===r.id&&isBlocking(x.status)&&overlap(req.start,req.end,x.start,x.end)));
 if(!candidate){toast('No hay una habitación disponible de esa categoría para las fechas.');return;}
 newReservationModal({guestId:req.guestId,roomId:candidate.id,start:req.start,end:req.end,guests:req.guests,note:`Solicitud ${req.id}: ${req.note||'sin notas'}`});
 $('#modalContent').dataset.requestId=req.id;
}
function bindPublic(){
 document.addEventListener('submit',event=>{
   if(event.target.id==='publicSearchForm'){
     event.preventDefault(); runPublicSearch(event.target);
     const end=event.target.elements.end;end.min=event.target.elements.start.value||addDays(today(),1);
   }
 });
 document.addEventListener('change',event=>{
   if(event.target.name==='start'&&event.target.form?.id==='publicSearchForm'){
     const end=event.target.form.elements.end;end.min=addDays(event.target.value||today(),1);
     if(end.value<end.min)end.value=end.min;
   }
 });
 document.addEventListener('click',event=>{
   const menu=event.target.closest('#publicMenuButton');
   if(menu){const nav=$('#publicNav');const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));return;}
   const navLink=event.target.closest('#publicNav a');
   if(navLink){$('#publicNav').classList.remove('open');$('#publicMenuButton').setAttribute('aria-expanded','false');return;}
   const image=event.target.closest('[data-gallery-src]');
   if(image){const dialog=$('#publicLightbox');$('#lightboxImage').src=image.dataset.gallerySrc;$('#lightboxImage').alt=image.dataset.galleryTitle||'';$('#lightboxCaption').textContent=image.dataset.galleryTitle||'';dialog.showModal();return;}
   if(event.target.closest('[data-action="close-lightbox"]'))$('#publicLightbox').close();
   if(event.target===$('#publicLightbox'))$('#publicLightbox').close();
 });
}
function bindGlobal(){
 document.addEventListener('click',event=>{
   const nav=event.target.closest('[data-page]');if(nav){event.preventDefault();currentPage=nav.dataset.page;searchTerm='';location.hash=currentPage;$('#sidebar').classList.remove('open');render();return;}
   const actionEl=event.target.closest('[data-action]');if(!actionEl)return;const action=actionEl.dataset.action;const itemId=actionEl.dataset.id;
   if(action==='new-reservation')newReservationModal();
   if(action==='new-guest')newGuestModal();
   if(action==='edit-guest')newGuestModal(state.guests.find(x=>x.id===itemId));
   if(action==='new-room')roomModal();
   if(action==='edit-room')roomModal(state.rooms.find(x=>x.id===itemId));
   if(action==='new-service')serviceModal();
   if(action==='edit-service')serviceModal(state.services.find(x=>x.id===itemId));
   if(action==='new-request')newRequestModal();
   if(action==='close-modal')closeModal();
   if(['confirm','checkin','checkout','cancel'].includes(action))changeReservation(itemId,action);
   if(action==='request-review'){const r=state.requests.find(x=>x.id===itemId);if(r&&r.status!=='convertida'){r.status=r.status==='en_revision'?'nueva':'en_revision';persist(false);render();toast('Estado de solicitud actualizado');}}
   if(action==='convert-request')convertRequest(itemId);
   if(action==='check-availability'){const form=$('#modalContent');const error=checkAvailability(form);showError(error||'Fechas disponibles y capacidad válida. Puedes guardar la solicitud.');if(!error){const el=$('#formError');el.innerHTML='<div class="help-callout">Fechas disponibles en este conjunto de demostración. Al guardar, la reserva queda pendiente de confirmación.</div>';}}
   if(action==='reset-demo'&&confirm('¿Restaurar el conjunto inicial? Se borrarán solo los cambios locales de esta aplicación.')){state={...structuredClone(seed),version:1};persist(false);currentPage='recepcion';location.hash=currentPage;render();toast('Conjunto demo restaurado');}
 });
 document.addEventListener('submit',event=>{
   if(event.target.id==='modalContent'){event.preventDefault();handleSubmit(event.target);}
   if(event.target.id==='hotelForm'){event.preventDefault();const fd=new FormData(event.target);for(const [k,v]of fd)if(k!=='publicContactEnabled')state.hotel[k]=v;state.hotel.publicContactEnabled=fd.has('publicContactEnabled');persist(false);render();toast('Configuración del hotel guardada');}
 });
 document.addEventListener('input',event=>{if(event.target.id==='searchInput'){searchTerm=event.target.value;const pos=event.target.selectionStart;render();const input=$('#searchInput');input?.focus();input?.setSelectionRange(pos,pos);}});
 document.addEventListener('change',event=>{
   if(event.target.id==='reservationFilter'){reservationFilter=event.target.value;render();}
   if(event.target.id==='roomFilter'){const mode=event.target.value;$$('.room-card').forEach((card,index)=>{const r=state.rooms[index];card.classList.toggle('hidden',mode==='active'&&!r.active||mode==='inactive'&&r.active);});}
   if(event.target.name==='roomId'&&$('#modalContent')?.dataset.form==='reservation'){const rm=room(event.target.value);const guests=$('#f-guests');if(guests){guests.max=rm.capacity;if(Number(guests.value)>rm.capacity)guests.value=rm.capacity;}}
 });
 $('#menuButton').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
 $('#modal').addEventListener('click',event=>{if(event.target===$('#modal'))closeModal();});
 window.addEventListener('hashchange',()=>{const next=location.hash.slice(1);if(NAV.some(x=>x.id===next)){currentPage=next;searchTerm='';render();}});
}
start().catch(error=>{$('#app').innerHTML=`<div class="empty-state"><b>No se pudo iniciar Hotel Pro Demo</b><p>${esc(error.message)}. Abre esta carpeta mediante un servidor web local para cargar el conjunto JSON.</p></div>`;});
