import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {writeFileSync} from 'node:fs';
const base='http://127.0.0.1:4001';
const results=[];
const dbUri='mongodb://127.0.0.1:27017/clinic_os_e2e_test?replicaSet=rs0&directConnection=true';
await mongoose.connect(dbUri);
const db=mongoose.connection.db;
assert.equal(db.databaseName,'clinic_os_e2e_test');
assert.equal((await db.collection('clinics').findOne({slug:'northstar-family-clinic'})).name,'E2E Clinic Updated');
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900},acceptDownloads:true}); const p=await ctx.newPage();
let token,patient,medicine,service;
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
async function api(path,method='GET',body,expected=0){
 const r=await fetch(base+'/api/v1'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const j=await r.json();if(expected){assert.equal(r.status,expected,JSON.stringify(j));return j;}
 assert.ok(r.ok,path+' '+r.status+' '+JSON.stringify(j).slice(0,450));return j.data;
}
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS',name);}catch(e){results.push({name,status:'FAIL',message:String(e.message).slice(0,500)});console.log('FAIL',name,String(e.message).slice(0,500));}finally{writeFileSync('/tmp/clinic-fix-audit.json',JSON.stringify(results,null,2));}}
const go=async path=>{await p.goto(base+'/clinic/'+path);await p.locator('main h1').first().waitFor({timeout:8000});};
try{
 await check('Chrome login',async()=>{await p.goto(base+'/login');await p.locator('input[type=email]').fill('admin@clinic.local');await p.locator('input[type=password]').fill(process.env.CLINIC_TEST_PASSWORD);await p.locator('button[type=submit]').click();await p.waitForURL('**/clinic/**');token=await p.evaluate(()=>JSON.parse(localStorage.getItem('clinic-os-auth')).state.accessToken);assert.ok(token);assert.equal((await api('/settings/profile')).name,'E2E Clinic Updated');});
 if(!token)throw Error('Login blocked');
 const candidates=await api('/patients?search=Demo%20Patient%20001&limit=5');patient=candidates[0];assert.ok(patient);
 const cat=await api('/pharmacy/catalogue');medicine=cat.find(m=>m.name==='E2E Medicine');service=(await api('/services')).find(s=>s.name==='E2E Service');assert.ok(medicine&&service);
 const today=new Date(Date.now()+330*60000).toISOString().slice(0,10);
 const oldDate='2026-11-22';
 await check('Existing 10-day billing remains 333 demo invoices and reconciles',async()=>{const r=await api('/reports/register?kind=billing&from=2026-11-22&to=2026-12-01');const own=r.rows.filter(x=>String(x[2]).startsWith('Demo Patient '));assert.equal(own.length,333);assert.equal(own.reduce((a,x)=>a+Number(x[5]),0),209370);assert.equal(own.reduce((a,x)=>a+Number(x[6]),0),178350);assert.equal(own.reduce((a,x)=>a+Number(x[7]),0),31020);});
 await check('Historical dashboard date uses selected day',async()=>{const d=await api('/dashboard?date='+oldDate);assert.equal(d.invoicesToday,22);assert.equal(d.revenueToday,1386000);assert.equal(d.collectionsToday,1195000);await go('dashboard');await p.getByLabel('Dashboard date').fill(oldDate);await p.getByText('₹13,860.00',{exact:true}).waitFor();});
 await check('Invalid dashboard date rejected',async()=>{await api('/dashboard?date=2026-02-31','GET',undefined,400);});
 await check('Patient check-in button persists one visit; repeat click is idempotent',async()=>{await go('patients/'+patient._id);await p.getByRole('button',{name:'Record today’s visit'}).click();await p.getByRole('status').filter({hasText:"Today's visit recorded"}).waitFor();const first=await api('/patients/'+patient._id+'/visits');assert.equal(first.filter(v=>v.day===today).length,1);await p.getByRole('button',{name:'Record today’s visit'}).click();await p.waitForTimeout(500);const again=await api('/patients/'+patient._id+'/visits');assert.equal(again.length,first.length);assert.equal((await api('/patients/'+patient._id)).totalVisits,again.length);});
 await check('Follow-up classification and dashboard count using explicit synthetic prior check-in',async()=>{const p2=(await api('/patients?search=Demo%20Patient%20002&limit=5'))[0];const oid=x=>new mongoose.Types.ObjectId(x);const actor=await db.collection('users').findOne({email:'admin@clinic.local'});const priorDay='2026-11-22';const stamp=new Date(priorDay+'T10:00:00+05:30');const scope={clinicId:oid(String(actor.clinicId)),branchId:oid(String(actor.branchId)),patientId:oid(p2._id),day:priorDay};const old=await db.collection('patientvisits').findOne(scope);if(!old){await db.collection('patientvisits').insertOne({...scope,kind:'new',checkedInAt:stamp,checkedInBy:actor._id,createdAt:stamp,updatedAt:stamp});await db.collection('patients').updateOne({_id:oid(p2._id)},{$inc:{totalVisits:1},$max:{lastVisitAt:stamp}});}
 const v=await api('/patients/'+p2._id+'/check-in','POST',{});assert.equal(v.kind,'follow_up');assert.ok((await api('/dashboard?date='+today)).repeatVisitsToday>=1);assert.ok((await api('/patients/stats')).repeatToday>=1);});
 await check('Medicine stock received through browser',async()=>{await go('pharmacy/medicines');await p.getByLabel('Stock medicine').selectOption(medicine._id);await p.getByLabel('Batch number').fill('FIX-AUDIT-'+Date.now());await p.getByLabel('Expiry date').fill('2027-12-31');await p.getByLabel('Received units').fill('20');await p.getByLabel('Purchase cost per unit (₹)').fill('40');await p.getByRole('button',{name:'Receive stock',exact:true}).click();await p.getByRole('status').filter({hasText:'Stock received.'}).waitFor();const rows=await api('/pharmacy/stock');assert.ok(rows.some(x=>x.medicineId===medicine._id&&x.availableBaseQuantity===20));});
 const item={medicineId:medicine._id,itemType:'medicine',description:medicine.name,quantity:3,unitPricePaise:medicine.defaultSellingPricePaise,isTaxInclusive:true};
 let bill;
 const sum=async()=> (await api('/pharmacy/stock')).filter(x=>x.medicineId===medicine._id).reduce((n,x)=>n+x.availableBaseQuantity,0);
 await check('Finalization deducts stock atomically and duplicate finalize rejected',async()=>{const before=await sum();const d=await api('/billing/draft','POST',{patientId:patient._id,items:[item],notes:'FIX-AUDIT'});bill=await api('/billing/'+d._id+'/finalize','POST',{});assert.equal(await sum(),before-3);await api('/billing/'+d._id+'/finalize','POST',{},409);assert.equal(await sum(),before-3);});
 await check('Overstock blocked and transaction rolled back',async()=>{const before=await sum();const draft=await api('/billing/draft','POST',{patientId:patient._id,items:[{...item,quantity:before+1}],notes:'FIX-AUDIT overstock'});await api('/billing/'+draft._id+'/finalize','POST',{},409);assert.equal(await sum(),before);assert.equal((await api('/billing/'+draft._id)).status,'draft');});
 await check('Save & print opens A5 PDF after one finalized bill',async()=>{await go('billing/invoice/new?patientId='+patient._id);await p.getByText(patient.name,{exact:true}).waitFor();await p.getByRole('button',{name:'Services',exact:true}).click();await p.getByRole('button',{name:new RegExp(service.name)}).click();await p.getByRole('button',{name:'Pay later',exact:true}).click();const pdf=ctx.waitForEvent('page');await p.getByRole('button',{name:'Save & print A5',exact:true}).click();const tab=await pdf;await p.getByRole('link',{name:'View all bills',exact:true}).waitFor();await tab.waitForURL(u=>u.protocol==='blob:',{timeout:20000});assert.ok(tab.url().startsWith('blob:'));await tab.close();});
 for(const width of [390,768,960,1440])await check('Responsive layouts '+width+'px',async()=>{await p.setViewportSize({width,height:900});for(const route of ['dashboard','patients','billing/invoice/new','pharmacy/medicines','reports','settings']){await go(route);await p.waitForTimeout(200);const metrics=await p.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(metrics.scroll<=metrics.client+2,route+' page overflow '+JSON.stringify(metrics));}});
 await check('Frontend no-cache index and missing JS returns 404',async()=>{const r=await fetch(base+'/login');assert.match(r.headers.get('cache-control')??'',/no-store/);assert.equal((await fetch(base+'/assets/does-not-exist.js')).status,404);});
 await check('No Chromium runtime exceptions',async()=>assert.deepEqual(errors,[]));
}finally{await b.close();await mongoose.disconnect();}
console.log('RESULT',results.filter(r=>r.status==='PASS').length+'/'+results.length);
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
