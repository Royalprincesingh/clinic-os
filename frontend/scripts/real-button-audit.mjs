import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
if(process.env.CLINIC_ISOLATED_E2E!=='1')throw Error('Use only an isolated test deployment');
const base='http://127.0.0.1:4000';
const browser=await chromium.launch();
const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
const page=await context.newPage();
page.setDefaultTimeout(12000);
const results=[];
let token='',patientId='',invoiceId='';
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('dialog',d=>d.accept());
const btn=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
const text=(name,scope=page)=>scope.getByText(name,{exact:true});
const go=async path=>{await page.goto(base+'/clinic/'+path);await page.locator('main h1').first().waitFor();};
const row=(name)=>page.locator('main tr').filter({hasText:name}).first();
const check=async(name,fn)=>{
 try{await fn();results.push({name,status:'PASS'});console.log('PASS',name);}
 catch(e){const message=String(e.message??e).slice(0,1400);results.push({name,status:'FAIL',message});console.error('FAIL',name,message);await page.screenshot({path:'e2e-'+results.length+'.png',fullPage:true}).catch(()=>{});}
};
const requireValue=(value,name)=>{if(!value)throw Error('Prerequisite not completed: '+name);return value};
const api=async(path)=>{const res=await context.request.get(base+'/api/v1'+path,{headers:{Authorization:'Bearer '+requireValue(token,'login')}});assert.ok(res.ok(),path+': '+await res.text());return (await res.json()).data;};
const changed=async(path,name,predicate)=>{for(let j=0;j<8;j++){const data=await api(path);if(Array.isArray(data)&&data.some(x=>x.name===name&&predicate(x)))return;await page.waitForTimeout(500);}throw Error('Persisted record not found: '+name)};
const download=async name=>{const pending=page.waitForEvent('download');await btn(name).click();const d=await pending;assert.match(d.suggestedFilename(),/\.pdf$/i);assert.equal(await d.failure(),null);};
try{
 await check('Login / password visibility / submit',async()=>{
  await page.goto(base+'/login');await page.locator('input[type=email]').fill('admin@clinic.local');await page.locator('input[type=password]').fill(process.env.CLINIC_TEST_PASSWORD);
  await btn('Show password').click();assert.equal(await page.locator('input[autocomplete=current-password]').getAttribute('type'),'text');await btn('Hide password').click();
  await page.locator('button[type=submit]').click();await page.waitForURL('**/clinic/**');
  token=await page.evaluate(()=>JSON.parse(localStorage.getItem('clinic-os-auth')).state.accessToken);requireValue(token,'token');
 });
 for(const route of ['dashboard','patients','doctors','services','users','billing','billing/invoice/new','billing/payments','billing/pending-dues','billing/refunds','billing/advances','billing/credit-notes','billing/day-closing','pharmacy/medicines','expenses','reports','settings']){
  await check('Route '+route,async()=>{requireValue(token,'login');await go(route);assert.ok(!/Access Restricted|Permission Restricted|encountered an application error/i.test(await page.locator('main').innerText()));});
 }
 await check('Doctors / Add / Cancel',async()=>{await go('doctors');await btn('Add Doctor').click();await btn('Cancel').click();await btn('Save Doctor').waitFor({state:'hidden'});});
 await check('Doctors / Save',async()=>{
  await btn('Add Doctor').click();await page.getByPlaceholder('e.g. Dr. Rajesh Sharma').fill('E2E Doctor');await page.getByPlaceholder('e.g. Cardiologist, General Physician').fill('General Medicine');await page.getByPlaceholder('e.g. MCI-2015-8849').fill('E2E-REG-01');await page.getByPlaceholder('e.g. MBBS, MD (Medicine)').fill('MBBS');await page.getByPlaceholder('500',{exact:true}).fill('500');await page.getByPlaceholder('e.g. 9876543210').fill('9000000001');await btn('Save Doctor').click();await changed('/doctors','E2E Doctor',x=>x.consultationFeePaise===50000);await row('E2E Doctor').waitFor();
 });
 await check('Doctors / Edit / Update / persisted fee',async()=>{await go('doctors');await row('E2E Doctor').getByRole('button',{name:'Edit',exact:true}).click();await page.getByPlaceholder('500',{exact:true}).fill('650');await btn('Update Doctor').click();await changed('/doctors','E2E Doctor',x=>x.consultationFeePaise===65000);});
 await check('Doctors / deactivate',async()=>{await go('doctors');await row('E2E Doctor').getByRole('button',{name:'Active',exact:true}).click();await changed('/doctors','E2E Doctor',x=>x.status==='inactive');});
 await check('Doctors / reactivate',async()=>{await go('doctors');await row('E2E Doctor').getByRole('button',{name:'Inactive',exact:true}).click();await changed('/doctors','E2E Doctor',x=>x.status==='active');});
 await check('Services / Add / Cancel',async()=>{await go('services');await btn('Add Service').click();await btn('Cancel').click();await btn('Save Service').waitFor({state:'hidden'});});
 await check('Services / Save',async()=>{await btn('Add Service').click();await page.getByPlaceholder('e.g. OPD-GEN').fill('E2E-SVC');await page.getByPlaceholder('e.g. General Physician Consultation').fill('E2E Service');await page.getByPlaceholder('500',{exact:true}).fill('500');await btn('Save Service').click();await changed('/services','E2E Service',x=>x.basePricePaise===50000);});
 await check('Services / Edit / Update',async()=>{await go('services');await row('E2E Service').getByRole('button',{name:'Edit',exact:true}).click();await page.getByPlaceholder('500',{exact:true}).fill('600');await btn('Update Service').click();await changed('/services','E2E Service',x=>x.basePricePaise===60000);});
 await check('Services / deactivate',async()=>{await go('services');await row('E2E Service').getByRole('button',{name:'Active',exact:true}).click();await changed('/services','E2E Service',x=>x.isActive===false);});
 await check('Services / activate',async()=>{await go('services');await row('E2E Service').getByRole('button',{name:'Inactive',exact:true}).click();await changed('/services','E2E Service',x=>x.isActive===true);});
 await check('Medicines / Add / Cancel',async()=>{await go('pharmacy/medicines');await btn('Add medicine').click();await btn('Cancel').click();await btn('Save medicine').waitFor({state:'hidden'});});
 await check('Medicines / Save',async()=>{
  await btn('Add medicine').click();const dialog=page.getByRole('dialog');
  for(const [label,val] of [['Medicine code','E2E-MED'],['Medicine name','E2E Medicine'],['Generic name','Test consumable'],['HSN code','3004'],['MRP (₹)','120'],['Selling price including tax (₹)','100'],['GST rate (%)','18']])await dialog.getByLabel(label,{exact:true}).fill(val);
  await btn('Save medicine',dialog).click();await changed('/pharmacy/catalogue','E2E Medicine',x=>x.defaultSellingPricePaise===10000);
 });
 await check('Medicines / Edit / Update',async()=>{await go('pharmacy/medicines');await row('E2E Medicine').getByRole('button',{name:'Edit',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByLabel('Selling price including tax (₹)',{exact:true}).fill('110');await btn('Update medicine',dialog).click();await changed('/pharmacy/catalogue','E2E Medicine',x=>x.defaultSellingPricePaise===11000);});
 await check('Patients / Register and persisted UHID',async()=>{await go('patients/form');await page.getByPlaceholder('e.g., Aarav Sharma').fill('E2E Patient');await page.getByPlaceholder('10-15 digit mobile (e.g., 9876543210)').fill('9000000002');await btn('Register Patient & Generate UHID').click();await page.waitForURL('**/clinic/patients/*');patientId=page.url().split('/').at(-1);const p=await api('/patients/'+patientId);assert.equal(p.name,'E2E Patient');assert.ok(p.uhid);});
 await check('Patients / Edit / Save',async()=>{await go('patients/'+requireValue(patientId,'patient'));await page.getByRole('link',{name:'Edit patient',exact:true}).click();await page.getByPlaceholder('e.g., Aarav Sharma').fill('E2E Patient Updated');await btn('Save Patient Changes').click();await page.waitForURL('**/clinic/patients/'+patientId);assert.equal((await api('/patients/'+patientId)).name,'E2E Patient Updated');});
 await check('Create Bill / services + medicines / plus minus remove / pay later / save',async()=>{
  await go('billing/invoice/new?patientId='+requireValue(patientId,'patient'));
  await text('E2E Patient Updated').waitFor();await btn('Services').click();await page.getByRole('button',{name:/E2E Service/}).click();await btn('Medicines').click();await page.getByRole('button',{name:/E2E Medicine/}).click();
  const med=row('E2E Medicine');await btn('Increase quantity',med).click();assert.equal(await med.getByLabel('Quantity E2E Medicine').inputValue(),'2');await btn('Decrease quantity',med).click();await btn('Remove E2E Medicine',med).click();await btn('Medicines').click();await page.getByRole('button',{name:/E2E Medicine/}).click();
  await btn('Pay later').click();await btn('Save bill').click();await page.getByRole('link',{name:'View all bills'}).waitFor();await page.getByRole('link',{name:'View all bills'}).click();await row('E2E Patient Updated').waitFor();const href=await row('E2E Patient Updated').locator('a').first().getAttribute('href');invoiceId=href.split('/').at(-1);const bill=await api('/billing/'+invoiceId);assert.equal(bill.invoiceType,'mixed');assert.equal(bill.taxTotalPaise,0);assert.equal(bill.grandTotalPaise,71000);assert.equal(bill.isLocked,true);
 });
 await check('All Bills / download A5 PDF',async()=>{await go('billing');const target=row('E2E Patient Updated');await target.waitFor();const pending=page.waitForEvent('download');await btn('PDF',target).click();const d=await pending;assert.match(d.suggestedFilename(),/\.pdf$/i);assert.equal(await d.failure(),null);});
 await check('Invoice / Collect payment / confirmed cash',async()=>{await go('billing/invoice/'+requireValue(invoiceId,'invoice'));await btn('Collect payment').click();await btn('Confirm').click();for(let i=0;i<8;i++){if((await api('/billing/'+invoiceId)).status==='paid')return;await page.waitForTimeout(500);}throw Error('Invoice did not become paid');});
 await check('Payments / receipt download',async()=>{await go('billing/payments');await row('E2E Patient Updated').waitFor();const pending=page.waitForEvent('download');await btn('Print (A5)',row('E2E Patient Updated')).click();const d=await pending;assert.match(d.suggestedFilename(),/\.pdf$/i);assert.equal(await d.failure(),null);});
 await check('Reports / Apply / CSV',async()=>{await go('reports');await btn('Apply').click();const pending=page.waitForEvent('download');await btn('Export CSV').click();assert.match((await pending).suggestedFilename(),/\.csv$/i);});
 await check('Reports / Excel export',async()=>{const pending=page.waitForEvent('download');await btn('Excel').click();assert.match((await pending).suggestedFilename(),/\.xlsx$/i);});
 await check('Reports / PDF export',async()=>{await download('Download PDF');});
 await check('Browser runtime errors',async()=>assert.deepEqual(errors,[]));
}finally{
 writeFileSync('e2e-results.json',JSON.stringify(results,null,2));await browser.close();
 const failed=results.filter(r=>r.status==='FAIL');console.log('RESULT',results.length-failed.length+'/'+results.length,'passed');if(failed.length)process.exitCode=1;
}
