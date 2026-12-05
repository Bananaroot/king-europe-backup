#!/usr/bin/env python3
# Applica solo la panoramica account alla copia index.html piu' recente.
from pathlib import Path
import sys
p=Path(sys.argv[1] if len(sys.argv)>1 else 'index.html')
if not p.exists(): raise SystemExit('index.html non trovato: passa il percorso corretto.')
s=p.read_text(encoding='utf-8')
if 'KING HOME ACCOUNT PANORAMA v1' in s: raise SystemExit('Patch gia presente, nessuna modifica.')
root=Path(__file__).parent
css=(root/'king-ebay-home-styles.css').read_text(encoding='utf-8')
js=(root/'king-ebay-home-addon.js').read_text(encoding='utf-8')
html='\n<!-- KING HOME ACCOUNT PANORAMA v1: le vendite restano nell\'archivio ordini esistente -->\n<div class="card king-ebay-panel" id="kingEbayPanel">\n <div class="king-ebay-header">\n  <div><div class="eyebrow">EBAY · I TUOI TRE NEGOZI</div><h3 style="margin:8px 0 0">📊 Vendite per account</h3><p>Una panoramica degli ordini registrati. Tocca un account per i dettagli.</p></div>\n  <span class="king-ebay-total" id="kingEbayTotal">Calcolo vendite…</span>\n </div>\n <div class="king-ebay-cards" id="kingEbayCards" aria-label="Seleziona un account eBay"></div>\n <div class="king-ebay-details" id="kingEbayDetails" aria-live="polite" hidden></div>\n <small id="kingEbayUnassigned" style="display:block;margin-top:8px"></small>\n</div>\n'
anchors=['</style>','<div class="card">\n<div class="eyebrow">EUROPEAN NETWORK</div>','function render(){','$("totalOrders").textContent=db.orders.length;']
for a in anchors:
 if s.count(a)!=(1 if a!='</style>' else s.count(a)): raise SystemExit('Punto di inserimento mancante o duplicato: '+a[:65]+'. Nessun file modificato.')
backup=p.with_suffix('.html.bak')
if backup.exists(): raise SystemExit(str(backup)+' esiste gia; salva o rinomina il backup prima di ripetere.')
backup.write_text(s,encoding='utf-8')
s=s.replace('</style>',css+'\n</style>',1)
s=s.replace(anchors[1],html+'\n'+anchors[1],1)
s=s.replace('function render(){',js+'\nfunction render(){',1)
s=s.replace(anchors[3],anchors[3]+'\nkingEbaySummaryRender();',1)
p.write_text(s,encoding='utf-8')
print('OK: aggiunto solo il riquadro di home. Backup: '+str(backup))
