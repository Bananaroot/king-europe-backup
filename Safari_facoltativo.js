function kepExtract(root){
 const pick=s=>(root.querySelector(s)?.textContent||'').trim();
 const title=pick('.x-item-title__mainTitle, h1')||root.querySelector('meta[property="og:title"]')?.content;
 const pairs=[...root.querySelectorAll('.ux-layout-section-evo__item--table-view dl, .ux-labels-values')].map(x=>[x.querySelector('dt'),x.querySelector('dd')]).filter(([a,b])=>a&&b).map(([a,b])=>a.textContent.trim()+': '+b.textContent.trim());
 const desc=root.querySelector('#ds_div, .d-item-description, [itemprop="description"]:not(meta)');
 const price=root.querySelector('meta[itemprop="price"],meta[property="product:price:amount"]')?.content;
 const image=root.querySelector('meta[property="og:image"]')?.content;
 const category=pick('.seo-breadcrumb-text:last-child, .breadcrumbs li:last-child');
 if(price)pairs.push('Prezzo: '+price);
 if(image&&/^https:\/\//i.test(image))pairs.push('Foto eBay: '+image);
 if(category)pairs.push('Categoria: '+category);
 const body=desc?.innerText||desc?.textContent||'';
 return [title?'Titolo: '+title:'',pairs.length?'Specifiche dell’oggetto\n'+[...new Set(pairs)].join('\n'):'',body?'Descrizione:\n'+body:''].filter(Boolean).join('\n')
}

const number=location.pathname.match(/^\/(?:itm|itmdesc)\/(?:[^/]+\/)?(\d{9,14})(?:\/|$)/);
if(!number||!/(^|\.)(ebay\.(it|com|de|es|fr|co\.uk)|ebaydesc\.com)$/i.test(location.hostname))completion('');
else {
 let text=kepExtract(document);
 try{
  const body=document.querySelector('#desc_ifr')?.contentDocument?.body?.innerText;
  if(body&&!text.includes('Descrizione:\n'))text+='\nDescrizione:\n'+body
 }catch{}
 completion('Oggetto eBay '+number[1]+'\n'+text)
}
