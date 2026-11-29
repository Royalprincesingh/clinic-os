import {useEffect,useState} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {request} from '@/api';
const fields=[['name','Clinic name'],['primaryEmail','Email'],['primaryMobile','Mobile'],['address','Address'],['city','City'],['state','State'],['postalCode','PIN code'],['registrationNumber','Registration number'],['gstin','GSTIN (if registered)']] as const;
type Profile=Record<(typeof fields)[number][0],string>;
const initial=Object.fromEntries(fields.map(([key])=>[key,''])) as Profile;
export default function SettingsPage(){
 const qc=useQueryClient();
 const [form,setForm]=useState<Profile>(initial);
 const [notice,setNotice]=useState('');
 const q=useQuery({queryKey:['clinic-profile'],queryFn:()=>request<Profile>('/settings/profile')});
 useEffect(()=>{const data=q.data;if(data)setForm(Object.fromEntries(fields.map(([key])=>[key,data[key]??''])) as Profile);},[q.data]);
 const save=useMutation({mutationFn:()=>request<Profile>('/settings/profile',{method:'PATCH',body:JSON.stringify(form)}),onSuccess:()=>{setNotice('Clinic profile saved.');void qc.invalidateQueries({queryKey:['clinic-profile']});},onError:(e)=>setNotice(e.message)});
 return <section className="space-y-4"><h1 className="text-2xl font-bold text-[#233876]">Settings</h1><div className="rounded-xl border bg-white p-5"><h2 className="mb-4 text-lg font-semibold">Clinic profile</h2>{q.isPending?<p>Loading settings…</p>:q.isError?<p role="alert" className="text-red-700">{q.error.message}</p>:<form onSubmit={e=>{e.preventDefault();setNotice('');save.mutate();}} className="space-y-4"><div className="grid gap-4 md:grid-cols-2">{fields.map(([key,label])=><label className="space-y-1 text-sm" key={key}><span>{label}</span><input required={['name','primaryEmail','primaryMobile'].includes(key)} type={key==='primaryEmail'?'email':'text'} className="block w-full rounded-lg border p-2.5" value={form[key]} onChange={e=>setForm(s=>({...s,[key]:e.target.value}))}/></label>)}</div><button disabled={save.isPending} className="rounded-lg bg-[#233876] px-5 py-2.5 text-white">{save.isPending?'Saving…':'Save profile'}</button>{notice&&<p role="status">{notice}</p>}</form>}</div><p className="text-sm text-slate-500">Additional print, payment and WhatsApp configuration requires further implementation.</p></section>;
}
