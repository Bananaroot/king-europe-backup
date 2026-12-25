/* KING GitHub SYNC - VERSIONE DI PROVA. Non inserire token nel file pubblico. */
(()=>{'use strict';
const KEY='king_europe_manager_EMERGENZA_2026_v1';
const CFG='king_sync_cfg_v1',Q='king_sync_queue_v1',LAST='king_sync_last_v1';
const REMOTE='king-sync-test/archivio-sync.json';
const SYNC_LOG='king_sync_last_confirmed_v2';
const writeLog=(kind,detail)=>{try{store(SYNC_LOG,{kind,detail,at:new Date().toISOString()})}catch(e){}};

const $=s=>document.querySelector(s);
const clone=x=>JSON.parse(JSON.stringify(x));
const store=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const cfg=()=>Object.assign({owner:'Bananaroot',repo:'king-sync-test',branch:'main',enabled:true},read(CFG,{}));
const token=()=>sessionStorage.getItem('KING_SYNC_TOKEN')||'';
// Credenziali di prova: cifratura in IndexedDB, chiave non esportabile.
// ATTENZIONE: uno script ostile eseguito sullo stesso origin potrebbe comunque usare la chiave.
const VAULT_DB='king_sync_device_credentials_v1', VAULT_KEY='github';
function openVault(){return new Promise((resolve,reject)=>{if(!('indexedDB' in window))return reject(Error('Memoria protetta non disponibile'));const req=indexedDB.open(VAULT_DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('secrets'))req.result.createObjectStore('secrets')};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('IndexedDB'))})}
async function vaultOperation(mode,value){const db=await openVault();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('secrets',mode==='read'?'readonly':'readwrite'),os=tx.objectStore('secrets');const r=mode==='read'?os.get(VAULT_KEY):mode==='delete'?os.delete(VAULT_KEY):os.put(value,VAULT_KEY);let result;r.onsuccess=()=>{result=r.result};r.onerror=()=>reject(r.error||Error('Archivio credenziali'));tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error||Error('Archivio credenziali'));tx.onabort=()=>reject(tx.error||Error('Operazione interrotta'));})}finally{db.close()}}
async function rememberToken(t){if(!crypto?.subtle)throw Error('Cifratura non supportata');const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(t));await vaultOperation('write',{key,iv:Array.from(iv),data:Array.from(new Uint8Array(ct)),savedAt:new Date().toISOString()});const saved=await vaultOperation('read');if(!saved?.key||!saved?.iv||!saved?.data)throw Error('Token non conservato nella memoria del dispositivo');const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(saved.iv)},saved.key,new Uint8Array(saved.data));if(new TextDecoder().decode(plain)!==t)throw Error('Verifica token non riuscita');}
async function restoreToken(){const v=await vaultOperation('read');if(!v)return false;if(!v.key||!v.iv||!v.data)throw Error('Autorizzazione non valida');const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(v.iv)},v.key,new Uint8Array(v.data));const t=new TextDecoder().decode(raw);if(!t)throw Error('Token salvato vuoto');sessionStorage.setItem('KING_SYNC_TOKEN',t);return true}
async function forgetToken(){sessionStorage.removeItem('KING_SYNC_TOKEN');await vaultOperation('delete')}

const authNote=t=>{const el=$('#king-sync-auth-note');if(el)el.textContent=t;};
const st=(t,bad)=>{const el=$('#king-sync-status');if(el){el.textContent=t;el.style.color=bad?'#b91c1c':'#166534'}};
const auth=()=>{if(!token())throw Error('Token mancante: inseriscilo nel riquadro SYNC.');return {'Authorization':'Bearer '+token(),'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}};
const api=()=>{const c=cfg();if(c.repo==='king-europe-backup')throw Error('Non usare il repository pubblico per dati privati');return `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${REMOTE}?ref=${encodeURIComponent(c.branch)}`};
const b64=s=>{let b='';for(const x of new TextEncoder().encode(s))b+=String.fromCharCode(x);return btoa(b)};
const un64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
const id=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
async function remoteRead(){const r=await fetch(api(),{headers:auth(),cache:'no-store'});if(r.status===404)return{sha:null,doc:null};if(!r.ok)throw Error('GitHub lettura HTTP '+r.status);const j=await r.json();let encoded=j.content;
if(!encoded){const c=cfg();const blob=await fetch(`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/git/blobs/${encodeURIComponent(j.sha)}`,{headers:auth(),cache:'no-store'});if(!blob.ok)throw Error('GitHub Blob HTTP '+blob.status);const bj=await blob.json();encoded=bj.content;}
if(!encoded)throw Error('GitHub non ha restituito i dati del JSON');const doc=JSON.parse(un64(encoded));if(!doc||!doc.base||!Array.isArray(doc.events))throw Error('Archivio remoto non compatibile');return{sha:j.sha,doc}}
async function remoteWrite(sha,doc){const c=cfg(),url=api().split('?')[0];const b={message:'KING SYNC: operazioni magazzino',content:b64(JSON.stringify(doc)),branch:c.branch};if(sha)b.sha=sha;const r=await fetch(url,{method:'PUT',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify(b)});if(!r.ok)throw Error('GitHub scrittura HTTP '+r.status+' '+(await r.text()).slice(0,130));}
function local(){return read(KEY,null)}
const listKeys=new Set(['stock','orders','products','accounts','tasks','boxes','ideas','strategicStock']);
// Foto catalogo nel campo catalogPhotos del JSON privato; nessun base64 nel log vendite.
const snapshot=data=>{
 const d=clone(data);
 function shrink(o){if(!o||typeof o!=='object')return;
   if(Array.isArray(o)){o.forEach(shrink);return}
   for(const k of Object.keys(o)){
     if(typeof o[k]==='string'&&/^data:image\//i.test(o[k]))delete o[k];
     else shrink(o[k]);
   }
 }
 shrink(d);for(const field of ['products','stock'])for(const row of Array.isArray(d?.[field])?d[field]:[]){delete row.imageUrl;}return d;
};
const noImg=o=>snapshot(o);
// Diario append-only: unione per sezione e ID, anche per vecchi commenti senza ID.
// Il primo archivio prevale solo per un eventuale ID identico. Nessuna modifica agli ordini.
function mergeSectionComments(...sources){
 const sections=new Map();
 for(const source of sources){
  if(!source||typeof source!=='object'||Array.isArray(source))continue;
  for(const [section,entries] of Object.entries(source)){
   if(!Array.isArray(entries))continue;
   if(!sections.has(section))sections.set(section,new Map());
   const rows=sections.get(section);
   for(const entry of entries){
    if(!entry||typeof entry!=='object'||Array.isArray(entry))continue;
    const key=entry.id!=null&&String(entry.id)!==''?'id:'+String(entry.id):'legacy:'+JSON.stringify([entry.date,entry.author,entry.text]);
    if(!rows.has(key))rows.set(key,clone(entry));
   }
  }
 }
 const cmp=(a,b)=>a<b?-1:a>b?1:0;
 return Object.fromEntries([...sections].filter(([,rows])=>rows.size).sort(([a],[b])=>cmp(a,b)).map(([section,rows])=>[section,[...rows].sort(([ka,a],[kb,b])=>(Date.parse(a.date)||0)-(Date.parse(b.date)||0)||cmp(ka,kb)).map(([,entry])=>entry)]));
}
// Gli ordini vengono uniti per ID. La base aggiornata prevale sulle vecchie quantita'.
const catalogSkuKey=row=>String(row?.catalogSku||row?.sku||'').trim().toLowerCase();
const catalogNameKey=row=>String(row?.name||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const catalogId=row=>row?.id!=null&&String(row.id).trim()!==''?String(row.id):'';
function mergeCatalog(current,incoming,updateOrders=false){
 if(!current)return {data:overlayPhotos(snapshot(incoming),catalogPhotos(incoming)),added:(incoming.orders||[]).length};
 const d=clone(current);
 d.orders=Array.isArray(d.orders)?d.orders:[];
 const orderIds=new Map(d.orders.filter(o=>catalogId(o)).map(o=>[catalogId(o),d.orders.indexOf(o)]));
 let added=0;
 for(const o of (incoming.orders||[]))if(catalogId(o)){
   const key=catalogId(o),at=orderIds.get(key);
   if(at===undefined){orderIds.set(key,d.orders.length);d.orders.push(clone(o));added++}
   else if(updateOrders===true||updateOrders instanceof Set&&updateOrders.has(key))d.orders[at]=clone(o);
 }
 for(const field of ['stock','products']){
   const existing=d[field]||[];
   const byId=new Map(existing.filter(catalogId).map(o=>[catalogId(o),existing.indexOf(o)]));
   const remoteRows=incoming[field]||[];
   const remoteIds=new Set(remoteRows.map(catalogId).filter(Boolean));
   for(const item of remoteRows){
     const key=catalogId(item),code=catalogSkuKey(item);
     let i=key?byId.get(key):undefined;
     // Uno SKU vuoto NON identifica niente. Righe stock di scatole diverse restano distinte.
     if(i===undefined&&code&&remoteRows.filter(x=>catalogSkuKey(x)===code).length===1){
       const hits=existing.map((x,j)=>[x,j]).filter(([x])=>catalogSkuKey(x)===code&&!remoteIds.has(catalogId(x))&&(field==='products'||String(x.boxId||'')===String(item.boxId||'')));
       if(hits.length===1)i=hits[0][1];
     }
     if(i===undefined){const safe=snapshot(item);if(photoValue(item.imageUrl)!==null)safe.imageUrl=item.imageUrl;existing.push(safe);if(safe.id)byId.set(String(safe.id),existing.length-1)}
     else {const old=existing[i];const pic=old.imageUrl;existing[i]={...old,...snapshot(item)};if(pic&&photoValue(pic)!==null)existing[i].imageUrl=pic;if(key)byId.set(key,i)}
   }
   d[field]=existing;
 }
 if(current.sectionComments||incoming.sectionComments)d.sectionComments=mergeSectionComments(incoming.sectionComments,current.sectionComments);
 for(const k of Object.keys(incoming))if(!(k in d))d[k]=snapshot(incoming[k]);
 return {data:d,added};
}
async function persistState(d,guard){return await persistSmart(d,guard)}

// Backup ampio e privato del browser. IndexedDB non ha il piccolo limite di localStorage.
const DATA_DB='king_sync_full_store_v2';
function dataDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DATA_DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('data'))r.result.createObjectStore('data')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function putLarge(d){const database=await dataDB();try{await new Promise((res,rej)=>{const tx=database.transaction('data','readwrite');const os=tx.objectStore('data'),req=os.get('full');req.onsuccess=()=>{try{os.put(preserveLocalPhotos(d,req.result),'full')}catch(e){try{tx.abort()}catch{}rej(e)}};req.onerror=()=>rej(req.error);tx.oncomplete=res;tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)})}finally{database.close()}}
async function getLarge(){const database=await dataDB();try{return await new Promise((res,rej)=>{const tx=database.transaction('data','readonly');const q=tx.objectStore('data').get('full');q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error)})}finally{database.close()}}
function currentState(){try{return typeof db==='object'&&db&&Array.isArray(db.orders)?db:local()}catch{return local()}}
async function persistSmart(d,guard){
 // Scrivere PRIMA nella memoria grande; nessuna operazione rischia di distruggere la vecchia copia.
 await putLarge(d);
 if(guard&&!guard())return false;
 try{store(KEY,d)}catch(e){
  // Ultima risorsa: conservare il magazzino leggero nel vecchio formato e le foto in IndexedDB.
  if(!/quota|storage/i.test(String(e))&&e?.name!=='QuotaExceededError')throw e;
  try{store(KEY,snapshot(d))}catch(ex){throw Error('Archivio IndexedDB salvato, ma spazio locale insufficiente anche per il JSON leggero: '+ex.message)}
 }
 // la baseline ha SOLO metadati, mai foto: aggiornarla dopo il salvataggio.
 const compact=snapshot(d);try{store(LAST,compact)}catch(e){console.warn('Baseline temporaneamente non salvata',e)}
 last=compact;
 try{if(typeof db==='object'){db=clone(d); if(typeof render==='function')render()}}catch(e){console.warn('KING rendering',e)}
 return true;
}
async function restoreLarge(){
 try{
  const saved=await getLarge(),raw=local();
  if(!saved)return;
  const result=raw?preserveLocalPhotos(raw,saved):saved;
  if(!raw){try{store(KEY,result)}catch(e){store(KEY,snapshot(result))}}
  if(sig(result)!==sig(saved))await putLarge(result);
  if(typeof db==='object'){db=clone(result);if(typeof render==='function')render()}
 }catch(e){st('⚠️ Archivio locale: '+e.message,true)}
}

const sig=o=>JSON.stringify(o);
/* KING FOTO: miniature di catalogo nel medesimo JSON privato. Coda in IndexedDB,
   nessuna immagine nel log delle vendite, nessun token nell'archivio. */
const PHOTO_STATE='catalog-photos-sync-v1';
const PHOTO_FIELDS=['products','stock'];
const photoKey=(field,row)=>row?.id!=null&&String(row.id)!==''?field+':'+String(row.id):'';
function photoValue(value){
 if(value==='')return '';
 if(typeof value!=='string')return null;
 if(/^data:image\/(?:jpeg|jpg|webp|png);base64,[A-Za-z0-9+/=]+$/i.test(value)&&value.length<=200000)return value;
 if(/^https:\/\//i.test(value)&&value.length<=4000)return value;
 return null;
}
function catalogPhotos(data){
 const out=Object.create(null);
 for(const field of PHOTO_FIELDS)for(const row of Array.isArray(data?.[field])?data[field]:[]){
  const k=photoKey(field,row),v=photoValue(row.imageUrl);
  if(k&&v!==null)out[k]=v;
 }
 return out;
}
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function remotePhotos(doc){
 const out=Object.create(null);
 if(doc.catalogPhotos&&typeof doc.catalogPhotos==='object'&&!Array.isArray(doc.catalogPhotos)){
  for(const [k,v] of Object.entries(doc.catalogPhotos)){
   if(!/^(products|stock):.+$/.test(k))continue;
   const safe=photoValue(v);if(safe!==null)out[k]=safe;
  }
 }
 return out;
}
function photoStateOp(change){
 return dataDB().then(async database=>{
  try{return await new Promise((resolve,reject)=>{
   const tx=database.transaction('data','readwrite'),os=tx.objectStore('data'),req=os.get(PHOTO_STATE);
   let result;
   req.onsuccess=()=>{try{const state=req.result||{known:{},pending:{}};result=change(state);os.put(state,PHOTO_STATE)}catch(e){try{tx.abort()}catch{}reject(e)}};
   tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error||Error('Memoria foto non disponibile'));tx.onabort=()=>reject(tx.error||Error('Salvataggio foto interrotto'));
  })}finally{database.close()}
 });
}
let photoView=catalogPhotos(currentState()),photoChain=Promise.resolve(),photosReady=false;
function enqueuePhotos(work){const run=photoChain.then(work,work);photoChain=run.catch(()=>{});return run;}
function photoCapture(now,seed=false){
 const map=catalogPhotos(now),before=photoView;
 photoView=map;
 if(!seed&&Object.entries(map).some(([k,v])=>v!==before[k]&&(v||own(before,k))))writeLog('pending','Foto in attesa');
 return enqueuePhotos(()=>photoStateOp(state=>{
  for(const [k,v] of Object.entries(map)){
   if(seed){
    // Solo una prima copia, MAI sovrascrivere una foto già sincronizzata.
    if(v&&!state.known[k]&&!state.pending[k])state.pending[k]={id:id(),value:v,seed:true};
   }else if(v!==before[k]&&(v||own(before,k))){
    state.pending[k]={id:id(),value:v,seed:false};
   }
  }
 }));
}
const photoPending=()=>photoStateOp(s=>clone(s.pending));
function photoComplete(sent,remote){
 return photoStateOp(state=>{
  for(const k of Object.keys(remote))state.known[k]=true;
  for(const [k,v] of Object.entries(sent))if(state.pending[k]?.id===v.id){delete state.pending[k];state.known[k]=true;}
  return clone(state.pending);
 });
}
let checkedPrivate='';
async function checkPrivatePhotoRepo(){
 const c=cfg(),key=c.owner+'/'+c.repo;
 if(checkedPrivate===key)return;
 const r=await fetch('https://api.github.com/repos/'+encodeURIComponent(c.owner)+'/'+encodeURIComponent(c.repo),{headers:auth(),cache:'no-store'});
 if(!r.ok||!(await r.json()).private)throw Error('Foto non inviate: il repository deve essere verificato come privato.');
 checkedPrivate=key;
}
function preparePhotoWrite(doc,pending){
 const remote=remotePhotos(doc);
 let changed=false;
 for(const [k,entry] of Object.entries(pending)){
  const value=photoValue(entry.value);
  if(value===null)continue;
  if(entry.seed&&own(remote,k))continue;
  if(!own(remote,k)||remote[k]!==value){remote[k]=value;changed=true;}
 }
 return {remote,changed};
}
function overlayPhotos(data,remote,pending={},view=null){
 const result=clone(data);
 for(const field of PHOTO_FIELDS)for(const row of result?.[field]||[]){
  const k=photoKey(field,row);
  if(!k||!own(remote,k)||own(pending,k))continue;
  // Se l'utente ha modificato una foto durante la rete, il suo salvataggio prevale.
  if(view&&photoValue(row.imageUrl)!==null&&photoValue(row.imageUrl)!==view[k])continue;
  const v=remote[k];if(photoValue(v)!==null)row.imageUrl=v;
 }
 return result;
}
function preserveLocalPhotos(raw,saved){
 const result=clone(raw),old=catalogPhotos(saved);
 for(const field of PHOTO_FIELDS)for(const row of result?.[field]||[]){
  const k=photoKey(field,row);
  if(k&&!own(row,'imageUrl')&&own(old,k))row.imageUrl=old[k];
 }
 return result;
}
async function adoptPhotosOnly(remote,pending={},view=photoView){
 const current=currentState();if(!current)return false;
 const next=overlayPhotos(current,remote,pending,view);
 if(sig(catalogPhotos(next))===sig(catalogPhotos(current)))return false;
 // Non avanzare LAST: eventuali modifiche di ordini o scorte restano rilevabili.
 // La scrittura locale avviene senza attese tra lettura e scrittura.
 try{store(KEY,next)}catch(e){store(KEY,snapshot(next))}
 if(typeof db==='object'){db=next;if(typeof render==='function')render()}
 photoView=catalogPhotos(next);
 await putLarge(next);
 return true;
}
async function initPhotos(){
 if(photosReady)return;
 photosReady=true;await photoCapture(currentState(),true);
}
let openingSync=false,lastOpenAttempt=0;
if(typeof kepSync==='function'){
 window.kepTransport=async()=>{
  if(!token())throw Error('Apri SYNC per collegarti.');
  const scope=api();
  for(let i=0;i<4;i++){
   await checkPrivatePhotoRepo();
   const r=await remoteRead();
   if(!r.doc||api()!==scope)throw Error('Controlla archivio e configurazione.');
   const remote=r.doc.kingListingsV1||{};
   const next=kepUnion(remote,kepSnapshot());
   if(sig(next)!==sig(remote)){
    try{await remoteWrite(r.sha,{...r.doc,kingListingsV1:next})}
    catch(e){if(/HTTP (409|422)/.test(e.message))continue;throw Error('Invio non confermato. Riprova.')}
   }
   kepRestore(next);
   return
  }
  throw Error('Archivio in aggiornamento. Riprova.')
 };
}
async function syncOnOpen(){
 if(openingSync||!token())return;openingSync=true;lastOpenAttempt=Date.now();
 try{
  await initPhotos();await photoChain;if(read(Q,[]).length||Object.keys(await photoPending()).length)await push();
  if(token()&&!read(Q,[]).length)await autoPull();
 }catch(e){st('⚠️ Foto locali: '+e.message,true);}
 finally{openingSync=false;if(window.kepTransport)void kepSync()}
}

function diff(old,now){old=snapshot(old);now=snapshot(now);const items=[];const ts=new Date().toISOString();const make=(field,kind,x,extra={})=>items.push({id:id(),ts,field,kind,...x,...extra});
for(const field of Object.keys(now)){
 if(field==='kingSyncStockLedger')continue;
 const a=old[field],b=now[field];
 if(listKeys.has(field)&&Array.isArray(a)&&Array.isArray(b)){
  const am=new Map(a.filter(x=>x&&x.id!=null).map(x=>[String(x.id),x]));
  const bm=new Map(b.filter(x=>x&&x.id!=null).map(x=>[String(x.id),x]));
  if(am.size!==a.length||bm.size!==b.length){if(sig(a)!==sig(b))make(field,'replace',{value:b});continue}
  for(const [k,v] of bm){const prev=am.get(k);if(!prev){make(field,'upsert',{key:k,value:v});continue}
   if(field==='stock'&&typeof prev.qty==='number'&&typeof v.qty==='number'){
     const d=v.qty-prev.qty;
     const left={...prev,qty:0},right={...v,qty:0};
     if(d)make(field,'delta',{key:k,amount:d});
     if(sig(noImg(left))!==sig(noImg(right)))make(field,'upsertMeta',{key:k,value:{...v,qty:undefined}});
   } else if(sig(prev)!==sig(v))make(field,'upsert',{key:k,value:v});
  }
  for(const k of am.keys())if(!bm.has(k))make(field,'delete',{key:k});
 }else if(sig(a)!==sig(b)){make(field,'replace',{value:b})}
}
return items;
}
function apply(data,events){const d=clone(data),seen=new Set();for(const ev of events){if(!ev?.id||seen.has(ev.id))continue;seen.add(ev.id);const f=ev.field;if(ev.kind==='replace'){d[f]=f==='sectionComments'?mergeSectionComments(d[f],ev.value):clone(ev.value);continue}if(!Array.isArray(d[f]))d[f]=[];const arr=d[f],at=arr.findIndex(x=>String(x.id)===String(ev.key));if(ev.kind==='delete'){if(at>=0)arr.splice(at,1)}else if(ev.kind==='delta'){if(at>=0)arr[at].qty=(Number(arr[at].qty)||0)+ev.amount}else if(ev.kind==='upsert'){if(at>=0)arr[at]=clone(ev.value);else arr.push(clone(ev.value))}else if(ev.kind==='upsertMeta'){if(at>=0)Object.assign(arr[at],clone(ev.value),{qty:arr[at].qty})}}
return d;}
let busy=false,pushAgain=false;
async function push(){
 if(busy){pushAgain=true;return;}
 busy=true;
 try{
  const q=read(Q,[]);let photos={},photoError='';
  try{await initPhotos();await photoChain;photos=await photoPending()}catch(e){photoError='Memoria foto: '+e.message;}
  const viewAtStart=photoView;
  if(!q.length&&!Object.keys(photos).length){if(photoError){st('⚠️ '+photoError,true);return;}const log=read(SYNC_LOG,null);st(log?.kind==='sent'?'✅ Ultimo invio GitHub: '+log.detail+' · '+new Date(log.at).toLocaleString('it-IT'):'Nessuna modifica in coda.');return;}
  let done=false,confirmedPhotos=null,confirmedEvents=[],diaryError="";
  for(let retry=0;retry<4&&!done;retry++){
   const r=await remoteRead();if(!r.doc)throw Error('Inizializza prima archivio privato dal pulsante dedicato');
   const known=new Set(r.doc.events.map(x=>x.id));let adds=q.filter(x=>!known.has(x.id));
   if(adds.some(ev=>ev.field==='sectionComments'&&ev.kind==='replace')){
    // Le note private devono restare nel repository privato già configurato.
    try{await checkPrivatePhotoRepo();diaryError=''}catch(e){diaryError='Diario in attesa: verifica che il repository sia privato.';adds=adds.filter(ev=>ev.field!=='sectionComments');}
    let diary=apply(r.doc.base,r.doc.events).sectionComments;
    adds=adds.map(ev=>{
     if(ev.field!=='sectionComments'||ev.kind!=='replace')return ev;
     diary=mergeSectionComments(diary,ev.value);return {...ev,value:diary};
    });
   }
   const plan=preparePhotoWrite(r.doc,photos);
   let canSend=Object.keys(photos).length>0;
   if(plan.changed)try{await checkPrivatePhotoRepo()}catch(e){canSend=false;photoError=e.message;}
   const doc={...r.doc,events:r.doc.events.concat(adds)};
   const eventIds=new Set(doc.events.map(ev=>ev.id));confirmedEvents=q.filter(ev=>eventIds.has(ev.id));
   if(canSend&&plan.changed)doc.catalogPhotos=plan.remote;
   if(!adds.length&&!(canSend&&plan.changed)){done=true;confirmedPhotos=canSend?plan.remote:remotePhotos(r.doc);break;}
   try{await remoteWrite(r.sha,doc);done=true;confirmedPhotos=canSend?plan.remote:remotePhotos(r.doc)}
   catch(e){if(!String(e).includes('409')&&!String(e).includes('422'))throw e}
  }
  if(!done)throw Error('Conflitto: riprova');
  const left=read(Q,[]).filter(x=>!confirmedEvents.some(y=>x.id===y.id));store(Q,left);
  let pending={};try{await photoChain;pending=await photoComplete(photoError?{}:photos,confirmedPhotos||{});}catch(e){photoError=photoError||'Memoria foto: '+e.message;pending=photos;}
  
  try{await adoptPhotosOnly(confirmedPhotos||{},pending,viewAtStart)}catch(e){photoError='Foto salvate su GitHub, ma recupero locale: '+e.message;}
  writeLog(diaryError||photoError||left.length||Object.keys(pending).length?'pending':'sent',confirmedEvents.length+' eventi e '+(photoError?0:Object.keys(photos).length)+' foto confermati');
  st(diaryError||photoError?'⚠️ '+[diaryError,photoError].filter(Boolean).join(' · '):'✅ GitHub: '+confirmedEvents.length+' eventi e '+Object.keys(photos).length+' foto confermati',!!(diaryError||photoError));
 }catch(e){writeLog('error','Invio GitHub non confermato');st('⚠️ Salvataggio locale. GitHub: '+e.message,true)}
 finally{busy=false;if(pushAgain){pushAgain=false;if(token())void push();}}
}
let last=snapshot(read(LAST,null));
// Memorizza lo stato iniziale PRIMA della prima modifica: non perdere il primo salvataggio.
if(!last && local()){last=snapshot(local());try{store(LAST,last)}catch(e){console.warn('KING SYNC baseline',e)}}
window.KING_SYNC_AFTER_SAVE=function(){try{
 const now=currentState();if(!now)return;
 draftInteraction=false; // Il modulo è stato salvato.
 void putLarge(clone(now)).catch(e=>console.warn('IndexedDB backup',e));
 const photoTask=photoCapture(now);
 const schedule=()=>{void photoTask.then(()=>{if(token())void push();else if(!read(Q,[]).length)st('Modifiche locali conservate. Autorizza GitHub per inviarle.');}).catch(e=>{st('⚠️ Coda foto: '+e.message,true);if(token()&&read(Q,[]).length)void push();});};
 if(!last){last=snapshot(now);store(LAST,last);st('⚠️ Archivio locale inizializzato. Verifica le quantità su GitHub.');schedule();return}
 const changes=diff(last,now);
 if(!changes.length){schedule();return;}
 // La coda deve essere scritta PRIMA di aggiornare il riferimento locale.
 const q=read(Q,[]);store(Q,q.concat(changes));
 last=snapshot(now);store(LAST,last);
 writeLog('pending',changes.length+' modifica/e registrate');
 st('⏳ '+changes.length+' modifica/e rilevate e messe in coda');
 schedule();
 }catch(e){st('⚠️ SYNC salvataggio: '+e.message,true)}};

async function initialize(){if(!confirm('PRIMO AVVIO: creare archivio privato con i dati attuali di questo dispositivo? NON sovrascrive un archivio già esistente. Confermi?'))return;try{const old=await remoteRead();if(old.doc)throw Error('Archivio esiste già: usa Recupera aggiornamenti');const base=currentState();if(!base)throw Error('Importa prima il JSON aggiornato');await remoteWrite(null,{schema:1,createdAt:new Date().toISOString(),base:snapshot(base),events:[]});last=snapshot(base);store(LAST,last);store(Q,[]);const c=cfg();c.enabled=true;store(CFG,c);enableRefresh();st('✅ Archivio iniziale privato creato. SYNC attivo.')}catch(e){st(e.message,true)}}
function canInitialJoin(current,remote){
 if(!current||!remote||read(Q,[]).length)return false;
 const localOrders=Array.isArray(current.orders)?current.orders:[];
 const remoteOrders=Array.isArray(remote.orders)?remote.orders:[];
 if(!remoteOrders.length||localOrders.length>=remoteOrders.length)return false;
 const ids=new Set(remoteOrders.filter(o=>o&&o.id!=null).map(o=>String(o.id)));
 return localOrders.every(o=>o&&o.id!=null&&ids.has(String(o.id)));
}
async function pull(){try{if(read(Q,[]).length)throw Error('Ci sono modifiche locali da inviare: prima premi Invia in attesa. Nessun dato sovrascritto.');const r=await remoteRead();if(!r.doc)throw Error('Archivio remoto non inizializzato');const remote=apply(r.doc.base,r.doc.events);const current=currentState();const d=overlayPhotos(mergeCatalog(current,remote,new Set(r.doc.events.filter(ev=>ev.field==='orders'&&ev.kind==='upsert'&&ev.key!=null).map(ev=>String(ev.key)))).data,remotePhotos(r.doc),await photoPending().catch(()=>remotePhotos(r.doc)));if(current&&last&&sig(snapshot(current))!==sig(last)) {if(!canInitialJoin(current,remote))throw Error('Dati locali modificati: blocco importazione per sicurezza');}if(!confirm('Unire gli aggiornamenti remoti senza eliminare gli ordini locali? Esporta comunque una copia di sicurezza prima'))return;store('king_sync_auto_import_confirmed_v1',true);await persistState(d);const c=cfg();c.enabled=true;store(CFG,c);st('✅ Dati recuperati: '+(d.orders?.length||0)+' ordini, '+(d.stock?.length||0)+' voci magazzino. Ricarica la pagina.');setTimeout(()=>location.reload(),900)}catch(e){st('⚠️ '+e.message,true)}}
// Recupero una volta dopo l'autorizzazione: nessuna verifica periodica.
// Recupero esplicito da un altro browser: preserva i dati locali prima di adottare GitHub.
// NON elimina ordini esclusivi del dispositivo o eventi in attesa.
async function backupBeforeAlignment(before){
 if(!before)return;
 const database=await dataDB();try{await new Promise((resolve,reject)=>{const tx=database.transaction('data','readwrite');tx.objectStore('data').put(clone(before),'pre-recupero-github');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error('Backup locale non riuscito'));tx.onabort=()=>reject(tx.error||Error('Backup locale interrotto'))})}finally{database.close()}
}
async function recoverTrustedRemote(){
 try{
  if(!token())throw Error('Autorizza prima GitHub');
  if(read(Q,[]).length)throw Error('Ci sono modifiche locali in attesa: prima controlla e inviale');
  const r=await remoteRead();
  if(!r.doc)throw Error('Archivio remoto non inizializzato');
  const remote=apply(r.doc.base,r.doc.events),current=currentState();
  if(!Array.isArray(remote.orders)||!Array.isArray(remote.stock))throw Error('Archivio GitHub non valido');
  const ids=new Set(remote.orders.filter(x=>x&&x.id!=null).map(x=>String(x.id)));
  const localOnly=(current?.orders||[]).filter(x=>x&&x.id!=null&&!ids.has(String(x.id)));
  if(localOnly.length)throw Error('Ci sono '+localOnly.length+' ordini SOLO in questo browser. Esportali e verifica prima di allineare.');
  const before=current?clone(current):null;
  const adopted=overlayPhotos(mergeCatalog(current,remote,true).data,remotePhotos(r.doc),await photoPending().catch(()=>remotePhotos(r.doc)));
  if(!confirm('GitHub: '+remote.orders.length+' ordini. Sul dispositivo: '+(current?.orders?.length||0)+'. Allineare giacenze e dati da GitHub? Creo prima un backup locale, senza toccare l’archivio privato.'))return;
  await backupBeforeAlignment(before);
  await persistState(adopted);
  store('king_sync_auto_import_confirmed_v1',true);
  st('✅ Ripristino da GitHub completato: '+adopted.orders.length+' ordini. Ricarico la pagina.');
  setTimeout(()=>location.reload(),600);
 }catch(e){st('⚠️ Recupero GitHub: '+e.message,true)}
}
// Recupero indipendente del solo Diario, senza adottare scorte o ordini.
// Recupera anche una nota rimasta locale da una versione precedente, senza crearne una seconda.
function reconcileDiary(remote){
 const current=currentState();if(!current)return false;
 if(!current.sectionComments&&!remote.sectionComments)return false;
 const remoteDiary=mergeSectionComments(remote.sectionComments);
 const combined=mergeSectionComments(remoteDiary,current.sectionComments);
 const needsSend=sig(combined)!==sig(remoteDiary);
 if(needsSend){
  const q=read(Q,[]);
  if(!q.some(ev=>ev.field==='sectionComments')){
   store(Q,q.concat({id:id(),ts:new Date().toISOString(),field:'sectionComments',kind:'replace',value:combined}));
   writeLog('pending','Diario: commenti locali da sincronizzare');
  }
 }
 const changed=sig(combined)!==sig(current.sectionComments||{});
 if(changed){
  const next={...current,sectionComments:combined};
  try{store(KEY,next)}catch(e){store(KEY,snapshot(next))}
  if(typeof db==='object'){db=next;if(typeof render==='function')render()}
  void putLarge(next).catch(e=>console.warn('KING Diario, backup locale',e));
 }
 // Aggiorna solo il campo Diario della baseline. Le altre modifiche restano rilevabili.
 if(last&&(changed||needsSend)){
  const baseline={...last,sectionComments:combined};store(LAST,baseline);last=baseline;
 }
 return needsSend;
}
// L'ordine delle proprietà JSON non è una modifica dell'archivio.
function canonicalSync(value){if(Array.isArray(value))return value.map(canonicalSync);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonicalSync(value[k])]));return value;}
const sameSync=(a,b)=>sig(canonicalSync(snapshot(a)))===sig(canonicalSync(snapshot(b)));
// Non ricaricare un modulo in compilazione o durante la modifica di un ordine.
let draftInteraction=false;
function canAutoRefresh(){
 try{
  if(draftInteraction||document.visibilityState==='hidden')return false;
  if(typeof kingEdit!=='undefined'&&kingEdit)return false;
  if(typeof kingCart!=='undefined'&&kingCart.length)return false;
  if(typeof selectedId!=='undefined'&&selectedId!=null)return false;
  if(typeof editingStock!=='undefined'&&editingStock)return false;
  if(typeof editingAccountId!=='undefined'&&(editingAccountId||editingProductId||editingIdeaId||editingOrderId||editingMarketingId))return false;
  if(document.querySelector('dialog[open]'))return false;
  const active=document.activeElement;if(active?.matches?.('input,textarea,select,[contenteditable=true]')&&!active.closest('#king-sync-controls'))return false;
  return true;
 }catch(e){return false;}
}
function watchDraftInputs(){
 const observe=e=>{if(e.isTrusted&&e.target?.matches?.('input:not([type=button]):not([type=submit]),textarea,select,[contenteditable=true]')&&!e.target.closest('#king-sync-controls')&&!/search|filter|format|sort|find|period|query/i.test((e.target.id||'')+' '+(e.target.name||'')))draftInteraction=true;};
 document.addEventListener('input',observe,true);document.addEventListener('change',observe,true);
}
async function autoPull(){
 if(busy||!token()||!canAutoRefresh())return;const viewAtStart=photoView;
 try{
  // Una sola lettura all'apertura: niente timer e nessun clic richiesto.
  const pending=read(Q,[]);
  if(pending.length){st('⏳ '+pending.length+' modifiche locali da inviare: recupero sospeso per sicurezza');return}
  const r=await remoteRead();
  if(!r.doc){st('⚠️ Archivio remoto non inizializzato: non creare una seconda copia');return}
  const remote=apply(r.doc.base,r.doc.events);
  if(read(Q,[]).length||busy||!canAutoRefresh())return;
  const rp=remotePhotos(r.doc);let pendingPhotos={};
  try{await photoChain;pendingPhotos=await photoPending();if(read(Q,[]).length||busy||!canAutoRefresh())return;await photoComplete({},rp);if(read(Q,[]).length||busy||!canAutoRefresh())return;await adoptPhotosOnly(rp,pendingPhotos,viewAtStart)}catch(e){console.warn('KING foto',e);pendingPhotos=rp;}
  if(read(Q,[]).length||busy||!canAutoRefresh())return;
  if(reconcileDiary(remote)){await push();return;}
  const current=currentState();
  // Non cancellare vendite presenti soltanto su questo dispositivo.
  const ids=new Set((remote.orders||[]).filter(o=>o&&o.id!=null).map(o=>String(o.id)));
  const exclusive=(current?.orders||[]).filter(o=>!o||o.id==null||!ids.has(String(o.id)));
  if(exclusive.length){if(await adoptNewCatalog(remote,rp,pendingPhotos)){if(canAutoRefresh())location.reload();return}writeLog('pending','Ordini locali non allineati');st('⚠️ '+exclusive.length+' ordini soltanto su questo dispositivo: sincronizzali prima di recuperare GitHub',true);return}
  // Una modifica locale non registrata in coda deve essere verificata, non sovrascritta.
  const clean=!current||!!last&&sameSync(current,last);
  const joining=!!current&&!!last&&canInitialJoin(current,remote)&&sameSync({...current,orders:[]},{...last,orders:[]})&&current.orders.every(o=>remote.orders.some(r=>String(r.id)===String(o.id)&&sameSync(o,r)));
  if(current&&(!last||!clean&&!joining)){
   if(await adoptNewCatalog(remote,rp,pendingPhotos)){if(canAutoRefresh())location.reload();return}writeLog('pending','Modifiche locali non allineate');st('⚠️ Modifiche locali non inviate: recupero sospeso per sicurezza',true);return;
  }
  const remoteEdits=new Set(r.doc.events.filter(ev=>ev.field==='orders'&&ev.kind==='upsert'&&ev.key!=null).map(ev=>String(ev.key)));
  // Quando il riferimento locale è pulito, adotta anche le correzioni già presenti nella base remota, come nell’allineamento manuale.
  const fresh=overlayPhotos(mergeCatalog(current,remote,clean?true:!last?remoteEdits:false).data,rp,pendingPhotos);
  if(current&&sameSync(current,fresh)&&sig(catalogPhotos(current))===sig(catalogPhotos(fresh))){
   const missing=missingCatalogPlan(current,remote,r.doc,'');
   const log=read(SYNC_LOG,null);
   if(missing.length){writeLog('pending','Schede locali assenti da GitHub');st('⚠️ '+missing.length+' schede solo su questo dispositivo. Usa Recupera prodotto mancante nelle impostazioni.',true);}
   else if(Object.keys(pendingPhotos).length){writeLog('pending','Foto in attesa');st('⚠️ Foto in attesa di invio',true);}
   else {if(log?.kind!=='sent')writeLog('read','Archivio GitHub verificato');st('✅ GitHub già aggiornato · '+(fresh.orders?.length||0)+' ordini');}
   return
  }
  // Prima memorizza in IndexedDB e localStorage, poi aggiorna la pagina.
  // Il riferimento LAST è riscritto solo dopo il salvataggio completato.
  // Lo stesso backup locale dell’allineamento manuale: prima di adottare i dati.
  const storedBefore=local(),currentBefore=clone(current);
  const unchanged=()=>!busy&&!read(Q,[]).length&&canAutoRefresh()&&sameSync(currentBefore,currentState())&&sameSync(storedBefore,local())&&sig(catalogPhotos(currentBefore))===sig(catalogPhotos(currentState()))&&sig(catalogPhotos(storedBefore))===sig(catalogPhotos(local()));
  await backupBeforeAlignment(currentBefore);
  if(!unchanged()||!await persistState(fresh,unchanged)){st('⏳ Allineamento rinviato: dati locali cambiati. Riapri KING dopo il salvataggio.');return;}
  store('king_sync_auto_import_confirmed_v1',true);
  writeLog('read','Archivio GitHub allineato automaticamente');
  st('✅ Aggiornamento GitHub recuperato automaticamente · '+(fresh.orders?.length||0)+' ordini');
  if(canAutoRefresh())location.reload();
 }catch(e){writeLog('error','Lettura GitHub non confermata');st('⚠️ Lettura GitHub: '+e.message,true)}
}
function missingCatalogPlan(current,remote,doc,term){
 const out=[];
 for(const field of ['products','stock']){
  const rows=current?.[field]||[],cloud=remote?.[field]||[];
  const seen=new Set(),deleted=new Set();
  for(const ev of doc.events||[])if(ev.field===field){
   if(ev.kind==='delete')deleted.add(String(ev.key));
   if(ev.kind==='upsert')deleted.delete(String(ev.key));
   if(ev.kind==='replace')for(const row of rows)if(!(ev.value||[]).some(x=>catalogId(x)===catalogId(row)))deleted.add(catalogId(row));
  }
  for(const row of rows){
   const key=catalogId(row),name=catalogNameKey(row),code=catalogSkuKey(row);
   if(!key||!name||!name.includes(term)||deleted.has(key)||seen.has(key))continue;
   if(rows.filter(x=>catalogId(x)===key).length!==1)continue;
   if(cloud.some(x=>catalogId(x)===key||catalogNameKey(x)===name||(code&&catalogSkuKey(x)===code)))continue;
   // Non riparare giacenze ambigue: una sola riga locale per nome/SKU.
   if(rows.filter(x=>catalogNameKey(x)===name||(code&&catalogSkuKey(x)===code)).length!==1)continue;
   if(field==='stock'&&(!Number.isFinite(Number(row.qty))||Number(row.qty)<0||row.qty==null))continue;
   seen.add(key);out.push({field,key,row});
  }
 }
 return out;
}
async function recoverMissingCatalog(){
 if(busy)return st('Attendi la sincronizzazione in corso.',true);
 if(!token())return st('Autorizza prima GitHub.',true);
 const input=prompt('Nome del prodotto da recuperare da QUESTO dispositivo (es. Magnesio Bisglicinato):');
 const term=catalogNameKey({name:input});if(!term)return;
 busy=true;
 try{
  if(read(Q,[]).length)throw Error('Prima invia le modifiche locali in attesa.');
  await checkPrivatePhotoRepo();
  const r=await remoteRead();if(!r.doc)throw Error('Archivio remoto assente: non ricrearlo.');
  const current=currentState(),remote=apply(r.doc.base,r.doc.events),plan=missingCatalogPlan(current,remote,r.doc,term);
  if(!plan.length)throw Error('Nessuna scheda mancante recuperabile senza conflitti. Verifica nome, schede già presenti o eliminate.');
  const list=plan.map(x=>x.field==='stock'?x.row.name+' · magazzino: '+x.row.qty+' pz':x.row.name+' · catalogo').join('\n');
  if(!confirm('Pubblicare SOLO queste schede mancanti da questo dispositivo? Verifica le quantità. Nessun ordine o giacenza già presente sarà cambiato.\n'+list))return;
  if(read(Q,[]).length||sig(missingCatalogPlan(currentState(),remote,r.doc,term))!==sig(plan))throw Error('Dati locali cambiati. Riprova.');
  const photos=remotePhotos(r.doc);
  for(const x of plan){const k=photoKey(x.field,x.row),v=photoValue(x.row.imageUrl);if(k&&v&&!own(photos,k))photos[k]=v;}
  const events=plan.map(x=>({id:id(),ts:new Date().toISOString(),field:x.field,kind:'upsert',key:x.key,value:snapshot(x.row)}));
  await remoteWrite(r.sha,{...r.doc,events:r.doc.events.concat(events),catalogPhotos:photos});
  writeLog('sent',plan.length+' schede mancanti recuperate');
  st('✅ '+plan.length+' schede mancanti pubblicate su GitHub. Riapri KING sull’altro dispositivo.');
 }catch(e){st('⚠️ Recupero prodotti: '+e.message+' Nessun nuovo tentativo automatico.',true)}
 finally{busy=false;if(pushAgain){pushAgain=false;if(token())void push();}}
}
// Se vecchi ordini esclusivi impediscono la fusione completa, ricevi soltanto
// nuove schede inequivocabili: mai toccare ordini o righe già esistenti.
async function adoptNewCatalog(remote,rp,pendingPhotos){
 const current=currentState();if(!current||read(Q,[]).length||busy||!canAutoRefresh())return false;
 const next=clone(current),baseline=last?clone(last):null;let count=0;
 if(!baseline)return false;
 for(const field of ['products','stock']){
  if(!Array.isArray(next[field]))next[field]=[];
  if(!Array.isArray(baseline[field]))baseline[field]=[];
  for(const row of remote[field]||[]){
   const key=catalogId(row),name=catalogNameKey(row),code=catalogSkuKey(row);
   if(!key||!name)continue;
   if(baseline[field].some(x=>catalogId(x)===key))continue; // possibile cancellazione locale non ancora registrata
   if(next[field].some(x=>catalogId(x)===key||catalogNameKey(x)===name||(code&&catalogSkuKey(x)===code)))continue;
   const safe=overlayPhotos({[field]:[snapshot(row)]},rp,pendingPhotos)[field][0];
   next[field].push(safe);baseline[field].push(snapshot(safe));count++;
  }
 }
 if(!count)return false;
 try{store(KEY,next)}catch(e){store(KEY,snapshot(next))}
 store(LAST,baseline);last=baseline;
 if(typeof db==='object'){db=next;if(typeof render==='function')render()}
 photoView=catalogPhotos(next);await putLarge(next);
 return true;
}
async function reconcileLocal(){
 try{
  const now=currentState();if(!now||!last)throw Error('Manca il riferimento iniziale locale. Non ricreare l’archivio.');
  const existing=read(Q,[]);if(existing.length){st('⏳ '+existing.length+' eventi già in attesa: premi Invia in attesa');return}
  const changes=diff(last,now);
  if(!changes.length){st('Non vedo differenze rispetto all’ultimo salvataggio locale. Verifica su GitHub prima di cambiare altri valori.');return}
  if(!confirm('Sono state trovate '+changes.length+' differenze locali. Inviarle a GitHub?'))return;
  store(Q,changes);last=snapshot(now);store(LAST,last);writeLog('pending',changes.length+' modifiche recuperate');
  st('⏳ '+changes.length+' modifiche in coda');if(token())await push();
 }catch(e){st('⚠️ '+e.message,true)}
}
async function verifyRemoteStock(){
 try{
  if(!token())throw Error('Prima autorizza GitHub');
  const r=await remoteRead();if(!r.doc)throw Error('Archivio remoto non trovato');
  const remote=apply(r.doc.base,r.doc.events),here=currentState();
  const target=(x)=>(x?.stock||[]).find(p=>String(p.catalogSku||p.sku||'')==='19128'||String(p.id)==='omega369-90');
  const a=target(here),b=target(remote),pending=read(Q,[]).length;
  const text='Omega 3-6-9 SKU 19128: dispositivo '+(a?.qty??'assente')+' | GitHub '+(b?.qty??'assente')+'; ordini dispositivo '+(here?.orders?.length||0)+' | GitHub '+(remote.orders?.length||0)+'; in coda '+pending;
  st((a&&b&&Number(a.qty)===Number(b.qty)?'✅ ':'⚠️ ')+text,!!(a&&b&&Number(a.qty)!==Number(b.qty)));
 }catch(e){st('⚠️ Verifica GitHub: '+e.message,true)}
}
function syncUi(){const s=document.createElement('section');s.id='king-sync-controls';s.style='max-width:920px;margin:12px auto;padding:14px;border:2px solid #a6b4a6;border-radius:12px;background:#f4faf4;color:#14271c;font:14px system-ui;';s.innerHTML=`<details id="king-sync-details"><summary style="cursor:pointer;font-weight:bold">🔄 KING BACKUP · SYNC · Impostazioni</summary><p style="margin:7px 0">Il gestionale continua a funzionare in locale. Ogni salvataggio invia automaticamente a GitHub le modifiche; nessun timer. Per sincronizzare serve prima autorizzare GitHub e inizializzare l’archivio privato.</p><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label>Repository <input id="king-sync-repo" value="king-sync-test" style="width:125px"></label><label>Token <input id="king-sync-token" type="password" placeholder="Token privato, non pubblicarlo" style="width:160px"></label><button id="king-sync-access" type="button">Autorizza</button><label style="font-size:12px;display:inline-flex;align-items:center;gap:5px"><input id="king-sync-remember" type="checkbox" checked> Ricorda in questo browser / app</label><small id="king-sync-auth-note" role="status"></small><button id="king-sync-forget" type="button">Rimuovi autorizzazione</button><button id="king-sync-pull" type="button">Recupera aggiornamenti</button><button id="king-sync-rescue" type="button" style="font-weight:700">Allinea da GitHub (backup locale)</button><button id="king-sync-push" type="button">Invia in attesa</button><button id="king-sync-photos" type="button">Aggiorna foto da GitHub</button><button id="king-sync-recover-catalog" type="button">Recupera prodotto mancante</button><button id="king-sync-verify" type="button">Verifica giacenza GitHub</button><button id="king-sync-reconcile" type="button">Rileva modifiche non inviate</button><button id="king-sync-init" type="button">Crea archivio iniziale</button><button id="king-sync-import" type="button">Importa JSON iniziale</button><input type="file" id="king-sync-file" accept=".json,application/json" hidden></div></details><p id="king-sync-status" style="margin:8px 0">SYNC automatica su modifica. Se il token non è configurato, le operazioni restano in attesa in locale.</p>`;
 const where=document.querySelector('main')||document.body;where.parentNode.insertBefore(s,where);
 const saved=cfg();$('#king-sync-repo').value=saved.repo;
 $('#king-sync-access').onclick=async()=>{const c=cfg();c.repo=$('#king-sync-repo').value.trim();store(CFG,c);const t=$('#king-sync-token').value.trim();try{if(t){checkedPrivate='';sessionStorage.setItem('KING_SYNC_TOKEN',t);if($('#king-sync-remember').checked){try{void navigator.storage?.persist?.().catch(()=>{});}catch{}try{await rememberToken(t);authNote('✓ Token verificato e conservato in questa app.')}catch(e){authNote('⚠️ Token valido per la sessione, memoria permanente non riuscita: '+e.message);}}else{await vaultOperation('delete');st('✅ Token valido per questa sessione.')}}else if(!token()){if(await restoreToken())st('✅ Autorizzazione recuperata dal dispositivo');else throw Error('Inserisci il token')}else if($('#king-sync-remember').checked){try{await rememberToken(token());authNote('✓ Token verificato e conservato in questa app.')}catch(e){authNote('⚠️ Token valido per la sessione, memoria permanente non riuscita: '+e.message);}}else await vaultOperation('delete');$('#king-sync-token').value='';void syncOnOpen()}catch(e){st('⚠️ '+e.message,true)}};
 $('#king-sync-forget').onclick=async()=>{try{await forgetToken();$('#king-sync-token').value='';$('#king-sync-remember').checked=false;st('✅ Autorizzazione rimossa da questo browser')}catch(e){st('⚠️ '+e.message,true)}};
 $('#king-sync-photos').onclick=()=>{if(!token())return st('Prima autorizza GitHub in questa app.',true);void syncOnOpen()};$('#king-sync-recover-catalog').onclick=recoverMissingCatalog;$('#king-sync-rescue').onclick=recoverTrustedRemote;$('#king-sync-verify').onclick=verifyRemoteStock;$('#king-sync-reconcile').onclick=reconcileLocal;$('#king-sync-init').onclick=initialize;$('#king-sync-pull').onclick=pull;$('#king-sync-push').onclick=push;
 $('#king-sync-import').onclick=()=>$('#king-sync-file').click();
 $('#king-sync-file').onchange=async e=>{try{const f=e.target.files?.[0];if(!f)return;const data=JSON.parse(await f.text());if(!Array.isArray(data.stock)||!Array.isArray(data.products)||!Array.isArray(data.orders))throw Error('JSON non compatibile');if(read(Q,[]).length)throw Error('Esistono modifiche in attesa');const current=currentState();const {data:merged,added}=mergeCatalog(current,data);if(!confirm('Confronto per ID: '+added+' ordini NUOVI su '+data.orders.length+'; gli altri restano. Aggiornare soltanto le quantita diverse?'))return;await persistState(merged);st('✅ Importati '+added+' ordini nuovi. Totale '+merged.orders.length+'. Foto protette in IndexedDB. Ricarico pagina');setTimeout(()=>location.reload(),650)}catch(x){st('Errore importazione: '+x.message,true)}};
}
let refreshEnabled=false;
function enableRefresh(){
 if(refreshEnabled)return;refreshEnabled=true;watchDraftInputs();
 // Eventi nativi dell’app: un controllo al ritorno in primo piano e al ritorno della rete, mai polling.
 const resume=async(force=false)=>{
  if(openingSync||busy||!canAutoRefresh()||(!force&&Date.now()-lastOpenAttempt<8000))return;
  try{if(!token()&&!await restoreToken())return;if(document.visibilityState!=='hidden')await syncOnOpen();}catch(e){st('⚠️ Ripresa sincronizzazione: '+e.message,true);}
 };
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void resume();});
 window.addEventListener('pageshow',e=>{if(e.persisted)void resume();});
 window.addEventListener('online',()=>{void resume(true);});
}
async function bootSync(){await restoreLarge();syncUi();enableRefresh();try{await initPhotos()}catch(e){st('⚠️ Foto locali: '+e.message,true)}if(!token()){try{if(await restoreToken()){authNote('✓ Token recuperato automaticamente.');st('✅ Token ricordato recuperato automaticamente');void syncOnOpen()}else st('Autorizza GitHub una volta in questa app; seleziona Ricorda.')}catch(e){st('⚠️ Token non recuperabile: '+e.message,true)}}else void syncOnOpen()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{void bootSync()});else void bootSync()
})();
