const folder=new URL('./',self.location.href).href;
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const page=pages.find(p=>p.frameType==='top-level'&&[folder,folder+'index.html'].includes(p.url.split(/[?#]/)[0]));
  return page?page.focus():self.clients.openWindow(folder);
 })());
});

self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('push',event=>{
 let p={};
 try{p=event.data.json()||{}}catch{}
 const body=typeof p.body==='string'?p.body.slice(0,600):'Apri KING per controllare gli aggiornamenti.';
 event.waitUntil(self.registration.showNotification('KING EURO BACKUP',{body,tag:p.test?'king-remote-test':'king-remote'}))
});
