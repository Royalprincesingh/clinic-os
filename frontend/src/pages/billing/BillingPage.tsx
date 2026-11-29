import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {useAuth} from '@/hooks/useAuth';
import {PERMISSIONS} from '@clinic-os/permissions';
import { billingApi, type InvoiceRecord } from '@/api';
const money = (n:number) => (n/100).toLocaleString('en-IN',{style:'currency',currency:'INR'});
export default function BillingPage(){
 const {can}=useAuth();
 const [search,setSearch]=useState(''),[page,setPage]=useState(1),[error,setError]=useState('');
 const q=useQuery({queryKey:['invoices',search,page],queryFn:()=>billingApi.listInvoices({search,page,limit:20})});
 async function pdf(id:string){try{setError('');const blob=await billingApi.downloadInvoicePdf(id);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='invoice-'+id+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){setError(e instanceof Error?e.message:String(e));}}
 function share(i:InvoiceRecord){
  let mobile=(i.patientMobileSnapshot??'').replace(/\D/g,'');
  if(mobile.length===10)mobile='91'+mobile;
  if(!/^\d{11,15}$/.test(mobile)){setError('Patient mobile number is invalid');return;}
  if(!window.confirm('Confirm patient permission and verify WhatsApp recipient +'+mobile+'. Download the PDF and attach it manually.'))return;
  const msg='Your clinic bill is ready. Please find the PDF after it is attached by our staff.';
  window.open('https://wa.me/'+mobile+'?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer');
  void pdf(i._id);
 }
 return <section className="space-y-4"><div className="flex items-center justify-between"><div><h1 className="text-2xl font-bold text-[#233876]">All Bills</h1><p className="text-sm text-slate-500">Search invoices, download A5 bills and share with patients.</p></div>{can(PERMISSIONS.BILLING_WRITE)&&<Link className="rounded-lg bg-[#233876] px-4 py-2 text-white" to="/clinic/billing/invoice/new">Create Bill</Link>}</div><input className="w-full rounded-lg border p-3" placeholder="Search invoice or patient" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/>{error&&<p role="alert" className="text-red-700">{error}</p>}{q.isLoading?<p>Loading bills...</p>:q.isError?<p role="alert">{String(q.error)}</p>:<div className="overflow-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr>{['Invoice','Patient','Type','Total','Paid','Due','Status','Action'].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{(q.data?.data??[]).map(i=><tr key={i._id} className="border-t hover:bg-slate-50"><td className="p-3"><Link className="font-semibold text-[#233876] underline" to={"/clinic/billing/invoice/"+i._id}>{i.invoiceNumber}</Link></td><td className="p-3">{i.patientNameSnapshot}</td><td className="p-3">{i.invoiceType}</td><td className="p-3">{money(i.grandTotalPaise)}</td><td className="p-3">{money(i.paidAmountPaise)}</td><td className="p-3">{money(i.outstandingAmountPaise)}</td><td className="p-3"><span className={"inline-flex rounded-full px-2 py-1 text-xs font-medium "+(i.status==="paid"?"bg-green-50 text-green-800":i.status==="cancelled"?"bg-red-50 text-red-700":i.status==="draft"?"bg-slate-100 text-slate-700":"bg-amber-50 text-amber-800")}>{i.status.replaceAll("_"," ")}</span></td><td className="p-3"><button type="button" className="text-[#233876] underline" disabled={!i.isLocked} onClick={()=>void pdf(i._id)}>A5 PDF</button>{i.isLocked&&<button type="button" className="ml-3 text-green-700 underline" onClick={()=>share(i)}>WhatsApp (manual)</button>}</td></tr>)}</tbody></table>{!q.data?.data?.length&&<p className="p-5 text-slate-500">No bills found.</p>}</div>}<div className="flex gap-3 items-center"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page}</span><button disabled={!q.data?.meta?.hasNextPage} onClick={()=>setPage(p=>p+1)}>Next</button></div></section>;
}
