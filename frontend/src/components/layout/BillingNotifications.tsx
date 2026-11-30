import {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {Bell,X} from 'lucide-react';
import {Link} from 'react-router-dom';
import {request} from '@/api';
import {useAuth} from '@/hooks/useAuth';
import {PERMISSIONS} from '@clinic-os/permissions';
type Notice={id:string;title:string;message:string;read:boolean};
export default function BillingNotifications(){
 const {can,user}=useAuth(),qc=useQueryClient(),[open,setOpen]=useState(false);
 const allowed=can(PERMISSIONS.EXPENSES_READ);
 const key=['billing-notifications',user?.id];
 const q=useQuery({queryKey:key,queryFn:()=>request<Notice[]>('/notifications'),enabled:allowed,refetchInterval:60000});
 const mark=useMutation({mutationFn:(id:string)=>request('/notifications/'+encodeURIComponent(id)+'/read',{method:'PATCH',body:'{}'}),onSuccess:()=>void qc.invalidateQueries({queryKey:key})});
 if(!allowed)return null;
 const unread=q.data?.filter(n=>!n.read).length??0;
 return <div className="relative"><button className="relative rounded-lg border p-2" aria-label="Expense reminders" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Bell size={18}/>{unread>0&&<span className="absolute -right-1 -top-1 rounded-full bg-[#233876] px-1.5 text-[10px] text-white">{unread}</span>}</button>{open&&<div className="fixed right-3 top-20 z-50 w-[min(340px,calc(100vw-1.5rem))] rounded-xl border bg-white shadow-lg"><div className="flex items-center justify-between border-b p-3"><h3 className="font-semibold">Expense reminders</h3><button aria-label="Close reminders" onClick={()=>setOpen(false)}><X size={18}/></button></div><div className="max-h-80 overflow-auto">{q.isPending?<p className="p-4 text-sm">Loading…</p>:q.isError?<p role="alert" className="p-4 text-sm text-red-700">{q.error.message}</p>:q.data?.length?q.data.map(n=><div className={'border-b p-3 '+(n.read?'':'bg-[#F5F7FC]')} key={n.id}><p className="text-sm font-semibold">{n.title}</p><p className="text-xs text-slate-500">{n.message}</p>{!n.read&&<button disabled={mark.isPending} className="mt-2 text-xs text-[#233876] underline" onClick={()=>mark.mutate(n.id)}>Mark as read</button>}</div>):<p className="p-4 text-sm text-slate-500">No due reminders.</p>}</div>{mark.isError&&<p role="alert" className="p-3 text-sm text-red-700">{mark.error.message}</p>}<Link className="block p-3 text-sm text-[#233876] underline" to="/clinic/expenses" onClick={()=>setOpen(false)}>Open expenses</Link></div>}</div>;
}
