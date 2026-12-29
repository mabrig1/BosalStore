'use strict';
const $=id=>document.getElementById(id);const msg=s=>$('message').textContent=s;
async function api(p,data){const r=await fetch('/api/account/'+p,{method:data===undefined?'GET':'POST',cache:'no-store',...(data===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});const d=await r.json();if(!r.ok)throw Error(d.error);return d}
function show(id){for(const s of ['signin','registration','profile','firstPassword'])$(s).hidden=s!==id}
// An employee signing in on an owner-issued temporary password can do nothing else until it is replaced.
function landed(user){
 if(user.mustChange){show('firstPassword');$('firstPasswordWho').textContent='Signed in as '+user.email+'. Choose a password only you know before you continue.';return}
 show('profile');$('welcome').textContent='Welcome, '+user.name;$('role').textContent='Account: '+user.role.replaceAll('_',' ');$('manage').hidden=user.role==='customer';
}
$('signin').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const d=await api('login',{email:$('email').value,password:$('password').value});e.target.reset();msg('Signed in');landed(d.user)}catch(e){msg(e.message)}finally{b.disabled=false}};
$('firstPassword').onsubmit=async e=>{e.preventDefault();if($('nextPassword').value!==$('nextConfirm').value){msg('The two new passwords do not match');return}const b=e.target.querySelector('button');b.disabled=true;try{await api('password',{current:$('currentPassword').value,next:$('nextPassword').value});e.target.reset();show('signin');msg('Password changed. Sign in again with your new password.')}catch(e){msg(e.message)}finally{b.disabled=false}};
$('start').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const email=$('startEmail').value;const d=await api('customer-start',{email});msg(d.message);$('claim').hidden=false;$('claimEmail').value=email;$('claim').scrollIntoView({block:'start'})}catch(e){msg(e.message)}finally{b.disabled=false}};
$('claim').onsubmit=async e=>{e.preventDefault();if($('newPassword').value!==$('confirm').value){msg('Passwords do not match');return}const b=e.target.querySelector('button');b.disabled=true;try{const email=$('claimEmail').value;await api('register',{email,name:$('name').value,code:$('code').value,password:$('newPassword').value});e.target.reset();e.target.hidden=true;$('email').value=email;msg('Account created. Sign in with your chosen password.')}catch(e){msg(e.message)}finally{b.disabled=false}};
$('logout').onclick=async()=>{try{await api('logout',{});location.reload()}catch(e){msg(e.message)}};
(async()=>{try{landed((await api('me')).user);return}catch{}try{const c=await api('config');$('start').hidden=!c.customerRegistration;$('signupNotice').hidden=c.customerRegistration}catch(e){msg(e.message)}})();
