// Separate identities: owner remains in legacy owner auth; staff and customers use an isolated directory.
// Staff accounts are created outright by the owner with a temporary password. The employee is blocked from
// every staff power until they replace that password with one the owner does not know.
export const STAFF_ROLES=['manager','catalog_editor','inventory_clerk'];
const norm=v=>typeof v==='string'?v.trim().toLowerCase():'';
const emailOK=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const passwordOK=v=>typeof v==='string'&&v.length>=12&&v.length<=128;
const cleanName=v=>typeof v==='string'?v.trim().slice(0,100):'';
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const sha=async v=>hex(await crypto.subtle.digest('SHA-256',enc.encode(v)));
function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
async function hash(password,salt){const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256))}
const json=(d,status=200,headers={})=>Response.json(d,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const err=(error,status=400)=>json({error},status);
const publicUser=a=>({email:a.email,name:a.name,role:a.role,active:a.active,mustChange:!!a.mustChange});
const cookie=(t,age)=>'__Host-bosal_account='+t+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
const cookieToken=req=>(req.headers.get('Cookie')||'').match(/(?:^|;\s*)__Host-bosal_account=([a-f0-9]{64})(?:;|$)/)?.[1];
const validCode=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export const customerSignupEnabled=env=>env.CUSTOMER_SIGNUP_ENABLED==='true'&&typeof env.RESEND_API_KEY==='string'&&!!env.RESEND_API_KEY&&typeof env.ACCOUNT_FROM_EMAIL==='string'&&!!env.ACCOUNT_FROM_EMAIL;
async function limited(req,max=4096){const reader=req.body?.getReader();if(!reader)throw Error('Missing request');let size=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('Request too large')}parts.push(value)}const bytes=new Uint8Array(size);let i=0;for(const p of parts){bytes.set(p,i);i+=p.byteLength}return JSON.parse(new TextDecoder().decode(bytes))}
export async function accountStore(storage,req){
 const p=new URL(req.url).pathname;
 try{
 const input=req.method==='POST'?await limited(req):{},email=norm(input.email),key='account:'+email,now=Date.now();
 if(p==='/accounts/team'){
   const team=await storage.get('team')||[];
   const rows=await Promise.all(team.map(e=>storage.get('account:'+e)));
   return json({members:rows.filter(Boolean).map(publicUser)});
 }
 // Owner creates the employee account outright and hands over the temporary password in person.
 if(p==='/accounts/create'){
   const name=cleanName(input.name);
   if(!emailOK(email)||!STAFF_ROLES.includes(input.role)||!name||!passwordOK(input.password))return err('Enter the employee name, a valid email, a role and a temporary password of 12-128 characters');
   const salt=random(),passwordHash=await hash(input.password,salt);
   return storage.transaction(async tx=>{const existing=await tx.get(key),team=await tx.get('team')||[];
    if(existing)return err(existing.role==='customer'?'That email already belongs to a customer account':'That employee already has an account. Use Reset password instead.',409);
    if(team.length>=100)return err('Staff account limit reached');
    await tx.put(key,{email,name,role:input.role,active:true,version:1,salt,hash:passwordHash,mustChange:true});
    await tx.put('team',[...team,email]);return json({ok:true},201)});
 }
 // Owner issues a fresh temporary password; every existing session for that employee is dropped.
 if(p==='/accounts/reset'){
   if(!emailOK(email)||!passwordOK(input.password))return err('Choose a temporary password of 12-128 characters');
   const salt=random(),passwordHash=await hash(input.password,salt);
   return storage.transaction(async tx=>{const a=await tx.get(key);if(!a||!STAFF_ROLES.includes(a.role))return err('Staff account not found',404);
    if(a.sessionHash)await tx.delete('session:'+a.sessionHash);
    await tx.put(key,{...a,salt,hash:passwordHash,mustChange:true,sessionHash:null,version:a.version+1});return json({ok:true})});
 }
 if(p==='/accounts/role'){
   if(!emailOK(email)||typeof input.active!=='boolean'||!STAFF_ROLES.includes(input.role))return err('Invalid role or status');
   return storage.transaction(async tx=>{const a=await tx.get(key);if(!a||!STAFF_ROLES.includes(a.role))return err('Staff account not found',404);
    if(a.sessionHash)await tx.delete('session:'+a.sessionHash);
    await tx.put(key,{...a,role:input.role,active:input.active,sessionHash:null,version:a.version+1});return json({ok:true})});
 }
 // Employee replaces the owner-issued password with one only they know; the current session ends.
 if(p==='/accounts/password'){
   if(!validCode(input.sessionHash))return err('Sign in first',401);
   if(!passwordOK(input.current)||!passwordOK(input.next)||input.current===input.next)return err('Choose a different password of 12-128 characters');
   const s=await storage.get('session:'+input.sessionHash);
   if(!s||s.expires<=now)return err('Sign in first',401);
   const a=await storage.get('account:'+s.email);
   if(!a?.active||a.version!==s.version||!equal(a.sessionHash||'',input.sessionHash))return err('Sign in first',401);
   if(!equal(await hash(input.current,a.salt),a.hash))return err('Current password is incorrect',401);
   const salt=random(),passwordHash=await hash(input.next,salt);
   return storage.transaction(async tx=>{const current=await tx.get('account:'+s.email);if(!current||current.version!==a.version)return err('Sign in again',401);
    await tx.delete('session:'+input.sessionHash);
    await tx.put('account:'+s.email,{...current,salt,hash:passwordHash,mustChange:false,sessionHash:null,version:current.version+1});return json({ok:true})});
 }
 if(p==='/accounts/customer-start'){
   if(!emailOK(email))return err('Valid email required');
   const code=random(),codeHash=await sha(code);
   return storage.transaction(async tx=>{const existing=await tx.get(key);if(existing)return json({sent:false});const previous=await tx.get('verify:'+email);if(previous&&previous.sentAt>now-60000)return json({sent:false});const day=new Date(now).toISOString().slice(0,10),budget=await tx.get('mail-budget');const count=budget?.day===day?budget.count:0;if(count>=50)return json({sent:false});await tx.put('mail-budget',{day,count:count+1});await tx.put('verify:'+email,{hash:codeHash,expires:now+1800000,sentAt:now});return json({sent:true,code})});
 }
 // Customer self-registration only. Staff never self-register; the owner creates their accounts.
 if(p==='/accounts/claim'){
   const name=cleanName(input.name);
   if(!emailOK(email)||!passwordOK(input.password)||!validCode(input.code)||!name)return err('Enter your name, email, verification code and a password of 12-128 characters');
   const codeHash=await sha(input.code);
   return storage.transaction(async tx=>{const a=await tx.get(key),v=await tx.get('verify:'+email);
    if(a||!v||v.expires<=Date.now()||!equal(v.hash,codeHash))return err('Invalid or expired registration code',403);
    const salt=random(),passwordHash=await hash(input.password,salt);
    await tx.put(key,{email,name,role:'customer',active:true,version:1,salt,hash:passwordHash});
    await tx.delete('verify:'+email);return json({ok:true},201)});
 }
 if(p==='/accounts/login'){
   const a=await storage.get(key);
   if(!a?.active||!a.hash||!passwordOK(input.password)||!equal(await hash(input.password,a.salt),a.hash))return err('Incorrect email or password',401);
   const session=random(),sessionHash=await sha(session);
   return storage.transaction(async tx=>{const current=await tx.get(key);if(!current?.active||current.version!==a.version)return err('Sign in again',401);if(current.sessionHash)await tx.delete('session:'+current.sessionHash);await tx.put(key,{...current,sessionHash});await tx.put('session:'+sessionHash,{email,version:a.version,expires:now+28800000});return json({user:publicUser(current),session})});
 }
 if(p==='/accounts/session'||p==='/accounts/logout'){
   if(!validCode(input.sessionHash))return err('Sign in first',401);
   const sessionKey='session:'+input.sessionHash,s=await storage.get(sessionKey);
   if(p.endsWith('/logout')){await storage.delete(sessionKey);return json({ok:true})}
   if(!s||s.expires<=now)return err('Sign in first',401);
   const a=await storage.get('account:'+s.email);
   if(!a?.active||a.version!==s.version||a.sessionHash!==input.sessionHash)return err('Sign in first',401);
   return json({user:publicUser(a)});
 }
 return err('Not found',404)
 }catch(e){return err('Account operation failed',400)}
}
function directory(env){return env.CATALOG.get(env.CATALOG.idFromName('bosal-account-directory-v1'))}
async function call(env,path,input){return directory(env).fetch('https://catalog.internal/accounts/'+path,{method:input===undefined?'GET':'POST',...(input===undefined?{}:{body:JSON.stringify(input)})})}
export async function accountIdentity(req,env){const t=cookieToken(req);if(!t)return null;const r=await call(env,'session',{sessionHash:await sha(t)});return r.ok?(await r.json()).user:null}
export function canCatalog(role,path,method,input){if(!STAFF_ROLES.includes(role))return false;if(method==='GET')return path==='/api/owner/products'||path.startsWith('/api/owner/image/');if(role==='manager')return ['/api/owner/save','/api/owner/delete','/api/owner/bulk','/api/owner/import','/api/owner/settings'].includes(path);if(role==='catalog_editor')return ['/api/owner/save','/api/owner/bulk','/api/owner/import'].includes(path);return path==='/api/owner/bulk'&&input?.field==='stock'}
async function rate(req,env,scope){const ip=await sha(req.headers.get('CF-Connecting-IP')||'unknown'),s=env.CATALOG.get(env.CATALOG.idFromName('account-rate:'+scope+':'+ip));return (await(await s.fetch('https://catalog.internal/rate')).json()).allowed}
export async function handleAccount(req,env,isOwner){
 const p=new URL(req.url).pathname,m=req.method;
 try{
 if(p==='/api/account/config'&&m==='GET')return json({customerRegistration:customerSignupEnabled(env)});
 if(p==='/api/account/me'&&m==='GET'){const a=await accountIdentity(req,env);return a?json({user:a}):err('Sign in first',401)}
 if(p==='/api/account/logout'&&m==='POST'){const t=cookieToken(req);if(t)await call(env,'logout',{sessionHash:await sha(t)});return json({ok:true},200,{'Set-Cookie':cookie('',0)})}
 if(p.startsWith('/api/team/')){
   if(!isOwner)return err('Only the business owner can manage staff',403);
   if(p==='/api/team/list'&&m==='GET')return call(env,'team');
   if(p==='/api/team/create'&&m==='POST')return call(env,'create',await limited(req));
   if(p==='/api/team/reset'&&m==='POST')return call(env,'reset',await limited(req));
   if(p==='/api/team/role'&&m==='POST')return call(env,'role',await limited(req));
   return err('Not found',404)
 }
 if(m!=='POST')return err('Not found',404);
 if(!['/api/account/login','/api/account/register','/api/account/customer-start','/api/account/password'].includes(p))return err('Not found',404);
 if(!await rate(req,env,p))return err('Too many attempts. Try again later.',429);
 if(p.endsWith('/password')){const t=cookieToken(req);if(!t)return err('Sign in first',401);const r=await call(env,'password',{...await limited(req),sessionHash:await sha(t)});return r.ok?json({ok:true},200,{'Set-Cookie':cookie('',0)}):r}
 const input=await limited(req);
 if(p.endsWith('/login')){const r=await call(env,'login',input);if(!r.ok)return r;const d=await r.json();return json({user:d.user},200,{'Set-Cookie':cookie(d.session,28800)})}
 if(p.endsWith('/register')){if(!customerSignupEnabled(env))return err('Customer registration is not yet open',503);return call(env,'claim',input)}
 if(p.endsWith('/customer-start')){
   if(!customerSignupEnabled(env))return err('Customer registration is not yet open',503);
   const r=await call(env,'customer-start',input);if(!r.ok)return r;const d=await r.json();
   if(d.sent){const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.ACCOUNT_FROM_EMAIL,to:[norm(input.email)],subject:'Verify your BOSAL account',text:'Use this one-time registration code at https://www.bosalstore.online/account/: '+d.code+' . It expires in 30 minutes. If you did not request this, ignore this email.'})});if(!mail.ok)return err('Email delivery unavailable. Try again later.',503)}
   return json({ok:true,message:'If eligible, a verification code will be sent to your email.'})
 }
 return err('Not found',404)
 }catch{return err('Account service unavailable',503)}
}
