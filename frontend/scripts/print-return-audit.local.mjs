import {chromium} from 'playwright';
import mongoose from 'mongoose';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base='http://127.0.0.1:4001';
await mongoose.connect('mongodb://127.0.0.1:27017/clinic_os_e2e_test?replicaSet=rs0&directConnection=true');
const db=mongoose.connection.db;
assert.equal(db.databaseName,'clinic_os_e2e_test');
assert.equal((await db.collection('clinics').findOne({slug:'northstar-family-clinic'})).name,'E2E Clinic Updated');
const b=await chromium.launch();const ctx=await b.newContext({acceptDownloads:true,viewport:{width:1440,height:900}});const page=await ctx.newPage();
let failed=0;
async function check(name,fn){try{await fn();console.log('PASS',name)}catch(e){failed++;console.log('FAIL',name,e.message)}}
try{
 await page.goto(base+'/login');
 await page.locator('input[type=email]').fill('admin@clinic.local');
 await page.locator('input[type=password]').fill(process.env.CLINIC_TEST_PASSWORD);
 await page.locator('button[type=submit]').click();await page.waitForURL('**/clinic/**');
 const token=await page.evaluate(()=>JSON.parse(localStorage.getItem('clinic-os-auth')).state.accessToken);
 async function api(path,method='GET',body,status){const r=await fetch(base+'/api/v1'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});const j=await r.json();if(status){assert.equal(r.status,status,JSON.stringify(j));return j;}assert.ok(r.ok,path+' '+r.status+' '+JSON.stringify(j).slice(0,300));return j.data;}
 const patient=(await api('/patients?search=Demo%20Patient%20002&limit=5'))[0];const svc=(await api('/services')).find(s=>s.name==='E2E Service');
 assert.ok(patient&&svc);
 await check('Save & Print: real A5 download and exactly one finalized invoice',async()=>{
  const filter={patientId:new mongoose.Types.ObjectId(patient._id),isLocked:true};const prior=await db.collection('invoices').countDocuments(filter);
  await page.goto(base+'/clinic/billing/invoice/new?patientId='+patient._id);await page.getByText(patient.name,{exact:true}).waitFor();
  await page.getByRole('button',{name:'Services',exact:true}).click();await page.getByRole('button',{name:new RegExp(svc.name)}).click();await page.getByRole('button',{name:'Pay later',exact:true}).click();await page.getByRole('button',{name:'Save & print A5',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'A5 print preview'});await dialog.waitFor();
  const promise=page.waitForEvent('download');await dialog.getByRole('link',{name:'Download PDF',exact:true}).click();const download=await promise;const file=await download.path();assert.equal((await readFile(file)).subarray(0,5).toString(),'%PDF-');
  assert.equal(await db.collection('invoices').countDocuments(filter),prior+1);
  await dialog.getByRole('button',{name:'Close preview'}).click();
  await page.getByRole('button',{name:'Print saved bill',exact:true}).click();await dialog.waitFor();assert.equal(await db.collection('invoices').countDocuments(filter),prior+1);await dialog.getByRole('button',{name:'Close preview'}).click();
 });
 const inv=await db.collection('invoices').findOne({notes:'FIX-AUDIT',isLocked:true});assert.ok(inv);
 const invoiceId=String(inv._id);
 await check('Physical medicine return through UI, no automatic refund or saleable stock increase',async()=>{
  const sales=await api('/pharmacy/stock/invoice/'+invoiceId);const sale=sales.find(s=>s.returnableQuantity>0);assert.ok(sale);
  const before=await db.collection('inventorybalances').findOne({medicineId:new mongoose.Types.ObjectId(sale.medicineId),clinicId:inv.clinicId,branchId:inv.branchId});
  const original=await api('/billing/'+invoiceId);
  await page.goto(base+'/clinic/billing/invoice/'+invoiceId);await page.getByRole('button',{name:'Record return',exact:true}).first().click();await page.getByLabel('Returned units').fill('1');await page.getByLabel('Return reason').fill('Synthetic test physical return');
  const response=page.waitForResponse(r=>r.url().includes('/return')&&r.request().method()==='POST');await page.getByRole('button',{name:'Confirm physical return'}).click();const res=await response;assert.equal(res.status(),201);const requestBody=res.request().postDataJSON();const returned=(await res.json()).data;
  await page.getByText('Physical return recorded in quarantine.',{exact:true}).waitFor();
  const after=await db.collection('inventorybalances').findOne({_id:before._id});assert.equal(after.onHandBaseQuantity,before.onHandBaseQuantity+1);assert.equal(after.availableBaseQuantity,before.availableBaseQuantity);assert.equal(after.valuationPaise,before.valuationPaise);
  const quarantine=await db.collection('medicinebatches').findOne({_id:new mongoose.Types.ObjectId(returned.batchId)});assert.equal(quarantine.status,'quarantined');
  const retry=await api('/pharmacy/stock/movements/'+sale._id+'/return','POST',requestBody);assert.equal(retry._id,returned._id);
  assert.equal((await db.collection('inventorybalances').findOne({_id:before._id})).onHandBaseQuantity,after.onHandBaseQuantity);
  await api('/pharmacy/stock/movements/'+sale._id+'/return','POST',{quantity:sale.returnableQuantity,reason:'Over-return test',requestId:crypto.randomUUID()},409);
  const latest=await api('/billing/'+invoiceId);assert.equal(latest.refundedAmountPaise,original.refundedAmountPaise);assert.equal(latest.outstandingAmountPaise,original.outstandingAmountPaise);
 });
}finally{await b.close();await mongoose.disconnect();}
console.log('FINAL FAILURES',failed);if(failed)process.exitCode=1;
