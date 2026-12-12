const home = new URL('./notifiche.html',self.location.href).href;
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const pages = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const page = pages.find(p=>p.url===home);
    return page ? page.focus() : self.clients.openWindow(home);
  })());
});
