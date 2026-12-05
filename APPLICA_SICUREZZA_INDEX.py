#!/usr/bin/env python3
# KING EUROPE - Applica patch agli HTML ATTUALI presenti nella cartella, con backup automatico.
from pathlib import Path
import sys

def replace_once(t, old, new, label):
    n=t.count(old)
    if n!=1:raise RuntimeError(f"{label}: punto non trovato univocamente (trovati {n}). File NON modificato.")
    return t.replace(old,new,1)

def patch(text, specs):
    for label,old,new in specs:
        text=replace_once(text,old,new,label)
    return text

def main():
    base=Path(sys.argv[1] if len(sys.argv)>1 else '.').resolve()
    for filename,specs in PATCHES.items():
        path=base/filename
        if not path.exists():raise RuntimeError(f"File mancante: {path}")
        old=path.read_text(encoding='utf-8')
        if 'KING MULTI: carrello in memoria' in old or 'KING MULTI: restituisci ogni articolo' in old:
            print('Gia applicata:',filename);continue
        new=patch(old,specs)
        bak=path.with_name(filename+'.prima_multi.bak')
        if bak.exists():raise RuntimeError(f"Backup {bak.name} gia esistente: interrompo per sicurezza.")
        bak.write_text(old,encoding='utf-8')
        path.write_text(new,encoding='utf-8')
        print('Aggiornato:',filename,'| backup:',bak.name)

PATCHES = {'index.html': [('Segmento 1', ' if(order&&order.stockDeducted===true){\n  const stock=db.stock.find(x=>String(x.id)===String(order.product));\n  if(stock)stock.qty=Math.max(0,Number(stock.qty)||0)+Math.max(1,Math.floor(Number(order.qty)||1));\n }\n}\n', " if(order&&order.stockDeducted===true){\n   if(Array.isArray(order.items)&&order.items.length){\n    // KING MULTI: restituisci ogni articolo, mai il totale al primo prodotto.\n    const refunds=new Map();\n    for(const line of order.items){\n     if(line.stockDeducted===false)continue;\n     const stock=db.stock.find(x=>String(x.id)===String(line.stockId||line.product));\n     const count=Number(line.qty??line.quantity);\n     if(!stock||!Number.isInteger(count)||count<1){alert('Impossibile eliminare questo ordine multiprodotto: mancano collegamenti sicuri al magazzino. Nessuna modifica.');return;}\n     const id=String(stock.id),entry=refunds.get(id)||{stock,count:0};entry.count+=count;refunds.set(id,entry);\n    }\n    for(const entry of refunds.values())entry.stock.qty=Math.max(0,Number(entry.stock.qty)||0)+entry.count;\n   }else{\n    const stock=db.stock.find(x=>String(x.id)===String(order.product));\n    if(stock)stock.qty=Math.max(0,Number(stock.qty)||0)+Math.max(1,Math.floor(Number(order.qty)||1));\n   }\n  }\n}\n"), ('Segmento 2', 'function editOrderFull(id){\n const x=db.orders.find(a=>String(a.id)===String(id));if(!x)return;\n editingOrderId=x.id;$("oRef").value=x.ref;$("oPlatform").value=x.platform;\n', 'function editOrderFull(id){\n  const x=db.orders.find(a=>String(a.id)===String(id));if(!x)return;\n  if(Array.isArray(x.items)&&x.items.length){alert(\'Questo ordine contiene più prodotti. Per evitare scarichi scorretti non è modificabile con il modulo a prodotto singolo. Puoi eliminarlo (le scorte vengono ripristinate) e registrarlo nuovamente da Ordine Rapido.\');return;}\n editingOrderId=x.id;$("oRef").value=x.ref;$("oPlatform").value=x.platform;\n'), ('Segmento 3', ' const current=editingOrderId?db.orders.find(x=>String(x.id)===String(editingOrderId)):null;\n const qty=Math.max(1,Math.floor(nval("oQty",1)));\n', ' const current=editingOrderId?db.orders.find(x=>String(x.id)===String(editingOrderId)):null;\n  if(current&&Array.isArray(current.items)&&current.items.length)return alert(\'Ordine multiprodotto: modifica bloccata per proteggere le scorte.\');\n const qty=Math.max(1,Math.floor(nval("oQty",1)));\n'), ('Segmento 4', 'const box=getBox(p?.boxId);\nconst available=p&&Number(p.qty)>=Number(x.qty);\n\n', 'const box=getBox(p?.boxId);\nconst available=Array.isArray(x.items)&&x.items.length\n   ? x.items.every(i=>{const s=db.stock.find(s=>String(s.id)===String(i.stockId||i.product));return s&&Number(s.qty)>=Number(i.qty);})\n   :p&&Number(p.qty)>=Number(x.qty);\n\n'), ('Segmento 5', '${flag(x.country)} ${esc(name(x.country))}\n· ${esc(p?.name||"Prodotto eliminato")} × ${x.qty}${x.saleUnitPrice!=null?" · Vendita € "+fmt(Number(x.saleUnitPrice)*Number(x.qty)):""}\n</small>\n', '${flag(x.country)} ${esc(name(x.country))}\n· ${Array.isArray(x.items)&&x.items.length\n   ? x.items.map(i=>esc(i.productName||db.stock.find(s=>String(s.id)===String(i.stockId||i.product))?.name||\'Prodotto\')+\' × \'+Number(i.qty||0)).join(\' · \')\n   : esc(p?.name||"Prodotto eliminato")+\' × \'+x.qty+(x.saleUnitPrice!=null?" · Vendita € "+fmt(Number(x.saleUnitPrice)*Number(x.qty)):"")}\n</small>\n'), ('Segmento 6', '<small>\n📦 ${esc(box?.name||"Senza scatola")}\n· ${esc(boxLocation(box))}\n</small>\n', '<small>\n📦 ${Array.isArray(x.items)&&x.items.length?\'Ordine multiprodotto\':esc(box?.name||"Senza scatola")}\n· ${Array.isArray(x.items)&&x.items.length?\'Controlla ubicazioni dei singoli prodotti\':esc(boxLocation(box))}\n</small>\n')]}
if __name__=='__main__':
 try: main()
 except Exception as e: print('ERRORE:',e);sys.exit(1)
