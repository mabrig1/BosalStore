'use strict';
const $=id=>document.getElementById(id);
let items=[],delivery=null,editing=null,busy=false,shown=40,selected=new Set(),visibleRows=[],role='owner';
const money=n=>n===null?'Price on request':'₦'+Number(n).toLocaleString('en-NG');
const feeLabel=n=>n===null?'fee on enquiry':'₦'+Number(n).toLocaleString('en-NG');
function msg(s){$('message').textContent=s}
async function api(path,data){const res=await fetch('/api/owner/'+path,{method:data===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',...(data===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});const result=await res.json();if(!res.ok){const e=Error(result.error||'Request failed');e.status=res.status;throw e}return result}
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
function signedIn(yes){$('register').hidden=true;$('login').hidden=yes;$('dashboard').hidden=!yes;$('logout').hidden=!yes;if(!yes){selected.clear();for(const id of ['bulkEditor','passwordEditor','deliveryEditor'])if($(id).open)$(id).close();items=[];delivery=null;$('products').replaceChildren();$('activity').replaceChildren();$('stats').replaceChildren();if($('editor').open)$('editor').close()}}
const mayEdit=()=>role!=='inventory_clerk';
const maySettings=()=>role==='owner'||role==='manager';
async function load(){try{const access=await api('access');role=access.role;const d=await api('products');items=d.items;delivery=d.delivery;selected.clear();signedIn(true);$('accessRole').textContent='Signed in as '+role.replaceAll('_',' ');$('teamLink').hidden=role!=='owner';$('account').hidden=role!=='owner';$('new').hidden=!mayEdit();$('quickAdd').hidden=!mayEdit();$('export').hidden=!mayEdit();$('importOpen').hidden=!mayEdit();$('deliveryOpen').hidden=!maySettings();$('quickDelivery').hidden=!maySettings();deliverySummary();const old=$('categoryFilter').value;$('categoryFilter').replaceChildren(new Option('All categories',''),...[...new Set(items.map(p=>p.category))].sort().map(c=>new Option(c,c)));$('categoryFilter').value=[...$('categoryFilter').options].some(o=>o.value===old)?old:'';render();$('activity').replaceChildren(...d.activity.map(a=>{const li=document.createElement('li');li.textContent=a.message+(a.actor?' · '+a.actor:'')+' — '+new Date(a.time).toLocaleString();return li}));const cats=[...new Set(items.map(p=>p.category))];$('categories').replaceChildren(...cats.map(c=>{const o=document.createElement('option');o.value=c;return o}))}catch(e){signedIn(false);msg(e.status===401?'Sign in to manage the store.':e.message)}}
function url(p){return '/api/owner/image/'+encodeURIComponent(p.id)+'?v='+encodeURIComponent(p.imageVersion)}
function matchingItems(){const q=$('search').value.toLowerCase(),filter=$('filter').value,cat=$('categoryFilter').value;const m=items.filter(p=>(p.name+' '+p.category).toLowerCase().includes(q)&&(!cat||p.category===cat)&&(filter==='all'||filter===p.section||filter==='hidden'&&!p.active||filter==='out'&&p.stock===0||filter==='low'&&p.stock>0&&p.stock<=5||filter==='unpriced'&&p.price===null||filter==='noimage'&&!p.imageVersion));const sort=$('sortProducts').value;if(sort==='name')m.sort((a,b)=>a.name.localeCompare(b.name));if(sort==='price')m.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity));if(sort==='stock')m.sort((a,b)=>(a.stock??Infinity)-(b.stock??Infinity));return m}
function selectionState(){$('selectedCount').textContent=selected.size+' selected';$('bulkOpen').disabled=!selected.size}
// Price and stock are editable straight on the row: type a figure, press Enter or Save.
function inlineEditor(p){
 const box=el('div',undefined,'inline-edit');
 const price=el('input'),stock=el('input'),save=el('button','Save','inline-save');
 price.type='number';price.min='0';price.step='.01';price.max='100000000';price.placeholder='Price ₦';price.value=p.price??'';price.setAttribute('aria-label','Price for '+p.name);
 stock.type='number';stock.min='0';stock.step='1';stock.max='1000000';stock.placeholder='Stock';stock.value=p.stock??'';stock.setAttribute('aria-label','Stock for '+p.name);
 save.disabled=true;save.type='button';
 const unchanged=()=>(mayEdit()?price.value.trim()===String(p.price??''):true)&&stock.value.trim()===String(p.stock??'');
 const check=()=>{save.disabled=unchanged()};
 price.oninput=stock.oninput=check;
 const commit=async()=>{
  const priceRaw=price.value.trim(),stockRaw=stock.value.trim();
  const nextPrice=priceRaw===''?null:Number(priceRaw),nextStock=stockRaw===''?null:Number(stockRaw);
  if(nextPrice!==null&&(!Number.isFinite(nextPrice)||nextPrice<0)){msg('Enter a price of 0 or more, or leave it blank for "price on request".');return}
  if(nextStock!==null&&(!Number.isInteger(nextStock)||nextStock<0)){msg('Enter a whole number for stock, or leave it blank.');return}
  save.disabled=true;
  try{
   if(mayEdit())await api('save',{name:p.name,section:p.section,category:p.category,unit:p.unit,description:p.description||'',active:p.active,price:nextPrice,stock:nextStock,id:p.id,expectedUpdatedAt:p.updatedAt});
   else await api('bulk',{field:'stock',value:nextStock,changes:[{id:p.id,expectedUpdatedAt:p.updatedAt}]});
   await load();msg('Saved '+p.name+'.');
  }catch(e){msg(e.message);save.disabled=false}
 };
 save.onclick=commit;
 price.onkeydown=stock.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!save.disabled)commit()}};
 if(mayEdit())box.append(price);
 box.append(stock,save);
 return box;
}
function render(){
 const stats=[['Total items',items.length],['Visible',items.filter(p=>p.active).length],['Hidden',items.filter(p=>!p.active).length],['Out of stock',items.filter(p=>p.stock===0).length],['Low stock (1–5)',items.filter(p=>p.stock>0&&p.stock<=5).length],['No product photo',items.filter(p=>!p.imageVersion).length],['Price not set',items.filter(p=>p.price===null).length],['Restaurant',items.filter(p=>p.section==='restaurant').length]];
 $('stats').replaceChildren(...stats.map(([label,n])=>{const d=el('div',undefined,'stat');d.append(el('strong',n),el('span',label));return d}));
 const matching=matchingItems();visibleRows=matching.slice(0,shown);
 $('count').textContent='Showing '+visibleRows.length+' of '+matching.length+' products';
 $('moreProducts').hidden=visibleRows.length>=matching.length;
 $('products').replaceChildren(...visibleRows.map(p=>{
  const row=el('article',undefined,'product');
  const select=el('input');select.type='checkbox';select.className='bulk-select';select.checked=selected.has(p.id);select.setAttribute('aria-label','Select '+p.name);
  select.onchange=()=>{if(select.checked&&selected.size>=100){select.checked=false;msg('Select up to 100 products at once.');return}if(select.checked)selected.add(p.id);else selected.delete(p.id);selectionState()};
  const photo=p.imageVersion?el('img',undefined,'thumb'):el('div',p.icon||'📦','thumb');
  if(photo.tagName==='IMG'){photo.src=url(p);photo.alt=p.name;photo.loading='lazy'}
  const info=el('div');
  info.append(el('strong',p.name),el('small',p.category+' · '+p.unit+' · '+money(p.price)),el('small',(p.active?'Visible':'Hidden')+' · Stock: '+(p.stock??'Not tracked')));
  info.append(inlineEditor(p));
  const actions=el('div',undefined,'actions'),edit=el('button','Edit'),hide=el('button',p.active?'Hide':'Show','quiet'),remove=el('button','Remove','danger');
  edit.onclick=()=>open(p);
  hide.onclick=async()=>{hide.disabled=true;try{await api('bulk',{field:'active',value:!p.active,changes:[{id:p.id,expectedUpdatedAt:p.updatedAt}]});await load();msg(p.active?'Product hidden':'Product visible')}catch(e){msg(e.message);hide.disabled=false}};
  remove.onclick=async()=>{if(!confirm('Permanently remove '+p.name+'? Use Hide if you want to keep it.'))return;remove.disabled=true;try{await api('delete',{id:p.id,expectedUpdatedAt:p.updatedAt});await load();msg('Removed '+p.name)}catch(e){msg(e.message);remove.disabled=false}};
  if(mayEdit())actions.append(edit,hide);
  if(role==='owner'||role==='manager')actions.append(remove);
  row.append(select,photo,info,actions);return row}));
 selectionState();
}
function open(p){editing=p||null;$('productform').reset();$('formtitle').textContent=p?'Edit '+p.name:'Add product';for(const k of ['name','section','category','unit','price','stock','description'])$(k).value=p?.[k]??(k==='section'?'store':k==='unit'?'1 item':'');$('active').checked=p?.active!==false;$('preview').hidden=true;$('preview').removeAttribute('src');if(p?.imageVersion){$('preview').src=url(p);$('preview').hidden=false}$('editor').showModal()}
async function jpeg(file){if(!file||file.size>15000000)throw Error('Choose an image smaller than 15 MB');const bitmap=await createImageBitmap(file);try{const scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);let s=c.toDataURL('image/jpeg',.8);if(s.length>800000)s=c.toDataURL('image/jpeg',.5);if(s.length>800000)throw Error('Image too large after compression');return s}finally{bitmap.close()}}
$('photo').onchange=async()=>{try{if(!$('photo').files.length)return;$('preview').src=await jpeg($('photo').files[0]);$('preview').hidden=false;$('removeImage').checked=false}catch(e){$('photo').value='';msg(e.message)}};
$('login').onsubmit=async e=>{e.preventDefault();const button=$('login').querySelector('button');button.disabled=true;try{await api('login',{email:$('email').value,password:$('password').value});$('password').value='';msg('Signed in');await load()}catch(e){msg(e.message)}finally{button.disabled=false}};
$('logout').onclick=async()=>{try{if(role==='owner')await api('logout',{});else await fetch('/api/account/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});signedIn(false);msg('Signed out');await setupState()}catch(e){msg(e.message)}};
$('new').onclick=$('quickAdd').onclick=()=>open(null);
$('quickManage').onclick=()=>{$('manageHeading').scrollIntoView({block:'start'});$('search').focus({preventScroll:true})};
$('cancel').onclick=()=>$('editor').close();
$('search').oninput=$('filter').onchange=$('categoryFilter').onchange=$('sortProducts').onchange=()=>{shown=40;selected.clear();render()};
$('productform').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('save').disabled=true;try{const data={};for(const k of ['name','section','category','unit','price','stock','description'])data[k]=$(k).value;data.active=$('active').checked;data.removeImage=$('removeImage').checked;if(editing){data.id=editing.id;data.expectedUpdatedAt=editing.updatedAt}if($('photo').files.length)data.image=await jpeg($('photo').files[0]);await api('save',data);$('editor').close();await load();msg('Product saved! You can view it in your store if it is marked visible.')}catch(e){alert(e.message)}finally{busy=false;$('save').disabled=false}};
const csvFields=['id','name','section','category','unit','price','stock','active','description'];
$('export').onclick=()=>{const safe=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"';const csv=[csvFields.join(','),...items.map(p=>csvFields.map(k=>safe(p[k])).join(','))].join('\r\n');const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=el('a');a.href=u;a.download='bosal-catalogue.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
// Spreadsheet round trip: download the list, edit prices in Excel, upload it back.
function parseCSV(text){const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else quoted=false}else field+=c}
  else if(c==='"')quoted=true;
  else if(c===','){row.push(field);field=''}
  else if(c==='\n'){row.push(field);field='';rows.push(row);row=[]}
  else if(c!=='\r')field+=c}
 if(field!==''||row.length){row.push(field);rows.push(row)}
 return rows.filter(r=>r.some(v=>v.trim()!==''))}
const cell=v=>String(v??'').replace(/^'(?=[=+\-@\t\r])/,'').trim();
function readNumber(raw){const t=cell(raw).replace(/[₦,\s]/g,'');return t===''?null:Number(t)}
function readFlag(raw){const t=cell(raw).toLowerCase();if(['true','yes','y','1','visible'].includes(t))return true;if(['false','no','n','0','hidden'].includes(t))return false;return undefined}
$('importOpen').onclick=()=>$('importFile').click();
$('importFile').onchange=async()=>{
 const file=$('importFile').files[0];$('importFile').value='';
 if(!file)return;
 if(file.size>3000000){msg('That file is too large. Export the list again and edit that copy.');return}
 try{
  const rows=parseCSV(await file.text());
  if(rows.length<2)throw Error('That file has no product rows.');
  const header=rows[0].map(h=>cell(h).toLowerCase());
  const col=name=>header.indexOf(name);
  if(col('id')<0)throw Error('The file needs an "id" column. Use Download product list to get the right format.');
  if(col('price')<0&&col('stock')<0&&col('active')<0)throw Error('The file needs a price, stock or active column to change anything.');
  const byId=new Map(items.map(p=>[p.id,p]));
  const changes=[];let unknown=0,bad=0,same=0;
  for(const r of rows.slice(1)){
   const id=cell(r[col('id')]),p=byId.get(id);
   if(!p){unknown++;continue}
   const change={id,expectedUpdatedAt:p.updatedAt};let touched=false;
   if(col('price')>=0){const v=readNumber(r[col('price')]);if(v!==null&&(!Number.isFinite(v)||v<0)){bad++;continue}const rounded=v===null?null:Math.round(v*100)/100;if(rounded!==p.price){change.price=rounded;touched=true}}
   if(col('stock')>=0){const v=readNumber(r[col('stock')]);if(v!==null&&(!Number.isInteger(v)||v<0)){bad++;continue}if(v!==p.stock){change.stock=v;touched=true}}
   if(col('active')>=0){const v=readFlag(r[col('active')]);if(v!==undefined&&v!==p.active){change.active=v;touched=true}}
   if(touched)changes.push(change);else same++;
  }
  if(bad)throw Error(bad+' row(s) have an invalid price or stock figure. Fix them and upload again.');
  if(!changes.length){msg('Nothing to change — '+same+' product(s) already match the file'+(unknown?', and '+unknown+' row(s) did not match any product.':'.'));return}
  if(changes.length>1000)throw Error('Import at most 1000 changed products at a time.');
  if(!confirm('Update '+changes.length+' product(s) from this file?'+(unknown?'\n'+unknown+' row(s) do not match any product and will be ignored.':'')))return;
  const result=await api('import',{rows:changes});
  await load();msg('Updated '+result.count+' product(s) from your file.'+(unknown?' '+unknown+' unmatched row(s) ignored.':''));
 }catch(e){msg(e.message)}
};
async function setupState(){try{const d=await api('setup');$('showRegister').hidden=d.registered||!d.setupAvailable;if(d.registered)return;if(d.setupAvailable){$('login').hidden=true;$('register').hidden=false;msg('No administrator account exists yet. Create yours below — you only do this once.')}else msg('No administrator account exists yet. Set the OWNER_SETUP_CODE secret on this Worker, then reload this page.')}catch(e){msg(e.message)}}
$('showRegister').onclick=()=>{$('login').hidden=true;$('register').hidden=false;msg('Create your private administrator account.')};
$('backLogin').onclick=()=>{$('register').hidden=true;$('login').hidden=false;msg('Sign in to manage the store.')};
$('register').onsubmit=async e=>{e.preventDefault();if($('newPassword').value!==$('confirmPassword').value){msg('Passwords do not match');return}const btn=$('register').querySelector('button');btn.disabled=true;try{const email=$('registerEmail').value;await api('register',{email,code:$('setupCode').value,password:$('newPassword').value});$('register').reset();$('email').value=email;$('register').hidden=true;$('login').hidden=false;$('showRegister').hidden=true;msg('Your account is ready. Sign in using your email and the password you just chose.')}catch(e){msg(e.message)}finally{btn.disabled=false}};
$('moreProducts').onclick=()=>{shown+=40;render()};
$('refresh').onclick=()=>load();
$('selectPage').onclick=()=>{for(const p of visibleRows){if(selected.size>=100)break;selected.add(p.id)}render()};
$('clearSelection').onclick=()=>{selected.clear();render()};
function updateBulkField(){const field=$('bulkField').value;$('bulkNumericLabel').hidden=field==='active'||field==='adjust';$('bulkVisibilityLabel').hidden=field!=='active';$('bulkPercentLabel').hidden=field!=='adjust';$('bulkRoundLabel').hidden=field!=='adjust';$('bulkValue').step=field==='stock'?'1':'.01';$('bulkValue').max=field==='stock'?'1000000':'100000000';const p=items.find(p=>selected.size===1&&selected.has(p.id));$('bulkValue').value=field==='adjust'?'':(p?.[field]??'');$('bulkVisibility').value=String(p?.active??true)}
function openBulk(){if(!selected.size)return;$('bulkSummary').textContent=selected.size+' selected product(s).';for(const o of $('bulkField').options)o.disabled=!mayEdit()&&o.value!=='stock';$('bulkField').value=mayEdit()?'price':'stock';updateBulkField();$('bulkEditor').showModal()}
$('bulkOpen').onclick=openBulk;$('bulkField').onchange=updateBulkField;$('bulkCancel').onclick=()=>$('bulkEditor').close();
$('bulkForm').onsubmit=async e=>{
 e.preventDefault();const field=$('bulkField').value;
 const chosen=items.filter(p=>selected.has(p.id));
 let payload;
 if(field==='adjust'){
  const percent=Number($('bulkPercent').value),step=Number($('bulkRound').value);
  if(!Number.isFinite(percent)||percent<=-100||percent>1000){msg('Enter a percentage between -100 and 1000.');return}
  const priced=chosen.filter(p=>p.price!==null);
  if(!priced.length){msg('None of the selected products has a price yet. Set a price first.');return}
  const changes=priced.map(p=>{const raw=p.price*(1+percent/100);const v=step>0?Math.round(raw/step)*step:Math.round(raw*100)/100;return {id:p.id,expectedUpdatedAt:p.updatedAt,value:Math.max(0,Math.min(100000000,v))}});
  const sample=priced[0],preview=money(sample.price)+' becomes '+money(changes[0].value);
  const skipped=chosen.length-priced.length;
  if(!confirm((percent>=0?'Raise ':'Lower ')+changes.length+' price(s) by '+Math.abs(percent)+'%?\nFor example, '+sample.name+': '+preview+(skipped?'\n'+skipped+' product(s) without a price will be left alone.':'')))return;
  payload={field:'price',changes};
 }else{
  const raw=$('bulkValue').value,value=field==='active'?$('bulkVisibility').value==='true':raw===''?null:Number(raw);
  const changes=chosen.map(p=>({id:p.id,expectedUpdatedAt:p.updatedAt}));
  if(!changes.length||!confirm('Apply this '+field+' change to '+changes.length+' product(s)?'))return;
  payload={field,value,changes};
 }
 $('bulkSave').disabled=true;
 try{const result=await api('bulk',payload);$('bulkEditor').close();await load();msg('Updated '+result.count+' product(s).')}catch(e){alert(e.message)}finally{$('bulkSave').disabled=false}
};
// Delivery areas and fees, set by the owner and shown to customers on the storefront.
function deliverySummary(){
 if(!delivery||!maySettings()){$('deliveryNow').textContent='';return}
 if(!delivery.enabled){$('deliveryNow').textContent='Delivery is switched off — the store shows pickup only.';return}
 $('deliveryNow').textContent=delivery.zones.length?'Delivery areas: '+delivery.zones.map(z=>z.name+' ('+feeLabel(z.fee)+')').join(' · '):'No delivery areas set yet.';
}
function zoneRow(zone){
 const row=el('div',undefined,'zone-row');
 const name=el('input'),fee=el('input'),remove=el('button','Remove','quiet');
 name.maxLength=40;name.placeholder='Area name, e.g. Nsukka town';name.value=zone?.name||'';name.setAttribute('aria-label','Delivery area name');name.required=true;
 fee.type='number';fee.min='0';fee.step='.01';fee.max='1000000';fee.placeholder='Fee ₦ (blank = on enquiry)';fee.value=zone?.fee??'';fee.setAttribute('aria-label','Delivery fee');
 remove.type='button';remove.onclick=()=>{row.remove();if(!$('zoneList').children.length)$('zoneList').append(zoneRow(null))};
 row.append(name,fee,remove);return row;
}
function openDelivery(){
 const d=delivery||{enabled:true,zones:[],minOrder:null,freeFrom:null,prepNote:'',note:''};
 $('deliveryEnabled').checked=d.enabled!==false;
 $('zoneList').replaceChildren(...(d.zones.length?d.zones:[null]).map(zoneRow));
 $('minOrder').value=d.minOrder??'';$('freeFrom').value=d.freeFrom??'';
 $('prepNote').value=d.prepNote||'';$('deliveryNote').value=d.note||'';
 $('deliveryEditor').showModal();
}
$('deliveryOpen').onclick=$('quickDelivery').onclick=openDelivery;
$('deliveryCancel').onclick=()=>$('deliveryEditor').close();
$('addZone').onclick=()=>$('zoneList').append(zoneRow(null));
$('deliveryForm').onsubmit=async e=>{
 e.preventDefault();
 const zones=[...$('zoneList').children].map(row=>{const [name,fee]=row.querySelectorAll('input');return {name:name.value.trim(),fee:fee.value.trim()===''?null:Number(fee.value)}}).filter(z=>z.name!=='');
 if($('deliveryEnabled').checked&&!zones.length){msg('Add at least one delivery area, or switch delivery off.');return}
 $('deliverySave').disabled=true;
 try{
  const result=await api('settings',{delivery:{enabled:$('deliveryEnabled').checked,zones,minOrder:$('minOrder').value===''?null:Number($('minOrder').value),freeFrom:$('freeFrom').value===''?null:Number($('freeFrom').value),prepNote:$('prepNote').value,note:$('deliveryNote').value}});
  delivery=result.delivery;$('deliveryEditor').close();deliverySummary();await load();msg('Delivery areas and fees updated. Customers see them on the store page.');
 }catch(e){alert(e.message)}finally{$('deliverySave').disabled=false}
};
$('account').onclick=()=>{$('passwordForm').reset();$('passwordEditor').showModal()};
$('passwordCancel').onclick=()=>$('passwordEditor').close();
$('passwordForm').onsubmit=async e=>{e.preventDefault();if($('changePassword').value!==$('changeConfirm').value){alert('Passwords do not match');return}$('passwordSave').disabled=true;try{await api('password',{current:$('currentPassword').value,next:$('changePassword').value});$('passwordForm').reset();$('passwordEditor').close();signedIn(false);msg('Password changed. Sign in with your new password.');await setupState()}catch(e){alert(e.message)}finally{$('passwordSave').disabled=false}};
(async()=>{await load();if(!$('login').hidden)await setupState()})();
