import assert from 'node:assert/strict';
import {chromium} from 'playwright';
if(process.env.CLINIC_ISOLATED_E2E!=='1')throw Error('Only run against isolated seeded test database');
const ui='http://localhost:5173',direct='http://127.0.0.1:4000';
const browser=await chromium.launch();
const page=await browser.newPage();
const failures=[];
page.on('requestfailed',r=>{if(r.url().includes('/api/v1/')&&r.failure()?.errorText!=='net::ERR_ABORTED')failures.push(r.url()+': '+r.failure()?.errorText);});
try{
 await page.goto(ui+'/login');
 await page.locator('input[type=email]').fill('admin@clinic.local');
 await page.locator('input[type=password]').fill(process.env.CLINIC_TEST_PASSWORD);
 await page.locator('button[type=submit]').click();
 await page.waitForURL('**/clinic/**');
 const auth=await page.evaluate(()=>JSON.parse(localStorage.getItem('clinic-os-auth')).state);
 const user=auth.user,tenant=user.clinicId??user.tenantId;
 const headers={Authorization:'Bearer '+auth.accessToken,'X-Clinic-Id':tenant,'X-Tenant-Id':tenant,'X-Branch-Id':user.branchId,'Content-Type':'application/json'};
 const range='from=2026-01-01&to=2026-12-31';
 const paths=['/auth/me','/auth/sessions','/dashboard','/patients','/doctors','/services','/users','/branches','/billing','/billing/tax-status','/billing/pending-dues','/payments','/payments/refunds','/payments/advances','/payments/credit-notes','/payments/cash-sessions','/payments/cash-closings','/pharmacy/catalogue','/expenses','/expenses/categories/all','/expenses/recurring','/settings','/settings/profile','/settings/billing-config','/settings/branding','/settings/numbering','/settings/print','/settings/documents','/settings/staff-permissions','/audit-logs','/whatsapp/status','/notifications','/workspace-support/support','/workspace-support/announcements','/workspace-support/subscription','/reports/register?kind=summary&'+range,'/accounts/operational-ledger?'+range];
 const results=await page.evaluate(async({paths,headers,direct})=>{
  const out=[];
  for(const path of paths){
   for(const base of ['',direct]){
    try{const res=await fetch(base+'/api/v1'+path,{headers,credentials:'omit'});const json=await res.json();out.push({path,mode:base?'cross-origin':'proxy',status:res.status,success:res.ok&&json.success===true,...(!res.ok?{message:json.message}:{})});}
    catch(e){out.push({path,mode:base?'cross-origin':'proxy',success:false,error:String(e)});}
   }
  }
  return out;
 },{paths,headers,direct});
 for(const result of results)console.log(result.success?'PASS':'FAIL',JSON.stringify(result));
 const bad=results.filter(x=>!x.success);assert.deepEqual(bad,[],'API read matrix failed');
 const settingsUpdate=await page.evaluate(async({headers})=>{const r=await fetch('/api/v1/settings',{method:'PATCH',headers,credentials:'omit',body:JSON.stringify({currency:'INR',timezone:'Asia/Kolkata',enableSmsReminders:false})});return {status:r.status,body:await r.json()};},{headers});assert.equal(settingsUpdate.status,200,JSON.stringify(settingsUpdate.body));assert.equal(settingsUpdate.body.data.notifications.enableSms,false);
 // This is a real browser on Vite, not the backend's built SPA.
 await page.goto(ui+'/clinic/settings');await page.getByRole('button',{name:'Invoice footer',exact:true}).click();
 await page.getByLabel('Footer note',{exact:true}).fill('Isolated footer test');
 await page.getByLabel('Terms and conditions',{exact:true}).fill('Isolated terms test');
 const saved=page.waitForResponse(r=>r.url().includes('/settings/documents')&&r.request().method()==='PATCH');
 await page.getByRole('button',{name:'Save document text'}).click();assert.ok((await saved).ok());
 await page.reload();await page.getByRole('button',{name:'Invoice footer',exact:true}).click();
 await page.getByLabel('Footer note',{exact:true}).waitFor();assert.equal(await page.getByLabel('Footer note',{exact:true}).inputValue(),'Isolated footer test');
 const unknown=await fetch(direct+'/api/v1/settings/documents',{method:'OPTIONS',headers:{Origin:'https://untrusted.invalid','Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization,x-tenant-id'}});
 assert.notEqual(unknown.headers.get('access-control-allow-origin'),'https://untrusted.invalid');
 assert.deepEqual(failures,[]);
 console.log('PASS: '+results.length+' API reads through dev proxy and browser CORS; footer save/reload; unknown origin rejected');
}finally{await browser.close();}
