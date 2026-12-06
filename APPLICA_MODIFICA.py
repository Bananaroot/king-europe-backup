#!/usr/bin/env python3
# KING EUROPE BACKUP — patch di interfaccia: solo negozi e navigazione riordino.
# Non legge/scrive archivi vendite o database.
import argparse
from pathlib import Path

BLOCK_START = '<div class="card"><h3>🛍️ I nostri negozi</h3>'
BLOCK_END = '<div class="card"><h3>🏭 Fornitori di acquisto collegati</h3>'
MARKETING_ANCHOR = '<section id="marketing" class="page">\n<div class="card hero"><div class="eyebrow">MARKETING WORKSPACE</div><h2 style="margin-top:10px">📣 Marketing e negozi</h2>\n<p>Registra i tuoi account e le attività di marketing per eBay, Etsy, OstroVit e altri siti. Le visite, i preferiti e i mi piace sono valori annotati da te, non azioni automatiche sulle piattaforme.</p></div>'
HOME_ANCHOR = '<div class="stat"><b id="totalOrders">0</b><small>Ordini</small></div>\n</div>\n</div>'
ORDER_ANCHOR = '<h2>🛒 Ordini eBay / Etsy</h2>\n<p>Registra gli ordini senza inserire dati personali dei clienti.</p>'
REORDER_ANCHOR = '<div class="card"><h3>🛒 Riordino intelligente · Magazzino</h3>'
START_ANCHOR = 'showPage(currentPage);\n// Unico ritorno Home'
NAV_ANCHOR = ' window.scrollTo(0,0);\n return true;'
RENDER_ANCHOR = '$("totalOrders").textContent=db.orders.length;\nkingEbaySummaryRender();'

SHOP_DETAILS_PREFIX = '''<details class="card" id="kingShopManageDetails">
<summary style="cursor:pointer;font-size:16px;font-weight:750;color:#286e94;padding:4px 0">🛍️ Gestisci negozi eBay / Etsy (facoltativo)</summary>
<div style="margin-top:14px">'''
SHOP_DETAILS_SUFFIX = '</div>\n</details>'
HOME_TILE = '''
<!-- KING EXTRA: secondo ingresso al RIORDINO INTELLIGENTE, stessa lista originale -->
<a class="king-bestseller-tile" href="?page=centro&focus=riordino" aria-label="Apri Riordino intelligente"><span class="king-bestseller-trophy">🛒</span><span class="king-bestseller-copy"><strong>RIORDINO INTELLIGENTE</strong><small id="kingHomeReorderCounts">Controlla prodotti esauriti e ultimi pezzi</small></span><span class="king-bestseller-arrow">❯</span></a>
'''
ORDER_LINK = '''
<div class="actions" style="margin:12px 0"><a class="btn" href="?page=centro&focus=riordino">🛒 Apri Riordino intelligente →</a></div>'''
INITIAL_FOCUS = '''showPage(currentPage);
// Apertura da URL diretto: il pannello RIORDINO è già esistente e rimane unico.
if(currentPage==='centro' && params.get('focus')==='riordino'){
 window.addEventListener('load',()=>{
  const target=document.getElementById('kingReorderCard');
  if(target)target.scrollIntoView({block:'start'});
 },{once:true});
}
// Unico ritorno Home'''
NAV_FOCUS = ''' window.scrollTo(0,0);
 if(page==='centro' && target.searchParams.get('focus')==='riordino'){
  requestAnimationFrame(()=>{
   const panel=document.getElementById('kingReorderCard');
   if(panel)panel.scrollIntoView({behavior:'smooth',block:'start'});
  });
 }
 return true;'''
RENDER_COUNTS = '''$("totalOrders").textContent=db.orders.length;
// Solo visualizzazione: gli stessi dati del Riordino intelligente.
const reorderSummary=document.getElementById('kingHomeReorderCounts');
if(reorderSummary){
 const stockRows=Array.isArray(db.stock)?db.stock:[];
 const empty=stockRows.filter(x=>Math.max(0,Number(x.qty)||0)===0).length;
 const last=stockRows.filter(x=>Math.max(0,Number(x.qty)||0)===1).length;
 reorderSummary.textContent=`🔴 ${empty} esauriti · 🟡 ${last} con 1 pezzo · Apri la lista`;
}
kingEbaySummaryRender();'''

def exactly_one(s, anchor, label):
    n=s.count(anchor)
    if n!=1:
        raise ValueError(f'NON applicato: atteso 1 riferimento {label}, trovati {n}. File forse aggiornato: confronta prima le modifiche.')

def patch_html(s):
    if 'KING EXTRA: secondo ingresso al RIORDINO INTELLIGENTE' in s:
        raise ValueError('File già modificato: non applicare la patch due volte.')
    for a,l in [(BLOCK_START,'inizio negozi'),(BLOCK_END,'fine negozi'),(MARKETING_ANCHOR,'marketing'),(HOME_ANCHOR,'home'),(ORDER_ANCHOR,'pagina ordini'),(REORDER_ANCHOR,'riordino'),(START_ANCHOR,'navigazione iniziale'),(NAV_ANCHOR,'navigazione interna'),(RENDER_ANCHOR,'render home')]:
        exactly_one(s,a,l)
    # Il pannello negozi mantiene lo stesso ID e le stesse funzioni: spostamento solo del markup.
    start=s.index(BLOCK_START)
    end=s.index(BLOCK_END,start)
    shop_block=s[start:end].strip()
    s=s[:start]+s[end:]
    # Sostituisce il riferimento testuale a "sopra", non più vero.
    old_note='I negozi eBay/Etsy sopra sono invece canali di vendita.'
    if old_note in s:
        s=s.replace(old_note,'I negozi eBay/Etsy sono canali di vendita e si gestiscono nella sezione Marketing e negozi.',1)
    s=s.replace(MARKETING_ANCHOR,MARKETING_ANCHOR+'\n'+SHOP_DETAILS_PREFIX+'\n'+shop_block+'\n'+SHOP_DETAILS_SUFFIX,1)
    # Aggiunge un ingresso rapido in home (nessuna duplicazione del motore di riordino).
    s=s.replace(HOME_ANCHOR,HOME_ANCHOR+HOME_TILE,1)
    s=s.replace(ORDER_ANCHOR,ORDER_ANCHOR+ORDER_LINK,1)
    s=s.replace(REORDER_ANCHOR,'<div class="card" id="kingReorderCard"><h3>🛒 Riordino intelligente · Magazzino</h3>',1)
    s=s.replace(START_ANCHOR,INITIAL_FOCUS,1)
    s=s.replace(NAV_ANCHOR,NAV_FOCUS,1)
    s=s.replace(RENDER_ANCHOR,RENDER_COUNTS,1)
    assert s.count('id="kingLabShops"')==1
    assert s.count('id="kingReorderList"')==1
    assert s.count('id="kingReorderCard"')==1
    assert s.count('KING EXTRA: secondo ingresso al RIORDINO INTELLIGENTE')==1
    return s

def main():
    p=argparse.ArgumentParser(description='Patch mirata di interfaccia KING EUROPE')
    p.add_argument('input',help='Percorso dell index.html attuale, esportato dal tuo repository')
    p.add_argument('-o','--output',help='Percorso risultato (default index_PATCH.html)')
    args=p.parse_args()
    src=Path(args.input)
    out=Path(args.output or src.with_name('index_PATCH.html'))
    content=src.read_text(encoding='utf-8-sig')
    result=patch_html(content)
    out.write_text(result,encoding='utf-8')
    print('Creato:',out,'— Nessun file dati alterato.')
if __name__=='__main__':main()
