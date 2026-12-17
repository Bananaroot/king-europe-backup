/* KING eBay V4: archivio esclusivamente profili, separato da ordini e scorte. */
(()=>{'use strict';
const names=['Serghei','Giancarla','Vania','Tonio','Monene'];
const blank=()=>({schema:1,accounts:{}});
const parse=(s,d)=>{try{return JSON.parse(s)||d}catch{return d}};
const cfg=()=>({...{owner:'Bananaroot',repo:'king-sync-test',branch:'main',enabled:true},...parse(localStorage.getItem('king_sync_cfg_v1'),{})});
const key=()=>{const c=cfg();return 'keHome3:'+c.owner+'/'+c.repo+'/'+c.branch};
const valid=d=>d?.schema===1&&d.accounts&&typeof d.accounts==='object'&&!Array.isArray(d.accounts);
const photoOK=s=>typeof s==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)&&s.length<=26000;
let cached=blank(),cacheKey='',tail=Promise.resolve();
function memory(){if(cacheKey!==key()){cacheKey=key();const d=parse(localStorage.getItem(cacheKey),blank());cached=valid(d)?d:blank()}return cached}
function dbRead(name,store,id,mode='readonly',value){return new Promise((resolve,reject)=>{
 const o=indexedDB.open(name,1);o.onupgradeneeded=()=>{if(!o.result.objectStoreNames.contains(store))o.result.createObjectStore(store)};o.onerror=()=>reject(o.error);o.onsuccess=()=>{const db=o.result;let result;try{const tx=db.transaction(store,mode),s=tx.objectStore(store),r=mode==='readonly'?s.get(id):value===undefined?s.delete(id):s.put(value,id);r.onsuccess=()=>{result=r.result};tx.oncomplete=()=>{db.close();resolve(result)};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||Error('Memoria locale'))}}catch(e){db.close();reject(e)}}
})}
const local=(id,mode='readonly',value)=>dbRead('king_ebay_profiles_v4','data',id,mode,value);
async function hydrate(){const k=key();memory();try{const d=await local(k);if(k===key()&&valid(d)&&(!cached._cacheAt||d._cacheAt>=cached._cacheAt))cached=d}catch{}return memory()}
async function cache(d){const k=key();cached={...d,_cacheAt:new Date().toISOString()};cacheKey=k;let ok=false;try{await local(k,'readwrite',cached);ok=true}catch{};try{localStorage.setItem(k,JSON.stringify(cached));ok=true}catch{}return ok}
async function token(){let t=sessionStorage.getItem('KING_SYNC_TOKEN');if(t)return t;try{const v=await dbRead('king_sync_device_credentials_v1','secrets','github');if(v?.key&&v.iv&&v.data){const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(v.iv)},v.key,new Uint8Array(v.data));t=new TextDecoder().decode(raw);if(t){sessionStorage.setItem('KING_SYNC_TOKEN',t);return t}}}catch{};throw Error('Autorizza SYNC nella Home (stesso browser), poi riprova.')}
const path='/contents/king-sync-test/king-ebay-accounts.json';
const encode=s=>{const bytes=new TextEncoder().encode(s);let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(raw)};
const decode=s=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0))));
function httpError(r,verb){return Error(verb+' GitHub HTTP '+r.status+(r.status===401?' · autorizzazione scaduta':r.status===403?' · verifica permessi Contents: lettura e scrittura':r.status===404?' · verifica repository e accesso del token':r.status===422?' · verifica ramo e permessi': ''))}
async function network(url,opt,step){
 const read=!opt.method||opt.method==='GET';
 for(let i=0;i<2;i++){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
  try{
   const r=await fetch(url,{...opt,signal:ctrl.signal});
   if(!read||i||![408,500,502,503,504].includes(r.status))return r;
  }catch(e){
   if(!read||i)throw Error(step+' · '+(ctrl.signal.aborted?'tempo scaduto':'connessione interrotta')+(read?' dopo due tentativi. Dati precedenti conservati.':' · esito incerto. Controlla GitHub prima di riprovare.'));
  }finally{clearTimeout(timer)}
  await new Promise(resolve=>setTimeout(resolve,700));
 }
}
async function client(){const c=cfg();if(c.enabled===false)throw Error('SYNC disattivata nella Home.');if(![c.owner,c.repo].every(v=>typeof v==='string'&&/^[\w-][\w.-]*$/.test(v))||c.repo.toLowerCase()==='king-europe-backup'||!c.branch)throw Error('Usa il repository SYNC privato.');const t=await token(),root='https://api.github.com/repos/'+c.owner+'/'+c.repo;
 const req=(url,opt={})=>network(root+url,{...opt,headers:{Authorization:'Bearer '+t,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(['PUT','POST'].includes(opt.method)?{'Content-Type':'application/json'}:{})},cache:'no-store',redirect:'error'},opt.method==='PUT'?'Salvataggio profili':url?'Lettura profili':'Accesso SYNC');
 const m=await req('');if(!m.ok)throw httpError(m,'Accesso');const meta=await m.json();if(!meta.private||meta.default_branch!==c.branch)throw Error('Repository non privato o ramo diverso da quello principale.');
 async function read(){const r=await req(path+'?ref='+encodeURIComponent(c.branch));if(r.status===404)return {d:blank(),sha:null};if(!r.ok)throw httpError(r,'Lettura');const obj=await r.json();let content=obj.content;if(!content){const blob=await req('/git/blobs/'+encodeURIComponent(obj.sha));if(!blob.ok)throw httpError(blob,'Lettura file');content=(await blob.json()).content}const d=decode(content);if(!valid(d))throw Error('JSON non compatibile. Nessun dato sovrascritto.');return {d,sha:obj.sha}}
 return {c,req,read};
}
// Same private SYNC client and configured branch; no eBay token or new archive.
async function requestCheck(){const {c,read}=await client();if((c.owner+'/'+c.repo).toLowerCase()!=='bananaroot/king-sync-test'||c.branch!=='main')throw Error('Il monitor Backup usa Bananaroot/king-sync-test, ramo main. Verifica SYNC.');const {d,sha}=await read();if(!sha||!['Serghei','Giancarla','Vania','Monene'].some(n=>d.accounts[n]?.user))throw Error('Prima salva i profili su GitHub.');const t=await token();const r=await network('https://api.github.com/repos/Bananaroot/king-europe-backup/actions/workflows/king-ebay.yml/dispatches',{method:'POST',headers:{Authorization:'Bearer '+t,Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'},body:JSON.stringify({ref:'main'}),redirect:'error'},'Avvio controllo eBay');if(!r.ok)throw Error('Avvio diretto HTTP '+r.status+' · usa Apri controllo su GitHub → Run workflow. Il token SYNC può non avere Actions: scrittura sul Backup.');return {accepted:true};}
function workflowUrl(){return 'https://github.com/Bananaroot/king-europe-backup/actions/workflows/king-ebay.yml';}
function transact(change,syncRead=false){const task=async()=>{const {c,req,read}=await client();for(let i=0;i<4;i++){const {d,sha}=await read();if(syncRead&&!sha)throw Error('File king-ebay-accounts.json assente o non accessibile. Dati precedenti conservati.');
 if(!change){await cache(d);return d}const changed=change(d);if(changed===false){await cache(d);return d}const raw=JSON.stringify(d);if(new TextEncoder().encode(raw).length>920000)throw Error('Archivio profili troppo grande. Nessun dato sovrascritto.');const body={message:'KING eBay · profili e avvisi',branch:c.branch,content:encode(raw)};if(sha)body.sha=sha;
 const r=await req(path,{method:'PUT',body:JSON.stringify(body)});if(r.status===409||r.status===422){if(i<3)continue}if(!r.ok)throw httpError(r,'Salvataggio');await r.json();
 for(const ms of [0,800,1800]){
  if(ms)await new Promise(resolve=>setTimeout(resolve,ms));
  const check=await read();
  if(check.sha&&JSON.stringify(check.d)===raw){await cache(check.d);return check.d}
 }
 throw Error('Scrittura accettata, ma rilettura diversa. Sincronizza prima di modificare ancora.');
 }throw Error('Conflitto GitHub: riprova.');};const p=tail.then(task,task);tail=p.catch(()=>{});return p}
function norm(s){s=String(s||'').trim().replace(/^@/,'');const map={'fl6ecs':'kingintegratorialimentari','ja0yjs':'serda6262','9kg7kp':'va_453875','vxy8vl':'tonykingintegratorialimentari'};let m=s.match(/^https:\/\/ebay\.io\/m\/([^/?#]+)/i);if(m)s=map[m[1].toLowerCase()]||s;else{s=s.replace(/^https:\/\/(?:www\.|m\.)?ebay\.(?:it|com|com\.au|co\.uk|de|fr)\/(?:usr|str)\/([^/?#]+).*$/i,'$1')}return s.toLowerCase()}
function validateUser(u){if(!/^[a-z0-9._*-]{2,64}$/.test(u))throw Error('Inserisci il nome utente eBay o il link /usr/ o /str/.')}
const valueKeys=['sold','listings','score','percent','followers'];
function validateValues(v){for(const k of valueKeys){const x=v[k];if(x!=null&&(!Number.isFinite(x)||x<0||(k==='percent'?x>100:!Number.isSafeInteger(x))))throw Error('Controlla percentuale, punteggio e quantità.')}}
function saveProfile(n,p){if(!names.includes(n))throw Error('Account non riconosciuto.');const user=norm(p.user);validateUser(user);validateValues(p.values);if(p.photo!==undefined&&p.photo!==null&&!photoOK(p.photo))throw Error('Foto non valida.');const at=p.at||new Date().toISOString();return transact(d=>{const old=d.accounts[n];if(old?.user&&old.user!==user&&old.user!==p.expectedUser)throw Error('Il profilo remoto è cambiato. Rileggi GitHub prima di sostituirlo.');if(old?.user&&old.user!==user&&!p.allowChange)throw Error('Conferma il cambio di profilo.');if(Object.entries(d.accounts).some(([k,a])=>k!==n&&norm(a.user)===user))throw Error('Profilo già associato a un altro account.');const prev=old?.user===user?old:{};
if(old&&p.baseline!==undefined){
 const last=[old.manual?.at(-1),old.publicLog?.at(-1),old.start].filter(x=>validAt(x?.at)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0];
 if((last?.at||'')!==p.baseline&&last?.at!==at)throw Error('Profilo aggiornato altrove. Annota le modifiche, scarta la bozza e rileggi i risultati prima di salvare.')
}
const a={...prev,user,start:prev.start||p.values,manual:[...(prev.manual||[]).filter(x=>x.at!==at),{...p.values,at}].sort((a,b)=>a.at.localeCompare(b.at)).slice(-60)};if(old?.user===user){const prior=[...(prev.manual||[]).slice(-1),...(prev.publicLog||[]).slice(-1)].sort((x,y)=>String(y.at).localeCompare(String(x.at)))[0]||prev.start||{};const delta={};for(const k of ['followers','sold','listings'])if(Number.isFinite(prior[k])&&Number.isFinite(p.values[k])&&prior[k]!==p.values[k])delta[k]=p.values[k]-prior[k];if(p.soldChange!==undefined){delete delta.sold;if(Number.isSafeInteger(p.soldChange)&&p.soldChange!==0)delta.sold=p.soldChange}if(Object.keys(delta).length){a.publicAlerts=[...(a.publicAlerts||[]),{at,...delta,source:'manual'}].slice(-80);a.soldPending=(a.soldPending||0)+Math.max(0,delta.sold||0)}}if(p.soldAnchor!==undefined){if(p.soldAnchor===null){a.kingSoldAnchor=null;a.kingSoldClearedAt=at}else{a.kingSoldAnchor=p.soldAnchor;delete a.kingSoldClearedAt}}if(p.photo!==undefined)a.photo=p.photo;d.accounts[n]=a})}
function savePhoto(n,user,photo){if(!names.includes(n)||!user)throw Error('Prima configura il profilo nel Monitor account eBay.');if(photo!==null&&!photoOK(photo))throw Error('Foto non valida.');return transact(d=>{const a=d.accounts[n];if(!a||a.user!==user)throw Error('Profilo non configurato o cambiato. Apri il Monitor account eBay.');a.photo=photo})}
function importSeed(seed){return transact(d=>{for(const n of names){const s=seed[n];if(!s)continue;const user=norm(s.user);validateUser(user);const values=Object.fromEntries(valueKeys.map(k=>[k,s[k]??null]));validateValues(values);if(Number.isSafeInteger(s.units)&&s.units>=0)values.units=s.units;if(d.accounts[n]){const existing=d.accounts[n];if(norm(existing.user)===user&&!Object.prototype.hasOwnProperty.call(existing,'photo')&&!localStorage.getItem('keImg'+n)&&photoOK(s.photo))existing.photo=s.photo;continue}if(Object.entries(d.accounts).some(([k,a])=>k!==n&&norm(a.user)===user))continue;d.accounts[n]={user,start:values,manual:[{...values,at:'2026-12-12'}]};if(photoOK(s.photo))d.accounts[n].photo=s.photo}})}
const draftKey=n=>key()+':draft:'+n;
async function getDraft(n){try{return await local(draftKey(n))||null}catch{return parse(localStorage.getItem(draftKey(n)),null)}}
async function setDraft(n,v){try{await local(draftKey(n),'readwrite',v);return true}catch{try{if(v===undefined)localStorage.removeItem(draftKey(n));else localStorage.setItem(draftKey(n),JSON.stringify(v));return true}catch{return false}}}
function picture(a,n){if(a&&Object.prototype.hasOwnProperty.call(a,'photo'))return photoOK(a.photo)?a.photo:null;return localStorage.getItem('keImg'+n)||null}
async function makePhoto(source){let img,release=()=>{};try{if(typeof source==='string'){img=new Image();img.src=source;await img.decode()}else{try{img=await createImageBitmap(source);release=()=>img.close()}catch{const u=URL.createObjectURL(source);release=()=>URL.revokeObjectURL(u);img=new Image();img.src=u;await img.decode()}}const c=document.createElement('canvas'),s=Math.min(img.width,img.height);if(!s)throw Error();for(const size of [220,180,144,112]){c.width=c.height=size;c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,size,size);for(const q of [.8,.65,.45]){const data=c.toDataURL('image/jpeg',q);if(photoOK(data))return data}}throw Error()}catch{throw Error('Foto non leggibile. Ritaglia il volto e usa JPEG o PNG.')}finally{release()}}
const publicUsers=['serda6262','kingintegratorialimentari','va_453875','tonykingintegratorialimentari'];
const publicFields=['followers','sold','listings','percent','score'];
const validAt=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));

// Contatore derivato: una registrazione KING per ID, non per pezzo. Nessuna scrittura degli ordini.
const ordersKey='king_europe_manager_EMERGENZA_2026_v1';
let ordersRaw,ordersCache=null;
function localOrders(){try{const raw=localStorage.getItem(ordersKey);if(raw!==ordersRaw){ordersRaw=raw;const d=JSON.parse(raw||'null');ordersCache=Array.isArray(d?.orders)?d.orders:null}return ordersCache}catch{return null}}
function saleAccount(o){const s=String(o?.platform??o?.accountName??o?.sellerAccount??o?.account??o?.store??'').toLowerCase();if(!/\bebay\b/.test(s))return null;if(/\bgiancarla\b/.test(s))return 'Giancarla';if(/\bvania\b/.test(s))return 'Vania';if(/\bserghei\b/.test(s))return 'Serghei';if(/\b(?:monene|tony\s+king|tonykingintegratorialimentari)\b/.test(s))return 'Monene';return null}
function saleTime(o){const raw=o?.createdAt??o?.created_at??o?.orderDate??o?.saleDate??o?.date; if(typeof raw==='number')return raw<1e11?raw*1000:raw;return Date.parse(raw||'')}
const validCount=x=>Number.isSafeInteger(x)&&x>=0;
function soldAnchor(a){if(a?.kingSoldClearedAt&&!a.kingSoldAnchor)return null;if(a?.kingSoldAnchor&&validCount(a.kingSoldAnchor.sold)&&validAt(a.kingSoldAnchor.at))return {sold:a.kingSoldAnchor.sold,at:a.kingSoldAnchor.at,credit:validCount(a.kingSoldAnchor.credit)?a.kingSoldAnchor.credit:0};const row=[...(a?.manual||[]),...(a?.publicLog||[])].filter(x=>validCount(x.sold)&&validAt(x.at)&&(!x.observed||x.observed.includes('sold'))).sort((x,y)=>Date.parse(y.at)-Date.parse(x.at))[0];if(row)return {sold:row.sold,at:row.at,credit:0};if(validCount(a?.start?.sold)&&validAt(a.start.at))return {sold:a.start.sold,at:a.start.at,credit:0};return null}
function soldProjection(a,n,orders=localOrders()){
 const anchor=soldAnchor(a);const seen=new Set(),keys=new Set();let registered=0,after=0;const available=Array.isArray(orders);
 for(const o of available?orders:[]){if(saleAccount(o)!==n||o.id==null||String(o.id)===''||seen.has(String(o.id)))continue;seen.add(String(o.id));const k=String(o.stockSaleKey||'').trim().toLowerCase();if(k&&keys.has(k))continue;if(k)keys.add(k);registered++;if(anchor&&saleTime(o)>Date.parse(anchor.at))after++}
 const credit=anchor?.credit||0,extra=Math.max(0,after-credit);
 const total=anchor?anchor.sold+extra:!a?.kingSoldClearedAt&&validCount(a?.start?.sold)?a.start.sold:null;
 return {anchor,registered:available?registered:null,after:available?after:null,extra:available?extra:0,remaining:Math.max(0,credit-after),total,available};
}
function makeSoldAnchor(a,n,total,at,creditInput,force=false,orders=localOrders()){
 const p=soldProjection(a,n,orders);if(total==null)return null;if(!validCount(total)||!validAt(at))throw Error('Totale venduti non valido.');
 if(!force&&total===p.total&&creditInput==null&&p.anchor)return p.anchor;
 const suggestion=p.total==null?0:Math.max(0,total-p.total)+p.remaining;
 const credit=creditInput==null?Math.min(total,suggestion):creditInput;
 if(!validCount(credit)||credit>total)throw Error('Le vendite già incluse devono essere comprese tra zero e il totale.');
 return {sold:total,at,credit};
}

function mergePublic(d,feed){
 if(feed?.schema!==1||!feed.results||typeof feed.results!=='object')throw Error('Formato risultati pubblici non valido.');
 let changed=false;
 for(const n of ['Serghei','Giancarla','Vania','Monene']){
  const a=d.accounts[n],u=norm(a?.user);if(!a||!publicUsers.includes(u))continue;
  const r=feed.results[u];if(!r||!validAt(r.attempt))continue;
  if(!a.attempt||Date.parse(r.attempt)>Date.parse(a.attempt)){
   a.attempt=r.attempt;a.publicStatus=typeof r.status==='string'?r.status.slice(0,200):'Controllo pubblico eseguito';a.error='';changed=true;
  }
  const log=a.publicLog||[],manual=a.manual||[];
  const newest=log.reduce((t,x)=>validAt(x.at)?Math.max(t,Date.parse(x.at)):t,0);
  const rows=(Array.isArray(r.history)?r.history:[]).filter(x=>validAt(x?.at)&&Date.parse(x.at)<=Date.parse(r.attempt)&&x.values&&typeof x.values==='object').sort((x,y)=>Date.parse(x.at)-Date.parse(y.at)).slice(-90);
  for(const row of rows){
   const time=Date.parse(row.at);if(time<=newest||log.some(x=>x.at===row.at))continue;
   // Do not turn old observations into new changes after a newer manual edit.
   const manualLatest=manual.at(-1)||a.start;if(validAt(manualLatest?.at)&&Date.parse(manualLatest.at)>=time)continue;
   const values={};for(const k of publicFields){const v=row.values[k];if(typeof v==='number'&&Number.isFinite(v)&&v>=0&&(k==='percent'?v<=100:Number.isSafeInteger(v)))values[k]=v;}
   if(!['followers','sold','listings'].some(k=>k in values))continue;
   const prior=[...manual,...log].filter(x=>validAt(x.at)&&Date.parse(x.at)<=time).sort((x,y)=>Date.parse(x.at)-Date.parse(y.at)).at(-1)||a.start||{};
   const delta={};for(const k of ['followers','sold','listings'])if(Number.isFinite(prior[k])&&k in values&&prior[k]!==values[k])delta[k]=values[k]-prior[k];
   const snapshot=Object.fromEntries(publicFields.map(k=>[k,prior[k]??null]));Object.assign(snapshot,values,{at:row.at,observed:Object.keys(values)});log.push(snapshot);changed=true;
   if(Object.keys(delta).length){a.publicAlerts=[...(a.publicAlerts||[]),{at:row.at,...delta,source:'public'}].slice(-80);a.soldPending=(a.soldPending||0)+Math.max(0,delta.sold||0)}
  }
  if(log.length)a.publicLog=log.slice(-180);
 }
 if(validAt(feed.lastRun)&&(!validAt(d.lastRun)||Date.parse(feed.lastRun)>Date.parse(d.lastRun))){d.lastRun=feed.lastRun;changed=true}
 return changed;
}

let warning='';
function reportWeb(d){
 const rows=['Serghei','Giancarla','Vania','Monene'].map(n=>d.accounts[n]).filter(a=>a?.user);
 const current=rows.filter(a=>validAt(a.attempt)&&validAt(d.lastRun));
 const ok=current.filter(a=>Date.parse(a.publicLog?.at(-1)?.at)===Date.parse(a.attempt)).length;
 const blocked=current.filter(a=>/non autorizzat/i.test(a.publicStatus)).length;
 return warning+(!d.lastRun?'Nessun controllo registrato':ok+'/4 profili letti da eBay all’ultimo controllo di ciascuno'+(blocked?' · '+blocked+' con lettura automatica disattivata nel workflow':'')+(ok<4?' · restano i valori salvati per i dati mancanti':''));
}
async function readPublic(){
 let feed;
 for(const url of ['https://api.github.com/repos/Bananaroot/king-europe-backup/contents/king-ebay-public.json?ref=main&t=','https://raw.githubusercontent.com/Bananaroot/king-europe-backup/main/king-ebay-public.json?t=']){
  try{
   const r=await fetch(url+Date.now(),{headers:{Accept:'application/vnd.github.raw+json'},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!r.ok)continue;
   const raw=await r.text();if(raw.length>500000)continue;
   const j=JSON.parse(raw);
   if(j?.schema===1&&validAt(j.lastRun)&&publicUsers.some(u=>validAt(j.results?.[u]?.attempt))){feed=j;break}
  }catch{}
 }
 warning=feed?'':'Risultati pubblici irraggiungibili · ultimo archivio SYNC · ';
 if(!feed)return transact(null,true);
 let merged=false;
 try{return await transact(d=>{merged=mergePublic(d,feed);return merged},true)}
 catch(e){
  if(!merged)throw e;
  const saved=await transact(null,true);
  warning='Archivio privato riletto · aggiornamento non confermato ('+e.message+') · ';
  return saved;
 }
}
const milestones={Serghei:[60,70],Monene:[20,30]};
function goals(n){
 try{const x=JSON.parse(localStorage.getItem(key()+':goals:'+n));if(Array.isArray(x)&&x.every(i=>Number.isSafeInteger(i)&&i>0&&i<=999999))return x}
 catch{}
 return milestones[n]||[]
}
function saveGoals(n,values){
 if(!names.includes(n)||values.length>2||values.some(i=>!Number.isSafeInteger(i)||i<1||i>999999)||values.length===2&&values[1]<=values[0])throw Error('Indica traguardi interi crescenti, da 1 a 999999.');
 localStorage.setItem(key()+':goals:'+n,JSON.stringify(values))
}
function trend(a,k){
 const seen=new Set(),rows=[...(a.manual||[]),...(a.publicLog||[])].filter(x=>validAt(x.at)&&Number.isFinite(x[k])&&(!x.observed||x.observed.includes(k))).sort((x,y)=>Date.parse(y.at)-Date.parse(x.at)).filter(x=>{const t=Date.parse(x.at);if(seen.has(t))return false;seen.add(t);return true});
 const newest=rows[0],previous=rows[1],first=rows.at(-1);
 return {last:newest?.at,previous:previous?.at,first:first?.at,delta:previous?newest[k]-previous[k]:null,total:previous?newest[k]-first[k]:null}
}
function change(v){return v==null?'—':(v>0?'+':'')+v}
function progress(n,a,v){
 const list=goals(n),active=Number.isSafeInteger(v.listings)?v.listings:null;
 const target=list.find(i=>i>active)||list.at(-1),s=trend(a,'sold'),l=trend(a,'listings');
 const date=t=>new Date(t).toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit'});
 function diff(x){return x.delta==null?'In attesa di confronto':change(x.delta)+' dal '+date(x.previous)+' al '+date(x.last)}
 let info='<div style="font-size:12px;line-height:1.55;color:#31546b;text-align:left;width:100%;padding:5px 8px;box-sizing:border-box">Venduti · '+diff(s)+'<br>Attive · '+diff(l);
 if(list.length){
  info+='<div style="margin-top:7px;color:#0a665c;font-weight:750">Traguardi · '+list.join(' → ')+'</div>';
  if(active==null)info+='Aggiorna le inserzioni';
  else info+='<progress style="width:100%;height:10px;display:block;accent-color:#08756b;margin:5px 0" aria-label="Inserzioni attive" value="'+Math.min(active,target)+'" max="'+target+'"></progress>'+(active>=target?'Traguardo raggiunto':(target-active)+' da pubblicare per arrivare a '+target)
 }
 return info+'</div>'
}
function report(d){return 'Modalità manuale · venduti aggiornati dagli ordini KING registrati'}
function readSaved(){return transact(null,true)}
window.KingEbayProfiles={trend,change,goals,saveGoals,progress,report,reportWeb,names,key,requestCheck,workflowUrl,memory,hydrate,read:readSaved,readPublic,transact,saveProfile,savePhoto,importSeed,norm,validateUser,validateValues,picture,makePhoto,getDraft,setDraft,soldProjection,makeSoldAnchor};
})();
