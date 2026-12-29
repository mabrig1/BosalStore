'use strict';
const $=id=>document.getElementById(id),msg=s=>$('message').textContent=s;
const roles=[['manager','Store manager'],['catalog_editor','Product editor'],['inventory_clerk','Inventory clerk']];
const roleName=r=>(roles.find(x=>x[0]===r)||[r,r.replaceAll('_',' ')])[1];
async function api(p,data){const r=await fetch('/api/team/'+p,{method:data===undefined?'GET':'POST',cache:'no-store',...(data===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});const d=await r.json();if(!r.ok)throw Error(d.error);return d}
function node(t,s,cls){const n=document.createElement(t);if(s!==undefined)n.textContent=s;if(cls)n.className=cls;return n}
// Readable temporary password: no look-alike characters, safe to read out over the phone.
function tempPassword(){const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=crypto.getRandomValues(new Uint8Array(12));return [0,4,8].map(i=>[...b.slice(i,i+4)].map(x=>a[x%32]).join('')).join('-')}
function handover(name,email,password,heading){
 $('handoverTitle').textContent=heading;
 $('handoverText').value='BOSAL staff sign-in\nName: '+name+'\nPage: https://www.bosalstore.online/account/\nEmail: '+email+'\nTemporary password: '+password+'\n\nSign in with this password, then choose your own. The temporary one stops working after that.';
 $('handover').hidden=false;$('handover').scrollIntoView({block:'start'});
}
$('copyHandover').onclick=async()=>{try{await navigator.clipboard.writeText($('handoverText').value);msg('Copied. Send it to your employee.')}catch{$('handoverText').select();msg('Select the text and copy it.')}};
$('generate').onclick=()=>{$('password').value=tempPassword()};
async function load(){
 try{const d=await api('list');$('team').hidden=false;
  if(!d.members.length){$('members').replaceChildren(node('p','No staff accounts yet. Create one above.'));return}
  $('members').replaceChildren(...d.members.map(a=>{
   const row=node('article',undefined,'product'),info=node('div');
   info.append(node('strong',a.name||a.email),node('small',a.email),node('small',(a.active?'Active':'Disabled')+(a.mustChange?' · still using the temporary password':'')));
   const role=node('select');role.setAttribute('aria-label','Role for '+a.email);
   role.replaceChildren(...roles.map(([v,label])=>new Option(label,v)));role.value=a.role;
   const actions=node('div',undefined,'actions');
   const save=node('button','Save role'),toggle=node('button',a.active?'Disable':'Enable','quiet'),reset=node('button','Reset password','quiet');
   save.onclick=()=>change(a,role.value,a.active);
   toggle.onclick=()=>change(a,role.value,!a.active);
   reset.onclick=()=>resetPassword(a);
   actions.append(save,toggle,reset);row.append(info,role,actions);return row}));
 }catch(e){$('team').hidden=true;msg(e.message+' Sign in as the owner first.')}
}
async function change(a,role,active){
 if(!confirm('Update '+a.email+' to '+roleName(role)+(active?'':', disabled')+'? They will be signed out.'))return;
 try{await api('role',{email:a.email,role,active});await load();msg('Permissions updated for '+a.email+'.')}catch(e){msg(e.message)}
}
async function resetPassword(a){
 const password=tempPassword();
 if(!confirm('Give '+a.email+' a new temporary password? They will be signed out and must choose a new password.'))return;
 try{await api('reset',{email:a.email,password});await load();handover(a.name||a.email,a.email,password,'New temporary password');msg('Password reset. Give the employee the details below.')}catch(e){msg(e.message)}
}
$('create').onsubmit=async e=>{
 e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;
 try{const name=$('name').value,email=$('email').value,password=$('password').value;
  await api('create',{name,email,role:$('role').value,password});
  e.target.reset();await load();handover(name,email,password,'Give these details to your employee');
  msg('Account created. Give the employee the details below.')}
 catch(e){msg(e.message)}finally{button.disabled=false}
};
$('password').value=tempPassword();
load();
