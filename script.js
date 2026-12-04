'use strict';
/* ====== Configuración ====== */
const CATS=['Pantalón','Remera','Camisa','Vestido','Pollera','Campera','Abrigo','Calzado','Accesorio','Otro'];
const SLOT={Remera:'top',Camisa:'top','Pantalón':'bottom',Pollera:'bottom',Vestido:'dress',Campera:'outer',Abrigo:'outer',Calzado:'shoes',Accesorio:'acc'};
const ZONAS={Cabeza:'acc_head',Cara:'acc_face',Cuello:'acc_neck',Cintura:'acc_waist','Mano o brazo':'acc_hand'};
const slotOf=i=>i.categoria==='Accesorio'?(ZONAS[i.uso]||'acc_hand'):SLOT[i.categoria];
const SEAS=['Todo el año','Verano','Otoño','Invierno','Primavera'];
const STY=['Casual','Elegante','Deportivo','Formal','Urbano','Noche','Oficina'];
const FIT=['Regular','Ajustado','Holgado','Oversize'];
const OCC=[...STY,'Verano','Invierno'];
const BODY={alto:156,busto:85,cintura:65,cadera:90}; // medidas de referencia (cm) para el maniquí

/* ====== Conexión con Google ======
   Pegá acá la URL de tu aplicación web de Apps Script (termina en /exec).
   Si la dejás vacía, la app guarda solo en este navegador. */
const CONFIG={API_URL:'https://script.google.com/macros/s/AKfycbxEDBViLcdETaTj-aR4pFIA5evcywRsyHNAXMzWDNTKIKEpQig4jLyVOqHAkjBxFuXx/exec'};
const remote=()=>!!CONFIG.API_URL;
function clave(reset){
  if(reset)localStorage.removeItem('vestidor_clave');
  let k=localStorage.getItem('vestidor_clave');
  if(!k){k=(prompt('Ingresá tu clave del vestidor (la que te mostró Apps Script)')||'').trim();if(k)localStorage.setItem('vestidor_clave',k)}
  return k;
}
async function call(action,data){
  const r=await fetch(CONFIG.API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key:clave(),action,...data})});
  const j=await r.json();
  if(!j.ok){if(j.error==='Clave incorrecta')clave(true);throw new Error(j.error||'Error de conexión')}
  return j;
}
const snap={items:{},favs:{}};
const DB={
  async load(){
    if(!remote()){try{return JSON.parse(localStorage.getItem('vestidor'))||{items:[],favs:[]}}catch{return{items:[],favs:[]}}}
    const j=await call('list');
    snap.items={};snap.favs={};
    j.items.forEach(i=>snap.items[i.id]=JSON.stringify(i));j.favs.forEach(f=>snap.favs[f.id]=JSON.stringify(f));
    return{items:j.items,favs:j.favs};
  },
  async save(d){
    if(!remote()){localStorage.setItem('vestidor',JSON.stringify(d));return}
    for(const it of d.items)if(snap.items[it.id]!==JSON.stringify(it)){const j=await call('saveItem',{item:it});it.foto=j.foto;snap.items[it.id]=JSON.stringify(it)}
    for(const f of d.favs)if(snap.favs[f.id]!==JSON.stringify(f)){await call('saveFav',{fav:f});snap.favs[f.id]=JSON.stringify(f)}
    for(const id of Object.keys(snap.favs))if(!d.favs.some(f=>f.id===id)){await call('deleteFav',{id});delete snap.favs[id]}
    for(const id of Object.keys(snap.items))if(!d.items.some(i=>i.id===id)){await call('deleteItem',{id});delete snap.items[id]}
  }
};
let loadFailed=false,queue=Promise.resolve();
let S={items:[],favs:[]}, cur={}, editFav=null, armCat='Remera', editId=null, photo='', history=[];
const $=s=>document.querySelector(s), esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const byId=id=>S.items.find(i=>i.id===id);
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2200)};
async function persist(msg){
  if(loadFailed){toast('No hay conexión con Google. Recargá la página antes de guardar.');return false}
  try{if(remote())toast('Guardando…');queue=queue.catch(()=>{}).then(()=>DB.save(S));await queue;if(msg)toast(remote()?msg+' (sincronizado)':msg);return true}
  catch(e){toast('No se pudo guardar: '+(e.message||'error de conexión'));return false}
}

/* ====== Maniquí SVG ====== */
function mannequin(sel){
  const k=3.1, W=c=>c/Math.PI*k*1.15, cx=100, b=W(BODY.busto)/2, w=W(BODY.cintura)/2, h=W(BODY.cadera)/2;
  const skin='#d9cfc3';
  const body=`<circle cx="${cx}" cy="42" r="23" fill="${skin}"/><rect x="${cx-8}" y="62" width="16" height="22" fill="${skin}"/>
  <path fill="${skin}" d="M${cx-b-12} 96 Q${cx} 80 ${cx+b+12} 96 L${cx+b} 160 Q${cx+w} 190 ${cx+w} 215 Q${cx+h+2} 245 ${cx+h} 268 L${cx+h-6} 470 L${cx+6} 470 L${cx} 300 L${cx-6} 470 L${cx-h+6} 470 L${cx-h} 268 Q${cx-w-2} 245 ${cx-w} 215 Q${cx-w} 190 ${cx-b} 160Z"/>
  <path fill="${skin}" d="M${cx-b-12} 96 L${cx-b-26} 250 L${cx-b-14} 252 L${cx-b+2} 130Z M${cx+b+12} 96 L${cx+b+26} 250 L${cx+b+14} 252 L${cx+b-2} 130Z"/>`;
  const L={bottom:[cx-h-6,205,2*h+12,270],top:[cx-b-26,90,2*b+52,160],dress:[cx-b-22,90,2*b+44,300],outer:[cx-b-36,86,2*b+72,200],shoes:[cx-h-6,458,2*h+12,48],acc:[cx+b+10,238,40,40],acc_hand:[cx+b+10,238,40,40],acc_head:[cx-32,6,64,40],acc_face:[cx-20,34,40,20],acc_neck:[cx-18,62,36,30],acc_waist:[cx-w-6,206,2*w+12,22]};
  const order=sel.dress?['dress','outer','shoes','acc_waist','acc','acc_hand','acc_neck','acc_face','acc_head']:['bottom','top','outer','shoes','acc_waist','acc','acc_hand','acc_neck','acc_face','acc_head'];
  const img=order.map(s=>{const it=byId(sel[s]);if(!it||!L[s])return'';const[x,y,ww,hh]=L[s];return`<image href="${it.foto}" xlink:href="${it.foto}" x="${x}" y="${y}" width="${ww}" height="${hh}" preserveAspectRatio="xMidYMid meet"/>`}).join('');
  return`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 200 515" role="img" aria-label="Maniquí con el outfit">${body}${img}</svg>`;
}

/* ====== Navegación ====== */
function go(v){
  document.querySelectorAll('.view').forEach(e=>e.classList.toggle('on',e.id===v));
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  if(v==='home')renderHome();if(v==='ropa')renderGrid();if(v==='armar')renderArmar();if(v==='favs')renderFavs();
  scrollTo(0,0);
}
$('#nav').onclick=e=>{if(e.target.dataset.v)go(e.target.dataset.v)};
const opts=(a,first)=>(first?`<option value="">${first}</option>`:'')+a.map(x=>`<option>${esc(x)}</option>`).join('');

/* ====== Inicio ====== */
function renderHome(){
  const n=c=>S.items.filter(i=>i.categoria===c).length;
  const main=['Pantalón','Remera','Camisa','Vestido','Pollera','Campera','Abrigo','Calzado','Accesorio'];
  const otras=S.items.filter(i=>!main.includes(i.categoria)).length;
  $('#stats').innerHTML=`<div class="stat total"><b>${S.items.length}</b>prendas en total</div>`+main.map(c=>`<div class="stat"><b>${n(c)}</b>${c==='Pantalón'?'Pantalones':c==='Remera'?'Remeras':c==='Camisa'?'Camisas':c==='Vestido'?'Vestidos':c==='Pollera'?'Faldas':c==='Campera'?'Camperas':c==='Abrigo'?'Abrigos':c==='Calzado'?'Calzado':'Accesorios'}</div>`).join('')+`<div class="stat"><b>${otras}</b>Otras</div>`;
  const mx=Math.max(1,...CATS.map(n));
  $('#bars').innerHTML=CATS.map(c=>`<div class="barrow"><span>${c}</span><i style="width:${n(c)/mx*100}%"></i><b>${n(c)}</b></div>`).join('');
  const r=[...S.items].sort((a,b)=>b.fecha.localeCompare(a.fecha)).slice(0,8);
  $('#recent').innerHTML=r.length?r.map(i=>`<div class="card"><img src="${i.foto}" alt=""><div class="in">${esc(i.nombre)}</div></div>`).join(''):'<p class="empty">Todavía no cargaste prendas. Tocá “+ Agregar prenda” para empezar.</p>';
}

/* ====== Mi ropa ====== */
function fillFilters(){
  const cols=[...new Set(S.items.map(i=>i.color.trim().toLowerCase()))].sort();
  const keep=['fCat','fCol','fSea','fSty'].map(id=>$('#'+id).value);
  $('#fCat').innerHTML=opts(CATS,'Categoría');$('#fCol').innerHTML=opts(cols,'Color');$('#fSea').innerHTML=opts(SEAS,'Temporada');$('#fSty').innerHTML=opts(STY,'Estilo');
  ['fCat','fCol','fSea','fSty'].forEach((id,i)=>$('#'+id).value=keep[i]);
}
function renderGrid(){
  fillFilters();
  const q=$('#q').value.trim().toLowerCase(),f={categoria:$('#fCat').value,color:$('#fCol').value,temporada:$('#fSea').value,estilo:$('#fSty').value};
  let l=S.items.filter(i=>i.nombre.toLowerCase().includes(q)&&(!f.categoria||i.categoria===f.categoria)&&(!f.color||i.color.trim().toLowerCase()===f.color)&&(!f.temporada||i.temporada===f.temporada)&&(!f.estilo||i.estilo===f.estilo));
  l.sort((a,b)=>$('#sort').value==='new'?b.fecha.localeCompare(a.fecha):a.fecha.localeCompare(b.fecha));
  $('#grid').innerHTML=l.length?l.map(i=>`<article class="card"><img src="${i.foto}" alt="${esc(i.nombre)}"><div class="in"><h3>${esc(i.nombre)}</h3><small>${esc(i.categoria)}${i.subcategoria?' · '+esc(i.subcategoria):''}<br>${esc(i.color)} · ${esc(i.temporada)} · ${esc(i.estilo)}</small></div><div class="row"><button class="btn ghost sm" data-e="${i.id}">Editar</button><button class="btn ghost sm" data-d="${i.id}">Eliminar</button></div></article>`).join(''):'<p class="empty">No hay prendas que coincidan.</p>';
}
['q','fCat','fCol','fSea','fSty','sort'].forEach(id=>$('#'+id).addEventListener('input',renderGrid));
$('#grid').onclick=async e=>{
  const d=e.target.dataset.d,ed=e.target.dataset.e;
  if(ed)openForm(byId(ed));
  if(d&&confirm('¿Eliminar esta prenda? También se quitará de tus outfits guardados.')){
    S.items=S.items.filter(i=>i.id!==d);
    S.favs.forEach(f=>Object.keys(f.sel).forEach(k=>{if(f.sel[k]===d)delete f.sel[k]}));
    await persist('Prenda eliminada');renderGrid();
  }
};

/* ====== Formulario ====== */
function openForm(it){
  editId=it?.id||null;photo=it?.foto||'';$('#file').value='';
  $('#dlgT').textContent=it?'Editar prenda':'Agregar prenda';
  $('#categoria').innerHTML=opts(CATS);$('#uso').innerHTML=opts(Object.keys(ZONAS));$('#temporada').innerHTML=opts(SEAS);$('#estilo').innerHTML=opts(STY);$('#calce').innerHTML=opts(FIT);
  ['nombre','categoria','subcategoria','color','estampado','temporada','estilo','calce','descripcion','uso'].forEach(k=>$('#'+k).value=it?.[k]??($('#'+k).tagName==='SELECT'?$('#'+k).options[0].value:''));
  $('#prev').hidden=!photo;$('#prev').src=photo;$('#prevTxt').hidden=!!photo;
  toggleUso();$('#dlg').showModal();
}
const toggleUso=()=>{$('#usoBox').hidden=$('#categoria').value!=='Accesorio'};$('#categoria').onchange=toggleUso;
$('#add').onclick=()=>openForm();$('#cancel').onclick=()=>$('#dlg').close();
$('#file').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{
    const m=700,s=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');
    c.width=im.width*s;c.height=im.height*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    photo=c.toDataURL('image/jpeg',.75);$('#prev').src=photo;$('#prev').hidden=false;$('#prevTxt').hidden=true;
  };im.onerror=()=>toast('No se pudo leer esa imagen');im.src=r.result};r.readAsDataURL(f);
};
$('#form').onsubmit=async e=>{
  e.preventDefault();
  if(!photo){toast('Subí una foto de la prenda');return}
  const o={foto:photo};['nombre','categoria','subcategoria','color','estampado','temporada','estilo','calce','descripcion'].forEach(k=>o[k]=$('#'+k).value.trim());o.uso=o.categoria==='Accesorio'?$('#uso').value:'';
  if(editId)Object.assign(byId(editId),o);
  else S.items.push({id:'p'+Date.now().toString(36),fecha:new Date().toISOString(),...o});
  await persist(editId?'Cambios guardados':'Prenda agregada');
  $('#dlg').close();renderGrid();renderHome();
};

/* ====== Outfits automáticos ====== */
const ADJ=['Suave','Clásico','Con onda','Del día','Sin esfuerzo','De ciudad','Pulido','Relajado'];
const pick=a=>a[Math.floor(Math.random()*a.length)];
const inCat=(cats,pool)=>pool.filter(i=>cats.includes(i.categoria));
function build(occ){
  let pool=S.items.filter(i=>STY.includes(occ)?i.estilo===occ:(i.temporada===occ||i.temporada==='Todo el año'));
  const slot=s=>pool.filter(i=>slotOf(i)===s), all=s=>S.items.filter(i=>slotOf(i)===s);
  const g=s=>slot(s).length?slot(s):all(s);
  const o={},dr=g('dress'),tp=g('top'),bt=g('bottom');
  if(dr.length&&(!tp.length||!bt.length||Math.random()<.4))o.dress=pick(dr).id;
  else if(tp.length&&bt.length){o.top=pick(tp).id;o.bottom=pick(bt).id}
  else return null;
  const ou=g('outer'),sh=g('shoes'),A=S.items.filter(i=>i.categoria==='Accesorio'),AP=A.filter(i=>pool.includes(i)),ac=AP.length?AP:A;
  if(ou.length&&(occ==='Invierno'||Math.random()<.3))o.outer=pick(ou).id;
  if(sh.length)o.shoes=pick(sh).id;
  if(ac.length&&Math.random()<.8){const a1=pick(ac);o[slotOf(a1)]=a1.id;const r=ac.filter(i=>slotOf(i)!==slotOf(a1));if(r.length&&Math.random()<.5){const a2=pick(r);o[slotOf(a2)]=a2.id}}
  return o;
}
const sig=o=>Object.keys(o).sort().map(k=>k+o[k]).join('|');
const partsList=sel=>'<ul class="parts">'+Object.values(sel).map(id=>byId(id)).filter(Boolean).map(i=>`<li>${esc(i.nombre)} <small class="muted">(${esc(i.categoria)})</small></li>`).join('')+'</ul>';
function describe(sel,occ){
  const nm=s=>byId(sel[s])?.nombre,p=[];
  p.push(sel.dress?`${nm('dress')}`:`${nm('top')} con ${nm('bottom')}`);
  if(sel.outer)p.push('sumá '+nm('outer'));
  const ac=Object.keys(sel).filter(k=>k.startsWith('acc')).map(k=>nm(k)).filter(Boolean);const ext=[sel.shoes&&`calzado: ${nm('shoes')}`,ac.length&&`accesorios: ${ac.join(', ')}`].filter(Boolean);
  return{name:`${occ} ${pick(ADJ).toLowerCase()}`,text:p.join(', ')+'.',ext:ext.join(' · ')};
}
$('#gen').onclick=()=>{
  if(S.items.length<2){toast('Cargá algunas prendas para que el estilista pueda combinarlas');return}
  const occ=$('#occ').value;let o=null;
  for(let t=0;t<20;t++){const c=build(occ);if(!c)break;o=c;if(!history.includes(sig(c)))break}
  if(!o){$('#genOut').innerHTML='<p class="empty">Para armar outfits necesito al menos una parte de arriba y una de abajo, o un vestido.</p>';return}
  history.push(sig(o));if(history.length>30)history.shift();
  const d=describe(o,occ),id='g'+Date.now();
  const el=document.createElement('article');el.className='ocard';el.dataset.sel=JSON.stringify(o);el.dataset.name=d.name;
  el.innerHTML=`${mannequin(o)}<h3>${esc(d.name)}</h3><p>${esc(d.text)}</p><p class="muted">Ocasión: ${esc(occ)}${d.ext?'<br>Sugerido — '+esc(d.ext):''}</p><div class="row"><button class="btn sm" data-fav>Guardar favorito</button><button class="btn ghost sm" data-use>Ajustar en el armador</button></div>`;
  $('#genOut').prepend(el);
  const e=$('#genOut .empty');if(e)e.remove();
};
$('#genOut').onclick=async e=>{
  const c=e.target.closest('.ocard');if(!c)return;const sel=JSON.parse(c.dataset.sel);
  if(e.target.dataset.fav!==undefined){S.favs.push({id:'f'+Date.now().toString(36),nombre:c.dataset.name,sel,fecha:new Date().toISOString()});await persist('Outfit guardado en favoritos');e.target.disabled=true}
  if(e.target.dataset.use!==undefined){cur=sel;editFav=null;go('armar')}
};

/* ====== Armá tu outfit ====== */
function wear(it){
  const s=slotOf(it);if(!s)return;
  if(cur[s]===it.id){delete cur[s];toast(it.nombre+' quitada');return}
  if(s==='dress'){delete cur.top;delete cur.bottom}
  if((s==='top'||s==='bottom'))delete cur.dress;
  cur[s]=it.id;toast(it.nombre+' puesta');
}
function renderArmar(){
  if(!S.items.some(i=>i.categoria===armCat)){const f=CATS.find(c=>SLOT[c]&&S.items.some(i=>i.categoria===c));if(f)armCat=f}
  $('#stageSvg').innerHTML=mannequin(cur);
  $('#catTabs').innerHTML=CATS.filter(c=>SLOT[c]).map(c=>`<button class="${c===armCat?'on':''}" data-c="${c}">${c}</button>`).join('');
  const l=S.items.filter(i=>i.categoria===armCat);
  $('#catItems').innerHTML=l.length?l.map(i=>`<div class="card ${Object.values(cur).includes(i.id)?'sel':''}" data-i="${i.id}"><img src="${i.foto}" alt="${esc(i.nombre)}"><div class="in">${esc(i.nombre)}${i.categoria==='Accesorio'?`<br><small class="muted">${esc(i.uso||'Mano o brazo')}</small>`:''}</div></div>`).join(''):`<p class="empty">No tenés prendas en ${armCat}.</p>`;
  const pu=Object.values(cur).map(id=>byId(id)?.nombre).filter(Boolean);$('#editNote').textContent=(editFav?`Editando “${S.favs.find(f=>f.id===editFav)?.nombre||''}”. `:'')+(pu.length?'Puesto: '+pu.join(', '):'Tocá una prenda para ponérsela.');
}
$('#catTabs').onclick=e=>{if(e.target.dataset.c){armCat=e.target.dataset.c;renderArmar()}};
$('#catItems').onclick=e=>{const c=e.target.closest('[data-i]');if(c){wear(byId(c.dataset.i));renderArmar()}};
$('#clear').onclick=()=>{cur={};editFav=null;renderArmar()};
$('#saveFav').onclick=async()=>{
  if(!Object.keys(cur).length){toast('Elegí al menos una prenda');return}
  const ex=S.favs.find(f=>f.id===editFav);
  const nombre=prompt('Nombre del outfit',ex?.nombre||'Mi outfit');if(!nombre)return;
  if(ex){ex.nombre=nombre;ex.sel={...cur}}else S.favs.push({id:'f'+Date.now().toString(36),nombre,sel:{...cur},fecha:new Date().toISOString()});
  await persist('Outfit guardado en favoritos');editFav=null;renderArmar();
};

/* ====== Favoritos ====== */
function renderFavs(){
  $('#favGrid').innerHTML=S.favs.length?S.favs.map(f=>`<article class="ocard">${mannequin(f.sel)}<h3>${esc(f.nombre)}</h3>${partsList(f.sel)}<div class="row"><button class="btn sm" data-u="${f.id}">Volver a usar</button><button class="btn ghost sm" data-ed="${f.id}">Editar</button><button class="btn ghost sm" data-x="${f.id}">Eliminar</button></div></article>`).join(''):'<p class="empty">Todavía no guardaste outfits favoritos.</p>';
}
$('#favGrid').onclick=async e=>{
  const{u,ed,x}=e.target.dataset;
  if(u||ed){const f=S.favs.find(f=>f.id===(u||ed));cur={...f.sel};editFav=ed||null;go('armar')}
  if(x&&confirm('¿Eliminar este outfit?')){S.favs=S.favs.filter(f=>f.id!==x);await persist('Outfit eliminado');renderFavs()}
};

/* ====== Inicio de la app ====== */
(async()=>{
  try{if(remote())toast('Cargando tu vestidor…');S=await DB.load()}catch(e){loadFailed=true;toast('No se pudo conectar con Google: '+(e.message||'error'))}
  $('#occ').innerHTML=opts(OCC);
  renderHome();
})();
window.VESTIDOR_OK=true;
