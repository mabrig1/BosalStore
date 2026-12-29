import {accountStore,handleAccount,accountIdentity,canCatalog,customerSignupEnabled} from './accounts.js';
const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const err=(message,status=400)=>json({error:message},status);
const enc=new TextEncoder();
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
const emailOf=v=>typeof v==='string'?v.trim().toLowerCase():'';
const emailOK=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
// Owner setup needs ONE secret: OWNER_SETUP_CODE (24+ random characters). Setting OWNER_EMAIL as well
// pins the administrator account to that one address; leaving it unset lets whoever holds the code choose
// the address when registering. There is no expiry date, so the setup window can never close by itself.
const pinnedEmail=env=>env.OWNER_EMAIL===undefined?null:emailOf(env.OWNER_EMAIL);
const setupConfigured=env=>{const code=env.OWNER_SETUP_CODE;if(typeof code!=='string'||code.length<24)return false;const pinned=pinnedEmail(env);return pinned===null||emailOK(pinned)};
export async function setupCodeMatches(env,email,code){if(!emailOK(email)||typeof code!=='string'||code.length<24||code.length>128||!setupConfigured(env))return false;const pinned=pinnedEmail(env);if(pinned!==null&&email!==pinned)return false;return equal(await digest(code),await digest(env.OWNER_SETUP_CODE))}

const cookie=(v,age)=>'__Host-bosal_owner='+v+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
const token=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const passwordOK=v=>typeof v==='string'&&v.length>=12&&v.length<=128;
async function passwordHash(password,salt){const k=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},k,256))}
async function authorized(req,auth){const value=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)__Host-bosal_owner=([a-f0-9]{64})(?:;|$)/)?.[1];if(!value)return false;const response=await auth.fetch('https://catalog.internal/auth/session',{method:'POST',body:JSON.stringify({tokenHash:await digest(value)})});return response.ok}
async function body(req,max=900000){const n=Number(req.headers.get('Content-Length'));if(n>max)throw Error('Request too large');const reader=req.body?.getReader();if(!reader)throw Error('Missing data');let len=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;len+=value.byteLength;if(len>max){await reader.cancel();throw Error('Request too large')}parts.push(value)}const bytes=new Uint8Array(len);let i=0;for(const p of parts){bytes.set(p,i);i+=p.length}return JSON.parse(new TextDecoder().decode(bytes))}
function product(input,previous,id){const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';const name=clean(input.name,100),category=clean(input.category,80),unit=clean(input.unit,60),description=clean(input.description,500);const price=input.price===null||input.price===''?null:Number(input.price);const stock=input.stock===null||input.stock===''||input.stock===undefined?null:Number(input.stock);if(!name||!category||!unit||!['store','restaurant'].includes(input.section)||!(price===null||Number.isFinite(price)&&price>=0&&price<=100000000&&Math.abs(price*100-Math.round(price*100))<0.00001)||!(stock===null||Number.isInteger(stock)&&stock>=0&&stock<=1000000))throw Error('Enter a name, category, unit and valid price/stock');return {id,name,category,unit,description,section:input.section,price,stock,active:input.active!==false,imageVersion:previous?.imageVersion||null,updatedAt:new Date().toISOString()}}
function photoData(s){if(typeof s!=='string'||s.length>800000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('Use a JPEG image under 600 KB');const raw=atob(s.split(',')[1]);if(raw.length>600000||raw.length<4||raw.charCodeAt(0)!==255||raw.charCodeAt(1)!==216||raw.charCodeAt(2)!==255||raw.charCodeAt(raw.length-2)!==255||raw.charCodeAt(raw.length-1)!==217)throw Error('Invalid JPEG image');return s}
export class BosalCatalog {
 constructor(ctx){this.storage=ctx.storage}
 async fetch(req){const u=new URL(req.url),p=u.pathname;if(p.startsWith('/accounts/'))return accountStore(this.storage,req);try{
 if(p==='/rate'){const result=await this.storage.transaction(async tx=>{const now=Date.now();let a=await tx.get('attempt');if(!a||now-a.start>900000)a={start:now,count:0};if(a.count>=8)return false;a.count++;await tx.put('attempt',a);return true});return json({allowed:result})}

 if(p==='/auth/state'&&req.method==='GET')return json({registered:!!(await this.storage.get('owner'))});
 if(p==='/auth/claim'&&req.method==='POST'){
   const input=await body(req,4096);
   if(!emailOK(input.email)||!passwordOK(input.password))return err('Use a valid email and a password of 12–128 characters');
   if(await this.storage.get('owner'))return err('Owner account already created. Sign in instead.',409);
   const salt=token(),hash=await passwordHash(input.password,salt);
   return await this.storage.transaction(async tx=>{if(await tx.get('owner'))return err('Owner account already created. Sign in instead.',409);await tx.put('owner',{email:input.email,salt,hash});return json({ok:true})});
 }
 if(p==='/auth/login'&&req.method==='POST'){
   const input=await body(req,4096),owner=await this.storage.get('owner');
   if(!owner||!passwordOK(input.password)||input.email!==owner.email)return err('Incorrect email or password',401);
   if(!equal(await passwordHash(input.password,owner.salt),owner.hash))return err('Incorrect email or password',401);
   return this.storage.transaction(async tx=>{const current=await tx.get('owner');if(!current||current.hash!==owner.hash)return err('Sign in again',401);await tx.put('session',{tokenHash:input.tokenHash,expires:Date.now()+28800000});return json({ok:true})});
 }

 if(p==='/auth/password'&&req.method==='POST'){
  const input=await body(req,4096),owner=await this.storage.get('owner');
  if(!owner||!passwordOK(input.current)||!passwordOK(input.next)||input.current===input.next)return err('Choose a different password with 12–128 characters');
  if(!equal(await passwordHash(input.current,owner.salt),owner.hash))return err('Current password is incorrect',401);
  const salt=token(),hash=await passwordHash(input.next,salt);
  return this.storage.transaction(async tx=>{const current=await tx.get('owner'),session=await tx.get('session');if(!current||current.hash!==owner.hash||!session||session.expires<=Date.now()||!equal(session.tokenHash,input.tokenHash))return err('Sign in again',401);await tx.put('owner',{...current,salt,hash});await tx.delete('session');return json({ok:true})});
 }

 if(p==='/auth/session'&&req.method==='POST'){const input=await body(req,4096),session=await this.storage.get('session');return session&&session.expires>Date.now()&&equal(session.tokenHash,input.tokenHash)?json({ok:true}):err('Sign in first',401)}
 if(p==='/auth/logout'&&req.method==='POST'){const input=await body(req,4096);await this.storage.transaction(async tx=>{const s=await tx.get('session');if(s&&equal(s.tokenHash,input.tokenHash))await tx.delete('session')});return json({ok:true})}

 if(p==='/ready')return json({ready:!!(await this.storage.get('initialized'))});
 if(p==='/init'&&req.method==='POST'){const seed=await body(req);await this.storage.transaction(async tx=>{if(await tx.get('initialized'))return;const items=seed.offerings.map((x,i)=>({...x,id:'seed-'+i,active:true,stock:null,imageVersion:null,updatedAt:null}));await tx.put('items',items);await tx.put('initialized',true)});return json({ok:true})}
 if(p==='/catalog'||p==='/admin'){const items=await this.storage.get('items')||[];if(p==='/admin')return json({items,activity:await this.storage.get('activity')||[]});return json({offerings:items.filter(x=>x.active),managed:true})}
 if(p.startsWith('/image/')||p.startsWith('/private-image/')){const privateImage=p.startsWith('/private-image/');const id=p.slice(privateImage?15:7);const items=await this.storage.get('items')||[];const item=items.find(x=>x.id===id&&(privateImage||x.active));if(!item?.imageVersion)return err('Photo not found',404);const data=await this.storage.get('image:'+id);if(!data)return err('Photo not found',404);const raw=atob(data.split(',')[1]);return new Response(Uint8Array.from(raw,c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':privateImage?'no-store':'public, max-age=60'}})}

 if(p==='/bulk'&&req.method==='POST'){
  const input=await body(req,50000),changes=input.changes;
  if(!Array.isArray(changes)||changes.length<1||changes.length>100||!['price','stock','active'].includes(input.field))return err('Select 1–100 items and a valid action');
  const field=input.field,value=input.value;
  if(field==='active'?typeof value!=='boolean':field==='stock'?!(value===null||Number.isInteger(value)&&value>=0&&value<=1000000):!(value===null||typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100000000&&Math.abs(value*100-Math.round(value*100))<0.00001))return err('Invalid value');
  const ids=new Set(changes.map(c=>c?.id));if(ids.size!==changes.length||changes.some(c=>!c||typeof c.id!=='string'||!('expectedUpdatedAt'in c)))return err('Invalid product selection');
  return this.storage.transaction(async tx=>{const items=await tx.get('items')||[],byId=new Map(items.map(p=>[p.id,p]));
   for(const c of changes){const p=byId.get(c.id);if(!p||p.updatedAt!==c.expectedUpdatedAt)return err('One or more products changed. Reload before editing.',409)}
   const now=new Date().toISOString(),next=items.map(p=>ids.has(p.id)?{...p,[field]:value,updatedAt:now}:p);
   const activity=await tx.get('activity')||[];activity.unshift({message:'Bulk '+field+' update for '+ids.size+' products',time:now,actor:input.actor||'Owner'});await tx.put('activity',activity.slice(0,100));await tx.put('items',next);return json({ok:true,count:ids.size})});
 }

 if(p==='/save'||p==='/delete'){
 const input=await body(req),id=input.id||crypto.randomUUID();if(!/^(?:seed-\d+|[a-f0-9-]{36})$/.test(id))return err('Invalid product ID');
 const pic=input.image?photoData(input.image):null;
 return await this.storage.transaction(async tx=>{const items=await tx.get('items')||[];const idx=items.findIndex(x=>x.id===id);const previous=items[idx];if(input.id&&!previous)return err('Product not found',404);if(previous&&input.expectedUpdatedAt!==previous.updatedAt)return err('Product changed in another session. Reload the dashboard.',409);let event;
 if(p==='/delete'){if(!previous)return err('Product not found',404);items.splice(idx,1);await tx.delete('image:'+id);event='Removed '+previous.name}
 else{if(!previous&&items.length>=1000)return err('Catalogue limit reached');const next=product(input,previous,id);if(pic){next.imageVersion=crypto.randomUUID();await tx.put('image:'+id,pic)}else if(input.removeImage){next.imageVersion=null;await tx.delete('image:'+id)}if(previous)items[idx]=next;else items.push(next);event=(previous?'Updated ':'Added ')+next.name}
 const activity=await tx.get('activity')||[];activity.unshift({message:event,time:new Date().toISOString(),actor:input.actor||'Owner'});await tx.put('activity',activity.slice(0,100));await tx.put('items',items);return json({ok:true})})
 }
 return err('Not found',404)
 }catch(e){return err(e instanceof SyntaxError?'Invalid request data':e.message||'Unable to update catalogue')}}
}
async function init(req,env,stub){const ready=await stub.fetch('https://catalog.internal/ready');if((await ready.json()).ready)return;const seed=await env.ASSETS.fetch(new Request(new URL('/active-client.json',req.url)));if(!seed.ok)throw Error('Initial catalogue unavailable');const response=await stub.fetch('https://catalog.internal/init',{method:'POST',body:await seed.text()});if(!response.ok)throw Error('Catalogue initialization failed')}
export default {async fetch(req,env){const u=new URL(req.url),p=u.pathname;
 if(p==='/api/status')return json({app:'BOSAL Store',version:18,demo:true,realOrders:false,ownerDashboard:!!env.CATALOG,ownerSetupConfigured:setupConfigured(env),staffAccounts:!!env.CATALOG,customerRegistration:customerSignupEnabled(env)});
 if(!p.startsWith('/api/'))return env.ASSETS.fetch(req);
 if(!env.CATALOG)return err('Catalogue storage is not configured',503);
 try{
 if(req.method!=='GET'&&req.headers.get('Origin')!==u.origin)return err('Invalid request origin',403);
 const auth=env.CATALOG.get(env.CATALOG.idFromName('bosal-owner-auth-v1'));
 if(p.startsWith('/api/account/')||p.startsWith('/api/team/'))return handleAccount(req,env,p.startsWith('/api/team/')?await authorized(req,auth):false);
 if(p==='/api/owner/setup'&&req.method==='GET'){const state=await(await auth.fetch('https://catalog.internal/auth/state')).json();return json({registered:state.registered,setupAvailable:!state.registered&&setupConfigured(env)})}
 if((p==='/api/owner/register'||p==='/api/owner/login')&&req.method==='POST'){
   const input=await body(req,4096);const email=emailOf(input.email),ip=await digest(req.headers.get('CF-Connecting-IP')||'unknown');const limiter=env.CATALOG.get(env.CATALOG.idFromName('login:'+ip));const rate=await limiter.fetch('https://catalog.internal/rate');if(!(await rate.json()).allowed)return err('Too many attempts. Try again later.',429);
   if(!emailOK(email)||!passwordOK(input.password))return err('Enter a valid email and password (12–128 characters)');
   if(p.endsWith('/register')){
     if(!setupConfigured(env))return err('Owner setup is not configured. Set the OWNER_SETUP_CODE secret on this Worker, then reload this page.',503);
     if(!await setupCodeMatches(env,email,input.code))return err('Invalid owner email or setup code',403);
     const res=await auth.fetch('https://catalog.internal/auth/claim',{method:'POST',body:JSON.stringify({email,password:input.password})});if(!res.ok)return res;return json({ok:true},201);
   }
   const value=token();const res=await auth.fetch('https://catalog.internal/auth/login',{method:'POST',body:JSON.stringify({email,password:input.password,tokenHash:await digest(value)})});if(!res.ok)return res;return json({ok:true},200,{'Set-Cookie':cookie(value,28800)})
 }
 if(p==='/api/owner/logout'&&req.method==='POST'){const value=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)__Host-bosal_owner=([a-f0-9]{64})(?:;|$)/)?.[1];if(value)await auth.fetch('https://catalog.internal/auth/logout',{method:'POST',body:JSON.stringify({tokenHash:await digest(value)})});return json({ok:true},200,{'Set-Cookie':cookie('',0)})}
 const isOwner=p.startsWith('/api/owner/');let role=null,staffInput,actor=null;
 if(isOwner){if(await authorized(req,auth)){role='owner';actor='Owner'}else{const identity=await accountIdentity(req,env);if(identity?.mustChange)return err('Set your own password before managing the store',403);role=identity?.role||null;actor=identity?.email||null;}if(p==='/api/owner/access'&&req.method==='GET')return role==='owner'||canCatalog(role,'/api/owner/products','GET')?json({role}):err('Sign in first',401);
 if(!role)return err('Sign in first',401);if(role!=='owner'){if(req.method==='POST')staffInput=await body(req);if(!canCatalog(role,p,req.method,staffInput))return err('Your role does not permit this action',403)}}


 if(p==='/api/owner/password'&&req.method==='POST'){
   const input=await body(req,4096),ip=await digest(req.headers.get('CF-Connecting-IP')||'unknown'),limiter=env.CATALOG.get(env.CATALOG.idFromName('password:'+ip));const rate=await limiter.fetch('https://catalog.internal/rate');if(!(await rate.json()).allowed)return err('Too many attempts. Try again later.',429);
   const value=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)__Host-bosal_owner=([a-f0-9]{64})(?:;|$)/)?.[1];if(!value)return err('Sign in first',401);
   const res=await auth.fetch('https://catalog.internal/auth/password',{method:'POST',body:JSON.stringify({current:input.current,next:input.next,tokenHash:await digest(value)})});return res.ok?json({ok:true},200,{'Set-Cookie':cookie('',0)}):res;
 }

 const routes={'GET /api/catalog':'/catalog','GET /api/owner/products':'/admin','POST /api/owner/save':'/save','POST /api/owner/delete':'/delete','POST /api/owner/bulk':'/bulk'};let target=routes[req.method+' '+p];if(req.method==='GET'&&/^\/api\/image\/(?:seed-\d+|[a-f0-9-]{36})$/.test(p))target=p.slice(4);if(req.method==='GET'&&/^\/api\/owner\/image\/(?:seed-\d+|[a-f0-9-]{36})$/.test(p))target='/private-image/'+p.split('/').pop();if(!target)return err('Not found',404);
 const stub=env.CATALOG.get(env.CATALOG.idFromName('bosal-main-catalogue'));await init(req,env,stub);return stub.fetch('https://catalog.internal'+target,{method:req.method,...(req.method==='POST'?{body:JSON.stringify({... (staffInput??await body(req)),actor})}:{})})
 }catch(e){return err(e instanceof SyntaxError?'Invalid request':'Catalogue service unavailable',e instanceof SyntaxError?400:503)}
}};
