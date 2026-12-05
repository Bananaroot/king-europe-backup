
/* KING HOME ACCOUNT PANORAMA v1 — LEGGI SOLO db.orders, non modificare ordini o scorte. */
let kingEbaySelected='';
function kingEbayAccountOf(order){
 const raw=String(order?.platform??order?.accountName??order?.sellerAccount??order?.account??order?.store??'');
 const key=raw.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(!/\bebay\b/.test(key))return null;
 if(/\bgiancarla\b/.test(key))return 'Giancarla';
 if(/\bvania\b/.test(key))return 'Vania';
 if(/\bserghei\b/.test(key))return 'Serghei';
 return 'Non assegnato';
}
function kingEbayReadQty(line){
 const raw=line?.qty??line?.quantity??line?.units;
 if(raw===null||raw===undefined||raw==='')return 0;
 const n=Number(typeof raw==='string'?raw.trim().replace(',','.'):raw);
 return Number.isFinite(n)&&n>0?n:0;
}
function kingEbayOrderLines(order){
 const lines=Array.isArray(order?.items)&&order.items.length?order.items:[order];
 return lines.filter(line=>line&&typeof line==='object').map(line=>{
  const id=line.stockId??line.product??line.stockItemId??order.product;
  const p=(db.stock||[]).find(x=>String(x.id)===String(id));
  const qty=kingEbayReadQty(line)||(lines.length===1?kingEbayReadQty(order):0);
  return {name:String(line.productName||line.name||line.title||p?.name||order.productName||'Prodotto da identificare'),qty};
 });
}
function kingEbayDate(order){
 const raw=order.orderDate||order.saleDate||order.date||order.createdAt||order.created_at||'';
 if(!raw)return {ts:0,label:'Data da verificare'};
 let date;
 if(typeof raw==='number')date=new Date(raw<1e11?raw*1000:raw);
 else{
  const it=String(raw).match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  date=it?new Date(+it[3],+it[2]-1,+it[1]):new Date(raw);
 }
 return Number.isFinite(date.getTime())?{ts:date.getTime(),label:date.toLocaleDateString('it-IT')}:{ts:0,label:'Data da verificare'};
}
function kingEbayAggregate(){
 const names=['Giancarla','Vania','Serghei','Non assegnato'];
 const groups=Object.fromEntries(names.map(name=>[name,{name,orders:0,units:0,rows:0,unquantified:0,items:new Map(),recent:[]}]));
 for(const o of (Array.isArray(db.orders)?db.orders:[])){
  const name=kingEbayAccountOf(o);if(!name)continue;
  const group=groups[name];group.orders++;
  const lines=kingEbayOrderLines(o);let pieces=0;
  for(const line of lines){
   if(!(line.qty>0)){group.unquantified++;continue;}
   pieces+=line.qty;group.rows++;
   const key=line.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
   const found=group.items.get(key)||{name:line.name,qty:0};found.qty+=line.qty;group.items.set(key,found);
  }
  group.units+=pieces;
  const date=kingEbayDate(o);
  group.recent.push({date:date.label,ts:date.ts,lines,pieces});
 }
 for(const name of names)groups[name].recent.sort((a,b)=>b.ts-a.ts);
 return groups;
}
function kingEbaySelect(name){
 kingEbaySelected=kingEbaySelected===name?'':name;
 kingEbaySummaryRender();
}
function kingEbaySummaryRender(){
 const root=$('kingEbayPanel'),cards=$('kingEbayCards'),totalEl=$('kingEbayTotal'),details=$('kingEbayDetails'),unassigned=$('kingEbayUnassigned');
 if(!root||!cards||!totalEl||!details||!unassigned)return;
 const groups=kingEbayAggregate(),names=['Giancarla','Vania','Serghei'];
 const count=Object.values(groups).reduce((s,g)=>s+g.orders,0);
 const totalPieces=Object.values(groups).reduce((s,g)=>s+g.units,0);
 const max=Math.max(1,...names.map(n=>groups[n].orders));
 totalEl.textContent=`${count} ordini eBay · ${totalPieces} pezzi`;
 cards.innerHTML=names.map(n=>{
  const g=groups[n],active=kingEbaySelected===n;
  return `<button type="button" class="king-ebay-card" aria-expanded="${active}" aria-controls="kingEbayDetails" onclick="kingEbaySelect('${n}')"><span class="king-ebay-name">🛍️ ${n}</span><span class="king-ebay-num">${g.orders}</span><span class="king-ebay-caption">ordini</span><span class="king-ebay-pieces">${g.units} pezzi venduti</span><span class="king-ebay-bar"><span style="width:${100*g.orders/max}%"></span></span></button>`;
 }).join('');
 if(groups['Non assegnato'].orders){
  unassigned.textContent=`⚠️ ${groups['Non assegnato'].orders} ordini eBay senza account riconoscibile (${groups['Non assegnato'].units} pezzi): restano nel totale, ma non sono attribuiti a Giancarla, Vania o Serghei.`;
 }else unassigned.textContent='I dati si aggiornano con gli ordini salvati; non viene creato un archivio separato.';
 if(!kingEbaySelected||!groups[kingEbaySelected]){details.hidden=true;details.innerHTML='';return;}
 const g=groups[kingEbaySelected];details.hidden=false;
 const top=[...g.items.values()].sort((a,b)=>b.qty-a.qty||a.name.localeCompare(b.name,'it')).slice(0,6);
 const recent=g.recent.slice(0,5);
 const latest=g.recent.length?g.recent[0].date:'—';
 details.innerHTML=`<h4>🛍️ Account eBay · ${esc(kingEbaySelected)}</h4><div class="king-ebay-stats"><div><strong>${g.orders}</strong><small>Ordini</small></div><div><strong>${g.units}</strong><small>Pezzi</small></div><div><strong>${g.items.size}</strong><small>Prodotti diversi</small></div></div><p class="king-ebay-detail-note">Ultima registrazione: ${esc(latest)}${g.unquantified?' · '+g.unquantified+' righe senza quantità verificabile':''}</p><div class="king-ebay-two"><div><h5>🏆 Prodotti più venduti</h5><ul>${top.length?top.map(x=>`<li>${esc(x.name)} · <b>${x.qty} pz</b></li>`).join(''):'<li>Nessun prodotto ancora registrato</li>'}</ul></div><div><h5>📦 Ultimi ordini</h5><ul>${recent.length?recent.map(o=>`<li><b>${esc(o.date)}</b> · ${esc(o.lines.map(x=>x.name+' × '+(x.qty||'?')).join('; '))}</li>`).join(''):'<li>Nessun ordine registrato</li>'}</ul></div></div><div class="actions"><a class="btn small" href="./ordine-rapido.html#historySection">📋 Apri ordini registrati →</a><button type="button" class="btn small" onclick="kingEbaySelect('${kingEbaySelected}')">Chiudi dettagli</button></div><p class="king-ebay-detail-note">Le vendite dei tre account vengono contate separatamente; un ordine multiprodotto vale un ordine e tutti i suoi pezzi. Nessuna scorta viene modificata.</p>`;
}
