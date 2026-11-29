#!/usr/bin/env python3
"""KING BEST SELLER - sostituisce SOLO la funzione kingRenderSalesDashboard() in index.html.
Esecuzione: python3 APPLICA_PATCH.py /percorso/alla/cartella/del/sito
Non tocca altri file; crea index.html.PRIMA_BESTSELLER.bak prima di salvare.
"""
from pathlib import Path
import sys, shutil
if len(sys.argv)!=2:
 print("Uso: python3 APPLICA_PATCH.py /percorso/cartella/sito");sys.exit(1)
index=Path(sys.argv[1])/'index.html'
if not index.is_file():
 print('ERRORE: index.html non trovato:',index);sys.exit(2)
s=index.read_text(encoding='utf-8')
needle='function kingRenderSalesDashboard(){'
end='\nfunction render(){'
a=s.find(needle);b=s.find(end,a)
if a<0 or b<0 or s.find(needle,a+1)>=0:
 print('ERRORE: funzione non trovata univocamente. File NON modificato.');sys.exit(3)
patch=(Path(__file__).parent/'king_best_seller_function.js').read_text(encoding='utf-8').rstrip()
if s[a:b].strip()==patch.strip():
 print('Il BEST SELLER e\' gia corretto: nessuna modifica.');sys.exit(0)
backup=index.with_name('index.html.PRIMA_BESTSELLER.bak')
if backup.exists():
 print('ERRORE: esiste gia backup, nessuna modifica:',backup);sys.exit(4)
shutil.copy2(index,backup)
index.write_text(s[:a]+patch+s[b:],encoding='utf-8')
print('Corretto SOLO il BEST SELLER. Backup in',backup)
