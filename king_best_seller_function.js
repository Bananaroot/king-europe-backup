function kingRenderSalesDashboard(){
 // KING PATCH BEST SELLER v2: conteggio cumulativo per articolo, senza alterare ordini/scorte.
 const target=$('kingSalesLeaderboard'),summary=$('kingSalesSummary');if(!target||!summary)return;
 const period=$('kingSalesPeriod')?.value||'all',sort=$('kingSalesSort')?.value||'qty';
 const now=Date.now(),cutoff=period==='all'?0:now-Number(period)*86400000;
 const stocks=Array.isArray(db.stock)?db.stock:[],products=Array.isArray(db.products)?db.products:[];
 const normal=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('it-IT').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
 const getSku=x=>String(x?.catalogSku||x?.sku||x?.productSku||'').trim().toLowerCase();
 const readDate=o=>{
  const raw=o.orderDate||o.saleDate||o.date||o.createdAt||o.created_at||o.dataOrdine||o.data||'';
  if(typeof raw==='number')return raw<1e11?raw*1000:raw;
  const str=String(raw).trim();const it=str.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})(?:\s|$)/);
  if(it){const d=new Date(+it[3],+it[2]-1,+it[1],12);return d.getFullYear()===+it[3]&&d.getMonth()===+it[2]-1&&d.getDate()===+it[1]?d.getTime():NaN;}
  return str?Date.parse(str):NaN;
 };
 const byId=(arr,id)=>id==null?null:arr.find(x=>String(x.id)===String(id))||null;
 const bySku=(arr,sku)=>sku?arr.find(x=>getSku(x)===sku)||null:null;
 const byName=(arr,name)=>name?arr.find(x=>normal(x.name)===name)||null:null;
 const items=new Map();let orders=0,units=0,knownProfit=0,pricedUnits=0,undated=0,unmatched=0;
 for(const o of db.orders||[]){
  if(!o||typeof o!=='object')continue;
  const timestamp=readDate(o);
  if(period!=='all'&&(!Number.isFinite(timestamp)||timestamp<cutoff||timestamp>now))continue;
  if(!Number.isFinite(timestamp))undated++;
  const lines=Array.isArray(o.items)&&o.items.length?o.items:[o];
  let used=false;
  for(const line of lines){
   if(!line||typeof line!=='object')continue;
   const rawQty=line.qty??line.quantity??line.units??(lines.length===1?o.qty??o.quantity??o.units:null);
   const qty=typeof rawQty==='string'?Number(rawQty.trim().replace(',','.')):Number(rawQty);
   if(!Number.isFinite(qty)||qty<=0)continue;
   const stockId=line.stockId??line.stockItemId??line.product??(lines.length===1?o.product:null);
   const productId=line.catalogProductId??line.productId;
   const sku=getSku(line);
   const providedName=normal(line.productName||line.name||line.title||o.productName||'');
   let st=byId(stocks,stockId)||bySku(stocks,sku)||byName(stocks,providedName);
   let p=byId(products,productId)||byId(products,stockId)||bySku(products,sku)||bySku(products,getSku(st))||byName(products,normal(st?.name||''))||byName(products,providedName);
   if(!st&&p)st=bySku(stocks,getSku(p))||byName(stocks,normal(p.name));
   const name=String(p?.name||st?.name||line.productName||line.name||line.title||o.productName||'').trim();
   // Il nome completo distingue formulazioni/confezioni; SKU diversi dello STESSO nome non sdoppiano la classifica.
   // Senza alcun nome disponibile non si uniscono prodotti sconosciuti tra loro.
   const full=normal(name);
   const key=full?'name:'+full:sku?'sku:'+sku:'unknown:'+String(stockId??productId??o.id??o.ref??'non_identificato');
   if(!full)unmatched++;
   if(!items.has(key))items.set(key,{name:name||('Prodotto da identificare · '+String(stockId??productId??o.ref??'')),qty:0,orders:0,profit:0,pricedQty:0});
   const row=items.get(key);row.qty+=qty;row.orders++;units+=qty;used=true;
   const rawSale=line.saleUnitPrice??line.unitPrice??(lines.length===1?o.saleUnitPrice:null)??p?.saleUnitPrice;
   const sale=rawSale==null||rawSale===''?null:Number(rawSale),cost=kingSalesCost(p);
   if(sale!==null&&Number.isFinite(sale)&&cost!==null){const margin=(sale-cost)*qty;row.profit+=margin;row.pricedQty+=qty;knownProfit+=margin;pricedUnits+=qty;}
  }
  if(used)orders++;
 }
 const list=[...items.values()].sort((a,b)=>sort==='profit'?b.profit-a.profit||b.qty-a.qty:b.qty-a.qty||b.profit-a.profit);
 const boxes=[['Ordini',orders],['Pezzi venduti',units],['Margine stimato*',pricedUnits?kingSalesEuro(knownProfit):'—']];
 summary.innerHTML=boxes.map(([label,val])=>`<div class="stat"><b style="font-size:21px">${esc(String(val))}</b><small>${esc(label)}</small></div>`).join('');
 if(!list.length){target.innerHTML='<p>Nessuna vendita registrata per il periodo selezionato.</p>';return;}
 const max=Math.max(1,...list.map(x=>sort==='profit'?Math.max(0,x.profit):x.qty));
 target.innerHTML=`<h4 style="margin:14px 0 9px">${sort==='profit'?'💰 Prodotti per margine':'🏆 Top prodotti venduti'}</h4>`+list.slice(0,10).map((x,i)=>{
  const width=Math.max(0,Math.min(100,100*(sort==='profit'?Math.max(0,x.profit):x.qty)/max));
  const badge=i===0?' 👑 THE BEST SELLER':'';
  return `<div style="padding:9px 0;border-bottom:1px solid #dce8f0"><div style="display:flex;justify-content:space-between;gap:9px;align-items:start"><strong style="font-size:13px;overflow-wrap:anywhere">${i+1}. ${esc(x.name)}${badge}</strong><b style="white-space:nowrap">${sort==='profit'&&x.pricedQty?kingSalesEuro(x.profit):x.qty+' pz'}</b></div><div style="height:9px;background:#e3edf5;border-radius:9px;overflow:hidden;margin-top:7px"><div style="height:100%;width:${width}%;background:${i===0?'#27799e':'#85b5d0'};border-radius:9px"></div></div><small>${x.orders} righe vendute · ${x.qty} pezzi${x.pricedQty?' · margine stimato '+kingSalesEuro(x.profit)+' su '+x.pricedQty+' pezzi':' · margine non calcolabile'}</small></div>`;
 }).join('')+`<small style="display:block;margin-top:9px">*Margine calcolato su ${pricedUnits} pezzi con entrambi i prezzi noti, su ${units} venduti.${period==='all'&&undated?' '+undated+' ordini senza data inclusi.':''}${unmatched?' '+unmatched+' righe senza nome prodotto da verificare.':''} Le commissioni e le spese non sono sottratte.</small>`;
}
