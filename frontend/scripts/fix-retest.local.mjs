import {chromium,webkit} from 'playwright';
import mongoose from 'mongoose';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:4001';
await mongoose.connect('mongodb://127.0.0.1:27017/clinic_os_e2e_test?replicaSet=rs0&directConnection=true');
const db=mongoose.connection.db;assert.equal(db.databaseName,'clinic_os_e2e_test');
assert.equal((await db.collection('clinics').findOne({slug:'northstar-family-clinic'})).name,'E2E Clinic Updated');
let failures=0;
async function check(name,fn){try{await fn();console.log('PASS',name)}catch(e){failures++;console.log('FAIL',name,e.message)}}
for(const engine of [chromium,webkit]){
 let browser;
 try{
 browser=await engine.launch(engine===webkit?{executablePath:process.env.HOME+'/Library/Caches/ms-playwright/webkit-2370/pw_run.sh'}:{});
 const ctx=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/login');await page.locator('input[type=email]').fill('admin@clinic.local');await page.locator('input[type=password]').fill(process.env.CLINIC_TEST_PASSWORD);await page.locator('button[type=submit]').click();await page.waitForURL('**/clinic/**');await page.getByText('Registered patients',{exact:true}).waitFor();console.log('PASS',engine.name(),'login and dashboard');
 const token=await page.evaluate(()=>JSON.parse(localStorage.getItem('clinic-os-auth')).state.accessToken);
 async function api(path,method='GET',body){const r=await fetch(base+'/api/v1'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});const j=await r.json();assert.ok(r.ok,path+' '+r.status+' '+JSON.stringify(j).slice(0,300));return j.data;}
 const p=(await api('/patients?search=Demo%20Patient%20002&limit=5'))[0];const svc=(await api('/services')).find(s=>s.name==='E2E Service');assert.ok(p&&svc);
 if(engine===chromium){
 await check('Explicit prior demo check-in followed by real follow-up and duplicate prevention',async()=>{const oid=x=>new mongoose.Types.ObjectId(x);const actor=await db.collection('users').findOne({email:'admin@clinic.local'});const day='2026-11-22',stamp=new Date(day+'T10:00:00+05:30');const scope={clinicId:oid(String(actor.tenantId)),branchId:oid(String(actor.branchId)),patientId:oid(p._id),day};const r=await db.collection('patientvisits').updateOne(scope,{$setOnInsert:{kind:'new',checkedInAt:stamp,checkedInBy:actor._id,createdAt:stamp,updatedAt:stamp}}, {upsert:true});if(r.upsertedCount)await db.collection('patients').updateOne({_id:oid(p._id)},{$inc:{totalVisits:1},$max:{lastVisitAt:stamp}});const v=await api('/patients/'+p._id+'/check-in','POST',{});assert.equal(v.kind,'follow_up');const again=await api('/patients/'+p._id+'/check-in','POST',{});assert.equal(again._id,v._id);assert.ok((await api('/dashboard')).repeatVisitsToday>=1);assert.ok((await api('/patients/stats')).repeatToday>=1);});
 await check('Save & print opens printable PDF with finalized invoice and no duplicate',async()=>{const prior=await db.collection('invoices').countDocuments({patientId:new mongoose.Types.ObjectId(p._id),isLocked:true});await page.goto(base+'/clinic/billing/invoice/new?patientId='+p._id);await page.getByText(p.name,{exact:true}).waitFor();await page.getByRole('button',{name:'Services',exact:true}).click();await page.getByRole('button',{name:new RegExp(svc.name)}).click();await page.getByRole('button',{name:'Pay later',exact:true}).click();const popup=ctx.waitForEvent('page');await page.getByRole('button',{name:'Save & print A5',exact:true}).click();const tab=await popup;await tab.getByText(/Saved bill .* A5 print preview/).waitFor({timeout:20000});const href=await tab.getByText('Download PDF',{exact:true}).getAttribute('href');assert.ok(href.startsWith('blob:'));const sig=await page.evaluate(async url=>new TextDecoder().decode((await (await fetch(url)).arrayBuffer()).slice(0,5)),href);assert.equal(sig,'%PDF-');assert.equal(await db.collection('invoices').countDocuments({patientId:new mongoose.Types.ObjectId(p._id),isLocked:true}),prior+1);await tab.close();});
 }
 await check(engine.name()+' responsive dashboard and billing at 390px',async()=>{await page.setViewportSize({width:390,height:844});for(const route of ['dashboard','billing/invoice/new']){await page.goto(base+'/clinic/'+route);await page.locator('main h1').first().waitFor();const m=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));assert.ok(m.s<=m.w+2,JSON.stringify(m));}});
 await check(engine.name()+' no runtime exceptions',async()=>assert.deepEqual(errors,[]));
 }catch(e){failures++;console.log('FAIL',engine.name(),e.message)}finally{await browser?.close();}
}
await mongoose.disconnect();
console.log('RETEST FAILURES',failures);if(failures)process.exitCode=1;
