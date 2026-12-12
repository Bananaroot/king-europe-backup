const folder=new URL('./',self.location.href).href;
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const page=pages.find(p=>p.frameType==='top-level'&&[folder,folder+'index.html'].includes(p.url.split(/[?#]/)[0]));
  return page?page.focus():self.clients.openWindow(folder);
 })());
});
