import test from 'node:test';import assert from 'node:assert/strict';import worker,{BosalCatalog,setupCodeMatches} from '../worker/index.js';import {canCatalog} from '../worker/accounts.js';import {readFileSync} from 'node:fs';
class Storage{constructor(){this.map=new Map()}async get(k){return structuredClone(this.map.get(k))}async put(k,v){this.map.set(k,structuredClone(v))}async delete(k){this.map.delete(k)}async transaction(fn){return fn(this)}}
function setup(){const objects=new Map();return {OWNER_EMAIL:'owner@example.com',OWNER_SETUP_CODE:'test-setup-code-1234567890123456',CATALOG:{idFromName:x=>x,get:id=>{if(!objects.has(id))objects.set(id,new BosalCatalog({storage:new Storage()}));return {fetch:(u,opts)=>objects.get(id).fetch(new Request(u,opts))}}},ASSETS:{fetch:async()=>new Response(readFileSync('public/active-client.json','utf8'))}}}
const origin='https://bosalstore.online';
function request(env,path,data,cookie,extra={}){return worker.fetch(new Request(origin+path,{method:data===undefined?'GET':'POST',headers:{Origin:origin,...(cookie?{Cookie:cookie}:{}),...extra},...(data===undefined?{}:{body:JSON.stringify(data)})}),env)}
test('private catalogue CRUD, persistent edits, visibility and price',async()=>{const env=setup();assert.equal((await request(env,'/api/owner/products')).status,401);assert.equal((await request(env,'/api/owner/save',{})).status,401);const pub=await(await request(env,'/api/catalog')).json();assert.equal(pub.offerings.length,211);const login=await registerAndLogin(env);assert.equal(login.status,200);const full=login.headers.get('Set-Cookie');assert.match(full,/HttpOnly; SameSite=Strict/);const cookie=full.split(';')[0];const product={name:'Test apples',section:'store',unit:'1 kg',category:'Produce',price:1500,stock:3,active:true};assert.equal((await request(env,'/api/owner/save',product,cookie)).status,200);const items=(await(await request(env,'/api/owner/products',undefined,cookie)).json()).items;const p=items.find(x=>x.name==='Test apples');assert.equal(p.price,1500);assert.equal((await request(env,'/api/owner/save',{...p,expectedUpdatedAt:p.updatedAt,price:1700,active:false},cookie)).status,200);assert.equal((await(await request(env,'/api/catalog')).json()).offerings.some(x=>x.id===p.id),false);const updated=(await(await request(env,'/api/owner/products',undefined,cookie)).json()).items.find(x=>x.id===p.id);assert.equal(updated.price,1700);assert.equal((await request(env,'/api/owner/delete',{id:p.id,expectedUpdatedAt:updated.updatedAt},cookie)).status,200);assert.equal((await(await request(env,'/api/owner/products',undefined,cookie)).json()).items.length,211);assert.equal((await request(env,'/api/owner/save',product,cookie,{Origin:'https://other.example'})).status,403)});
test('invalid image and unauthorized owner modifications rejected',async()=>{const env=setup();const login=await registerAndLogin(env);const cookie=login.headers.get('Set-Cookie').split(';')[0];assert.equal((await request(env,'/api/owner/save',{image:'data:image/svg+xml;base64,AAAA'},cookie)).status,400);const p={name:'Photo product',section:'store',category:'Fruit',unit:'1',price:100,stock:1,active:true,image:'data:image/jpeg;base64,/9j//9k='};assert.equal((await request(env,'/api/owner/save',p,cookie)).status,200);const item=(await(await request(env,'/api/catalog')).json()).offerings.find(x=>x.name===p.name);const photo=await request(env,'/api/image/'+item.id);assert.equal(photo.headers.get('Content-Type'),'image/jpeg');assert.equal((await request(env,'/api/owner/products',undefined,'__Host-bosal_owner=fake')).status,401);delete env.OWNER_SETUP_CODE;assert.equal((await request(env,'/api/owner/register',{email:'owner@example.com',code:'wrong',password:'test-only-long-password'})).status,503)});

async function registerAndLogin(env){const credentials={email:env.OWNER_EMAIL,password:'test-only-long-password'};assert.equal((await request(env,'/api/owner/register',{...credentials,code:env.OWNER_SETUP_CODE})).status,201);return request(env,'/api/owner/login',credentials)}
test('only invited owner can register; password belongs to owner and logout revokes session',async()=>{const env=setup();const credentials={email:env.OWNER_EMAIL,password:'owner-picked-private-password'};assert.equal((await request(env,'/api/owner/register',{...credentials,email:'stranger@example.com',code:env.OWNER_SETUP_CODE})).status,403);assert.equal((await request(env,'/api/owner/register',{...credentials,code:'wrong'})).status,403);assert.equal((await request(env,'/api/owner/register',{...credentials,code:env.OWNER_SETUP_CODE})).status,201);assert.equal((await request(env,'/api/owner/register',{...credentials,code:env.OWNER_SETUP_CODE})).status,409);delete env.OWNER_SETUP_CODE;delete env.OWNER_EMAIL;assert.equal((await request(env,'/api/owner/login',{...credentials,password:'wrong-password-123'})).status,401);const login=await request(env,'/api/owner/login',credentials);assert.equal(login.status,200);const c=login.headers.get('Set-Cookie').split(';')[0];assert.equal((await request(env,'/api/owner/products',undefined,c)).status,200);assert.equal((await request(env,'/api/owner/logout',{},c)).status,200);assert.equal((await request(env,'/api/owner/products',undefined,c)).status,401);const state=await(await request(env,'/api/owner/setup')).json();assert.deepEqual(state,{registered:true,setupAvailable:false})});

test('bulk edits are atomic, protected and preserve hidden product photos',async()=>{const env=setup(),login=await registerAndLogin(env),c=login.headers.get('Set-Cookie').split(';')[0];const get=async()=> (await(await request(env,'/api/owner/products',undefined,c)).json()).items;
const items=await get(),changes=items.slice(0,2).map(p=>({id:p.id,expectedUpdatedAt:p.updatedAt}));assert.equal((await request(env,'/api/owner/bulk',{field:'price',value:1200,changes})).status,401);assert.equal((await request(env,'/api/owner/bulk',{field:'price',value:-1,changes},c)).status,400);const result=await request(env,'/api/owner/bulk',{field:'price',value:1200,changes},c);assert.equal(result.status,200);assert.equal((await result.json()).count,2);assert.deepEqual((await get()).slice(0,2).map(p=>p.price),[1200,1200]);assert.equal((await request(env,'/api/owner/bulk',{field:'stock',value:4,changes},c)).status,409);assert.deepEqual((await get()).slice(0,2).map(p=>p.stock),[null,null]);const p={name:'Private product photo',section:'store',category:'Fruit',unit:'1',price:100,stock:1,active:false,image:'data:image/jpeg;base64,/9j//9k='};assert.equal((await request(env,'/api/owner/save',p,c)).status,200);const item=(await get()).find(x=>x.name===p.name);assert.equal((await request(env,'/api/image/'+item.id)).status,404);assert.equal((await request(env,'/api/owner/image/'+item.id)).status,401);assert.equal((await request(env,'/api/owner/image/'+item.id,undefined,c)).status,200)});
test('owner changes own password and invalidates existing session',async()=>{const env=setup(),login=await registerAndLogin(env),c=login.headers.get('Set-Cookie').split(';')[0];assert.equal((await request(env,'/api/owner/password',{current:'wrong-password-123',next:'new-private-password-123'},c)).status,401);assert.equal((await request(env,'/api/owner/password',{current:'test-only-long-password',next:'new-private-password-123'},c)).status,200);assert.equal((await request(env,'/api/owner/products',undefined,c)).status,401);assert.equal((await request(env,'/api/owner/login',{email:env.OWNER_EMAIL,password:'test-only-long-password'})).status,401);assert.equal((await request(env,'/api/owner/login',{email:env.OWNER_EMAIL,password:'new-private-password-123'})).status,200)});

test('owner creates staff accounts directly and the temporary password must be replaced',async()=>{const env=setup(),login=await registerAndLogin(env),owner=login.headers.get('Set-Cookie').split(';')[0];
 assert.equal((await request(env,'/api/team/list')).status,403);
 const email='staff@example.com',temp='TEMP-only-password-1';
 assert.equal((await request(env,'/api/team/create',{email,name:'Staff',role:'inventory_clerk',password:'short'},owner)).status,400);
 assert.equal((await request(env,'/api/team/create',{email,name:'Staff',role:'not_a_role',password:temp},owner)).status,400);
 assert.equal((await request(env,'/api/team/create',{email,name:'Staff',role:'inventory_clerk',password:temp})).status,403);
 assert.equal((await request(env,'/api/team/create',{email,name:'Staff',role:'inventory_clerk',password:temp},owner)).status,201);
 assert.equal((await request(env,'/api/team/create',{email,name:'Staff',role:'manager',password:temp},owner)).status,409);
 const s=await request(env,'/api/account/login',{email,password:temp});assert.equal(s.status,200);const c=s.headers.get('Set-Cookie').split(';')[0];
 assert.equal((await(await request(env,'/api/account/me',undefined,c)).json()).user.mustChange,true);
 assert.equal((await request(env,'/api/owner/products',undefined,c)).status,403);
 assert.equal((await request(env,'/api/owner/access',undefined,c)).status,403);
 assert.equal((await request(env,'/api/account/password',{current:temp,next:temp},c)).status,400);
 assert.equal((await request(env,'/api/account/password',{current:'wrong-password-123',next:'staff-private-password'},c)).status,401);
 assert.equal((await request(env,'/api/account/password',{current:temp,next:'staff-private-password'},c)).status,200);
 assert.equal((await request(env,'/api/account/me',undefined,c)).status,401);
 assert.equal((await request(env,'/api/account/login',{email,password:temp})).status,401);
 const s2=await request(env,'/api/account/login',{email,password:'staff-private-password'});const c2=s2.headers.get('Set-Cookie').split(';')[0];
 assert.equal((await(await request(env,'/api/owner/access',undefined,c2)).json()).role,'inventory_clerk');
 assert.equal((await request(env,'/api/team/list',undefined,c2)).status,403);
 const items=(await(await request(env,'/api/owner/products',undefined,c2)).json()).items,changes=[{id:items[0].id,expectedUpdatedAt:items[0].updatedAt}];
 assert.equal((await request(env,'/api/owner/bulk',{field:'price',value:50,changes},c2)).status,403);
 assert.equal((await request(env,'/api/owner/bulk',{field:'stock',value:3,changes},c2)).status,200);
 assert.equal((await request(env,'/api/owner/delete',changes[0],c2)).status,403);
 assert.equal((await request(env,'/api/team/role',{email,role:'manager',active:true},owner)).status,200);
 assert.equal((await request(env,'/api/owner/products',undefined,c2)).status,401);
 const s3=await request(env,'/api/account/login',{email,password:'staff-private-password'}),c3=s3.headers.get('Set-Cookie').split(';')[0];
 assert.equal((await request(env,'/api/owner/delete',{id:items[1].id,expectedUpdatedAt:items[1].updatedAt},c3)).status,200);
 assert.equal((await request(env,'/api/team/reset',{email,password:'RESET-only-password-2'},owner)).status,200);
 assert.equal((await request(env,'/api/owner/products',undefined,c3)).status,401);
 const s4=await request(env,'/api/account/login',{email,password:'RESET-only-password-2'});
 assert.equal((await(await request(env,'/api/account/me',undefined,s4.headers.get('Set-Cookie').split(';')[0])).json()).user.mustChange,true);
 assert.equal((await request(env,'/api/team/role',{email,role:'manager',active:false},owner)).status,200);
 assert.equal((await request(env,'/api/account/login',{email,password:'RESET-only-password-2'})).status,401);
 const list=await(await request(env,'/api/team/list',undefined,owner)).json();assert.equal(list.members.length,1);assert.equal(list.members[0].active,false);assert.equal(list.members[0].role,'manager')});

test('customer signup cannot be opened without mail and explicit launch flag',async()=>{const env=setup();assert.equal((await(await request(env,'/api/account/config')).json()).customerRegistration,false);assert.equal((await request(env,'/api/account/customer-start',{email:'customer@example.com'})).status,503);assert.equal((await request(env,'/api/account/register',{kind:'customer',email:'customer@example.com',name:'Customer',password:'private-password-123',code:'a'.repeat(64)})).status,503)});

test('owner setup needs only the setup code, never expires, and honours a pinned email',async()=>{const code='test-only-private-code-0123456789';
 assert.equal(await setupCodeMatches({OWNER_SETUP_CODE:code},'anyone@example.com',code),true);
 assert.equal(await setupCodeMatches({OWNER_SETUP_CODE:code},'anyone@example.com','different-private-code-0123456789'),false);
 assert.equal(await setupCodeMatches({},'anyone@example.com',code),false);
 assert.equal(await setupCodeMatches({OWNER_SETUP_CODE:'too-short-to-use'},'anyone@example.com','too-short-to-use'),false);
 const pinned={OWNER_EMAIL:'owner@example.com',OWNER_SETUP_CODE:code};
 assert.equal(await setupCodeMatches(pinned,'owner@example.com',code),true);
 assert.equal(await setupCodeMatches(pinned,'stranger@example.com',code),false);
 assert.equal(await setupCodeMatches({OWNER_EMAIL:'not-an-email',OWNER_SETUP_CODE:code},'owner@example.com',code),false)});

test('per-item prices, and spreadsheet import of price, stock and visibility',async()=>{const env=setup(),login=await registerAndLogin(env),c=login.headers.get('Set-Cookie').split(';')[0];
 const get=async()=>(await(await request(env,'/api/owner/products',undefined,c)).json()).items;
 let items=await get();const a=items[0],b=items[1];
 const r=await request(env,'/api/owner/bulk',{field:'price',changes:[{id:a.id,expectedUpdatedAt:a.updatedAt,value:1111},{id:b.id,expectedUpdatedAt:b.updatedAt,value:2222}]},c);
 assert.equal(r.status,200);assert.equal((await r.json()).count,2);
 items=await get();assert.equal(items.find(x=>x.id===a.id).price,1111);assert.equal(items.find(x=>x.id===b.id).price,2222);
 const a2=items.find(x=>x.id===a.id);
 assert.equal((await request(env,'/api/owner/bulk',{field:'price',changes:[{id:a2.id,expectedUpdatedAt:a2.updatedAt,value:-1}]},c)).status,400);
 assert.equal((await request(env,'/api/owner/import',{rows:[{id:a2.id,expectedUpdatedAt:a2.updatedAt,price:3333,stock:7,active:false}]})).status,401);
 assert.equal((await request(env,'/api/owner/import',{rows:[{id:a2.id,expectedUpdatedAt:a2.updatedAt,price:3333,stock:7,active:false}]},c)).status,200);
 items=await get();const a3=items.find(x=>x.id===a2.id);
 assert.equal(a3.price,3333);assert.equal(a3.stock,7);assert.equal(a3.active,false);
 assert.equal((await request(env,'/api/owner/import',{rows:[{id:a3.id,expectedUpdatedAt:a2.updatedAt,price:10}]},c)).status,409);
 assert.equal((await request(env,'/api/owner/import',{rows:[{id:'seed-999999',expectedUpdatedAt:null,price:10}]},c)).status,409);
 assert.equal((await request(env,'/api/owner/import',{rows:[{id:a3.id,expectedUpdatedAt:a3.updatedAt,price:1.234}]},c)).status,400);
 assert.equal((await request(env,'/api/owner/import',{rows:[{id:a3.id,expectedUpdatedAt:a3.updatedAt,stock:2.5}]},c)).status,400);
 assert.equal((await request(env,'/api/owner/import',{rows:[]},c)).status,400);
 assert.equal((await get()).find(x=>x.id===a3.id).price,3333)});

test('owner sets the delivery areas and fees that customers see',async()=>{const env=setup(),login=await registerAndLogin(env),c=login.headers.get('Set-Cookie').split(';')[0];
 const before=await(await request(env,'/api/catalog')).json();
 assert.equal(before.delivery.enabled,true);assert.ok(before.delivery.zones.length>0);
 assert.equal((await request(env,'/api/owner/settings',{delivery:{zones:[{name:'Town',fee:800}]}})).status,401);
 for(const bad of [{zones:[{name:'',fee:800}]},{zones:[{name:'A',fee:-5}]},{zones:[{name:'A',fee:1},{name:'a',fee:2}]},{zones:Array.from({length:13},(x,i)=>({name:'Z'+i,fee:1}))},{zones:[{name:'A',fee:1}],minOrder:'abc'}])
  assert.equal((await request(env,'/api/owner/settings',{delivery:bad},c)).status,400);
 const saved=await request(env,'/api/owner/settings',{delivery:{enabled:true,zones:[{name:'Hilltop',fee:500},{name:'Far villages',fee:null}],minOrder:2000,freeFrom:20000,prepNote:'Hot meals take longer',note:'Rider confirms the fee'}},c);
 assert.equal(saved.status,200);
 const after=await(await request(env,'/api/catalog')).json();
 assert.deepEqual(after.delivery.zones,[{name:'Hilltop',fee:500},{name:'Far villages',fee:null}]);
 assert.equal(after.delivery.minOrder,2000);assert.equal(after.delivery.freeFrom,20000);
 const admin=await(await request(env,'/api/owner/products',undefined,c)).json();
 assert.equal(admin.delivery.zones.length,2);
 assert.equal((await request(env,'/api/owner/settings',{delivery:{enabled:false,zones:[]}},c)).status,200);
 assert.equal((await(await request(env,'/api/catalog')).json()).delivery.enabled,false)});

test('editing a product keeps the icon the storefront falls back to',async()=>{const env=setup(),login=await registerAndLogin(env),c=login.headers.get('Set-Cookie').split(';')[0];
 const items=(await(await request(env,'/api/owner/products',undefined,c)).json()).items,p=items.find(x=>x.icon);
 assert.ok(p,'seed products carry an icon');
 assert.equal((await request(env,'/api/owner/save',{...p,expectedUpdatedAt:p.updatedAt,price:999},c)).status,200);
 const after=(await(await request(env,'/api/owner/products',undefined,c)).json()).items.find(x=>x.id===p.id);
 assert.equal(after.icon,p.icon);assert.equal(after.price,999)});

test('role permissions cover the import and delivery endpoints',()=>{
 assert.equal(canCatalog('manager','/api/owner/settings','POST'),true);
 assert.equal(canCatalog('catalog_editor','/api/owner/settings','POST'),false);
 assert.equal(canCatalog('catalog_editor','/api/owner/import','POST'),true);
 assert.equal(canCatalog('inventory_clerk','/api/owner/import','POST'),false);
 assert.equal(canCatalog('inventory_clerk','/api/owner/settings','POST'),false);
 assert.equal(canCatalog('inventory_clerk','/api/owner/bulk','POST',{field:'stock'}),true)});
