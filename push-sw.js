/* Me & You push handlers. Loaded by sw.js with: importScripts('push-sw.js'); */
self.addEventListener("push",function(event){
 var d={};
 try{ if(event.data)d=event.data.json(); }
 catch(e){ try{ d={body:event.data.text()}; }catch(_){ d={}; } }
 var title=String(d.title||"Me & You").slice(0,80);
 var opts={
  body:String(d.body||"Open Me & You to see more.").slice(0,200),
  icon:"icon-192.png",
  badge:"icon-192.png",
  data:{url:self.registration.scope}
 };
 event.waitUntil(self.registration.showNotification(title,opts));
});

self.addEventListener("notificationclick",function(event){
 event.notification.close();
 var target=self.registration.scope; /* always open the app itself */
 event.waitUntil(
  clients.matchAll({type:"window",includeUncontrolled:true}).then(function(list){
   for(var i=0;i<list.length;i++){
    var c=list[i];
    if(c.url.indexOf(target)===0&&"focus" in c)return c.focus();
   }
   return clients.openWindow(target);
  })
 );
});

/* Browser changed or expired the subscription: renew it, then tell the page to save it */
self.addEventListener("pushsubscriptionchange",function(event){
 event.waitUntil((async function(){
  try{
   var old=event.oldSubscription;
   var key=old&&old.options&&old.options.applicationServerKey;
   if(key)await self.registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  }catch(e){}
  try{
   var list=await clients.matchAll({includeUncontrolled:true});
   list.forEach(function(c){c.postMessage({type:"push-resubscribe"});});
  }catch(e){}
 })());
});
