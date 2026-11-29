
/* Me & You extras: Translate button, moderator waiting badge, privacy line */
(function(){
"use strict";

/* ---------- style ---------- */
var st=document.createElement("style");
st.textContent=".tr-btn{display:inline-block;margin:10px 8px 0 0;padding:9px 15px;border:0;border-radius:22px;background:#E2E4D8;color:#354B3B;font-weight:bold;font-size:13px}";
document.head.appendChild(st);

/* ---------- Translate ---------- */
window.translatePost=function(id){
 var p=sharedPostCache[id];if(!p)return;
 var body=p.post_type==="story"?textOnly(p.body):(p.body||"");
 var text=((p.title?p.title+". ":"")+body).slice(0,1500);
 var lang=(navigator.language||"en").split("-")[0];
 window.open("https://translate.google.com/?sl=auto&tl="+lang+"&op=translate&text="+encodeURIComponent(text),"_blank","noopener");
};
function trBtn(id){
 return '<button type="button" class="tr-btn" onclick="translatePost(\''+id+'\')">🌐 Translate</button>';
}

/* Translate on feed posts (next to Listen) */
window.listenButton=function(p){
 var id=escapeHTML(p.id);
 var tr=trBtn(id);
 if(!("speechSynthesis" in window))return tr;
 return '<button type="button" class="mic-btn listen-btn" data-listen="'+id+'" data-playing="0" onclick="listenPost(\''+id+'\')">🔊 Listen</button>'+tr;
};

/* Translate for moderators (posts and comments) */
var _modPost=modPostHtml,_modComment=modCommentHtml;
window.modPostHtml=function(p){
 sharedPostCache[p.id]={id:p.id,post_type:p.post_type,title:p.title,body:p.body};
 return _modPost(p).replace('<div class="draft-actions">',trBtn(escapeHTML(p.id))+'<div class="draft-actions">');
};
window.modCommentHtml=function(c,postTitle){
 sharedPostCache["c-"+c.id]={id:"c-"+c.id,post_type:"comment",title:"",body:c.body};
 return _modComment(c,postTitle).replace('<div class="draft-actions">',trBtn("c-"+escapeHTML(c.id))+'<div class="draft-actions">');
};

/* ---------- Moderator waiting badge ---------- */
var modWaiting=0;
async function updateModBadge(){
 var nav=document.getElementById("navAccount");
 if(!sb||!currentUser||!isModerator){
  modWaiting=0;
  if(nav)nav.innerHTML="<span>👤</span>Account";
  return;
 }
 try{
  var res=await Promise.all([
   sb.from("posts").select("id",{count:"exact",head:true}).eq("status","pending"),
   sb.from("comments").select("id",{count:"exact",head:true}).eq("status","pending"),
   sb.from("reports").select("id",{count:"exact",head:true}).eq("status","open")
  ]);
  modWaiting=(res[0].count||0)+(res[1].count||0)+(res[2].count||0);
 }catch(e){return}
 if(nav)nav.innerHTML=modWaiting
  ?'<span>👤</span>Account <span class="notification-unread-count">'+modWaiting+'</span>'
  :"<span>👤</span>Account";
 updateAuthUI();
}

var _auth=updateAuthUI;
window.updateAuthUI=function(){
 _auth();
 if(!modWaiting)return;
 var card=document.getElementById("accountAuthCard");if(!card)return;
 card.querySelectorAll("button").forEach(function(b){
  if(b.textContent.indexOf("Moderator tools")>=0&&b.textContent.indexOf("waiting")<0){
   b.textContent+=" ("+modWaiting+" waiting)";
  }
 });
};

var _check=checkModerator;
window.checkModerator=async function(){
 await _check();
 updateModBadge();
};

var _after=modAfterAction;
window.modAfterAction=function(table,id){
 _after(table,id);
 updateModBadge();
};

setInterval(updateModBadge,60000);
setTimeout(updateModBadge,3000);

/* ---------- Privacy policy: mention Translate ---------- */
document.querySelectorAll("#rulesPage p").forEach(function(p){
 var t=p.innerHTML;
 var key="which may see your device's IP address.";
 if(t.indexOf(key)>=0&&t.indexOf("Google Translate")<0){
  p.innerHTML=t.replace(key,key+" If you tap Translate, the text of that post is sent to Google Translate.");
 }
});
})();

/* ================= PUSH NOTIFICATIONS ================= */
(function(){
"use strict";

var VAPID_PUBLIC_KEY="BIzNjNJEWWpL90P8GO6RUE1WTGIc777hsRmxDhgTv2if6I7Fnj695ea33g16KALG0-nlyZO9xvXIva3NHCSWi6E";

var keyReady=false,keyProblem="";
var supported=("serviceWorker" in navigator)&&("PushManager" in window)&&("Notification" in window);
var isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent||"");
var standalone=(window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||window.navigator.standalone===true;
var syncedFor=null,pushOn=false,note="";
function checkKey(){
 var k=String(VAPID_PUBLIC_KEY).trim();
 if(k.indexOf("PASTE_")===0){keyProblem="The public key has not been added yet.";return false}
 try{
  var bytes=b64ToBytes(k);
  if(bytes.length!==65||bytes[0]!==4){keyProblem="That is not a valid public key. It must be the PUBLIC key (about 87 characters), not the private one.";return false}
 }catch(e){keyProblem="The public key has a typo or extra characters.";return false}
 VAPID_PUBLIC_KEY=k;return true;
}
keyReady=checkKey();
if(!keyReady&&window.console)console.warn("Me & You push: "+keyProblem);

function b64ToBytes(s){
 var p="=".repeat((4-s.length%4)%4);
 var raw=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));
 var out=new Uint8Array(raw.length);
 for(var i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
 return out;
}
function sameKey(sub,bytes){
 try{
  var k=sub.options&&sub.options.applicationServerKey;
  if(!k)return true;
  var a=new Uint8Array(k);
  if(a.length!==bytes.length)return false;
  for(var i=0;i<a.length;i++)if(a[i]!==bytes[i])return false;
  return true;
 }catch(e){return true}
}
function getReg(){
 return Promise.race([
  navigator.serviceWorker.ready,
  new Promise(function(_,rej){setTimeout(function(){rej(new Error("The app is still starting. Close it fully, reopen it, and try again."))},8000)})
 ]);
}
async function currentSub(){
 var reg=await getReg();
 return reg.pushManager.getSubscription();
}
async function ensureSub(reg,bytes){
 var sub=await reg.pushManager.getSubscription();
 if(sub&&!sameKey(sub,bytes)){await sub.unsubscribe();sub=null}
 if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
 return sub;
}
async function saveSub(sub){
 var j=sub.toJSON();
 if(!j.endpoint||!j.keys||!j.keys.p256dh||!j.keys.auth)return "Incomplete subscription.";
 var r=await sb.from("push_subscriptions").upsert(
  {user_id:currentUser.id,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth},
  {onConflict:"endpoint"}
 );
 if(!r.error)return "";
 /* same phone used by another account? try the optional save_push_subscription() function */
 var r2=await sb.rpc("save_push_subscription",{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth});
 return r2.error?r.error.message:"";
}
async function removeRow(sub){
 if(!sub||!currentUser)return;
 await sb.from("push_subscriptions").delete().eq("endpoint",sub.endpoint).eq("user_id",currentUser.id);
}

function render(){
 var host=document.getElementById("comfortCard");if(!host)return;
 var card=document.getElementById("pushCard");
 if(!currentUser){if(card)card.remove();return}
 if(!card){
  host.insertAdjacentHTML("beforebegin",'<div class="account-detail-panel" id="pushCard"></div>');
  card=document.getElementById("pushCard");
 }
 var body;
 if(!supported){
  body=(isIOS&&!standalone)
   ?"On iPhone, first add Me &amp; You to your Home Screen (Share, then Add to Home Screen), open it from there, then come back here to turn on notifications."
   :"This browser cannot show notifications. Try Chrome on Android, or install Me &amp; You to your home screen.";
 }else if(!keyReady){
  body="Notifications are not set up yet.";
 }else if(Notification.permission==="denied"){
  body="Notifications are blocked for Me &amp; You. To turn them on, open your phone or browser settings for this site and allow notifications.";
 }else if(pushOn&&Notification.permission==="granted"){
  body='<p>✓ Notifications are on for this device.</p><button class="light-button" onclick="pushDisable()">Turn off</button>';
 }else{
  body='<p>Get a notification when someone replies to you or your post is approved.</p><button onclick="pushEnable()">Turn on notifications</button>';
 }
 card.innerHTML="<h2>Notifications 🔔</h2>"+(body.indexOf("<")===0?body:"<p>"+body+"</p>")+'<p class="form-note" id="pushMsg">'+note+"</p>";
}
function setNote(t){note=t;var m=document.getElementById("pushMsg");if(m)m.textContent=t}

async function refresh(){
 try{
  if(supported&&keyReady&&currentUser&&Notification.permission==="granted"){
   var reg=await getReg();
   var bytes=b64ToBytes(VAPID_PUBLIC_KEY);
   var sub=await ensureSub(reg,bytes); /* renews silently if it was cleared or expired */
   pushOn=true;
   if(syncedFor!==currentUser.id){
    var err=await saveSub(sub);
    if(!err)syncedFor=currentUser.id;else note="Could not save notifications: "+err;
   }
  }else{
   pushOn=false;
  }
 }catch(e){pushOn=false}
 render();
}

window.pushEnable=async function(){
 if(!supported||!keyReady||!currentUser)return;
 try{
  setNote("Asking your phone…");
  var perm=await Notification.requestPermission();
  if(perm!=="granted"){setNote("Notifications were not allowed.");render();return}
  var reg=await getReg();
  var sub=await ensureSub(reg,b64ToBytes(VAPID_PUBLIC_KEY));
  var err=await saveSub(sub);
  if(err){setNote("Could not save: "+err);return}
  syncedFor=currentUser.id;pushOn=true;note="";
  render();
 }catch(e){setNote("Could not turn on notifications: "+(e&&e.message?e.message:"unknown error"))}
};
window.pushDisable=async function(){
 try{
  var sub=await currentSub();
  if(sub){await removeRow(sub);await sub.unsubscribe()}
  pushOn=false;syncedFor=null;note="";
  render();
 }catch(e){setNote("Could not turn off notifications.")}
};

/* keep the card in step with login, and clean up on logout */
var _prevAuth=window.updateAuthUI;
window.updateAuthUI=function(){_prevAuth();refresh()};
var _prevOut=window.logOut;
window.logOut=async function(){
 try{if(supported&&currentUser){var s=await currentSub();await removeRow(s)}}catch(e){}
 syncedFor=null;pushOn=false;
 return _prevOut();
};
if(supported){
 navigator.serviceWorker.addEventListener("message",function(e){
  if(e.data&&e.data.type==="push-resubscribe"){syncedFor=null;refresh()}
 });
}

/* privacy policy lines */
document.querySelectorAll("#rulesPage p").forEach(function(p){
 var t=p.innerHTML,key="which may see your device's IP address.";
 if(t.indexOf(key)>=0&&t.indexOf("push service")<0){
  p.innerHTML=t.replace(key,key+" If you turn on notifications, your device's push service (for example Google or Apple) delivers them, and we store a device address so we can send them.");
 }
});
refresh();
})();
