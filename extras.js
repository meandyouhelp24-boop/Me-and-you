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
