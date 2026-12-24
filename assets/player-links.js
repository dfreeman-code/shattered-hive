/* DM-only capability link management. Raw link secrets remain in this open dialog only. */
(function(root){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dialog=null, generation=0;
const status=()=>root.SHCloud?.companionStatus?.()||{account:null,confirmed:false};
const api=(...args)=>root.SHCloud.companionLink(...args);
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function close(){generation++;if(dialog){dialog.close();dialog.remove();dialog=null}}
function panel(pc){return '<section class="card section" aria-label="Player companion sharing"><div class="headrow"><div><h3>📱 Player companion</h3><p class="muted">Private, read-only phone sheet · latest confirmed cloud save</p></div><button type="button" class="btn secondary" data-player-share="'+esc(pc.id)+'">Manage player link</button></div></section>'}
const byteHex=a=>Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
async function makeSecret(){
 if(!root.isSecureContext||!root.crypto?.subtle)throw Error('Open the HTTPS campaign app to create secure links.');
 const token=byteHex(root.crypto.getRandomValues(new Uint8Array(32)));
 const digest=byteHex(new Uint8Array(await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
 return {token,digest};
}
function href(token){const url=new URL('player-companion.html',location.href);url.search='';url.hash='share='+token;return url.href}
function open(pc){
 close();const g=generation,account=status().account;
 const alive=()=>g===generation&&dialog?.isConnected&&status().account===account;
 dialog=node('dialog',undefined,'sh-player-link-dialog');
 dialog.setAttribute('aria-label','Manage private player link');
 const top=node('div',undefined,'sh-player-link-head'), title=node('h2',pc.name+' · Player link');
 const dismiss=node('button','Close','btn secondary small');dismiss.addEventListener('click',close);top.append(title,dismiss);
 const note=node('p','Anyone holding this link can read this hero’s player-facing fields and purse. Never include DM secrets in those fields. The link expires in 90 days; you can revoke it at any time. No player login or campaign editing.');
 const body=node('div'),message=node('p','Checking link status…','muted'),actions=node('div',undefined,'sh-player-link-actions');
 message.setAttribute('role','status');message.setAttribute('aria-live','polite');
 dialog.append(top,note,message,body,actions);document.body.append(dialog);dialog.addEventListener('cancel',e=>{e.preventDefault();close()});dialog.showModal();
 let records=null,pending=false,secret=null;
 function msg(value){if(alive())message.textContent=value}
 function button(label,fn){const b=node('button',label,'btn secondary');b.type='button';b.addEventListener('click',fn);b.disabled=pending;actions.append(b);return b}
 function draw(){
  if(!alive())return;
  body.replaceChildren();actions.replaceChildren();
  if(records===null)return;
  const existing=records[0],valid=existing&&Date.parse(existing.expires_at||existing.expiresAt)>Date.now();
  if(existing){body.append(node('p',valid?'Link active · expires '+new Date(existing.expires_at||existing.expiresAt).toLocaleDateString():'Previous link expired.'))}
  else body.append(node('p','No link has been created for this character.'));
  if(secret){
   const url=node('input');url.type='text';url.readOnly=true;url.value=href(secret);url.setAttribute('aria-label','Private player link');url.autocomplete='off';url.spellcheck=false;url.addEventListener('focus',()=>url.select());body.append(url);
   button('Copy player link',async()=>{
    if(!alive()||pending||!secret)return;
    try{await navigator.clipboard.writeText(url.value);msg('Link copied. Send it privately to this player.')}catch(_){url.focus();url.select();msg('Select and copy the link manually.')}
   });
  }
  if(!secret||!valid){
   const b=button(valid?'Replace link':'Create private link',async()=>{
    if(!alive()||pending)return;
    if(!status().confirmed){msg('Cloud save not confirmed. Sync or recover your current browser changes first.');return}
    if(valid&&!confirm('Replace this character’s existing private link? The old link will stop working immediately.'))return;
    pending=true;secret=null;draw();msg('Creating link…');
    try{const key=await makeSecret();if(!alive())return;const result=await api('create',pc.id,key.digest);
     if(!alive())return;if(!result?.expiresAt||!Number.isFinite(Date.parse(result.expiresAt)))throw Error('Link creation could not be confirmed.');
     secret=key.token;records=[result];msg('Private link created. Copy it before closing; the raw link is never saved.');
    }catch(_){if(alive()){records=null;secret=null;msg('Could not confirm link creation. Recheck status before creating another link.')}}
    finally{if(alive()){pending=false;draw();if(records===null)button('Recheck status',refresh)}}
   });
   b.disabled=pending||!status().confirmed;
  }
  if(existing)button('Revoke link',async()=>{
   if(!alive()||pending||!confirm('Revoke this character’s link? Anyone using it will lose access on their next refresh.'))return;
   pending=true;secret=null;draw();msg('Revoking link…');
   try{await api('revoke',pc.id);if(!alive())return;records=[];msg('Link revoked and verified.')}
   catch(_){if(alive()){records=null;msg('Could not confirm revocation. Recheck status.');}}
   finally{if(alive()){pending=false;draw();if(records===null)button('Recheck status',refresh)}}
  });
  if(!status().confirmed&&!pending)body.append(node('p','New links require a confirmed cloud save; revocation remains available when signed in.','muted'));
 }
 async function refresh(){
  if(!alive()||pending)return;
  pending=true;records=null;secret=null;actions.replaceChildren();msg('Checking link status…');
  try{const r=await api('status',pc.id);if(!alive())return;
   if(!Array.isArray(r)||r.length>1)throw Error('Unexpected link response');
   records=r;msg('Link status verified.');
  }catch(_){msg('Player sharing is unavailable. The reviewed database setup must be installed, and your DM cloud account must be signed in. No campaign changes were made.')}
  finally{if(alive()){pending=false;draw();if(records===null)button('Recheck status',refresh)}}
 }
 if(!account){message.textContent='Sign in to your DM cloud account and confirm the character sheet sync first.';return}
 refresh();
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-player-share]');if(!b)return;
 const pc=typeof currentSheetPC==='function'?currentSheetPC():null;
 if(pc?.id===b.dataset.playerShare)open({id:pc.id,name:pc.name});
});
root.addEventListener('storage',e=>{if(e.key==='shattered-hive-cloud-session-v1'&&dialog)close()});
root.SHPlayerLinks={panel,close,model:{byteHex,makeSecret}};
})(window);
