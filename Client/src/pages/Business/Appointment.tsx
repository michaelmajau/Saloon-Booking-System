import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { api } from "../../lib/api";
import { supabase } from "../../lib/supabase";
import { action, price, type Professional, type Service } from "./booking";

type Props={service?:string;staff?:string;team:Professional[];services:Service[];base:string;slug:string;name:string};
const headings=["Choose a service","Choose a professional","Date and time","Sign in","Review appointment","Appointment confirmed"];
const row="block w-full border-t border-[#D9D5CE] py-5 text-left hover:bg-white/50";
const field="w-full border border-[#A49B8F] p-4";
const today=()=>new Date(Date.now()+10800000).toISOString().slice(0,10);

export function Appointment({service,staff,team,services,base,slug,name}:Props){
  const [step,go]=useState(service?1:0);
  const [serviceId,pick]=useState(service || "");
  const [staffId,choose]=useState(staff || "");
  const [date,setDate]=useState(today);
  const [time,setTime]=useState("");
  const [result,setResult]=useState<{query:string;slots:string[]|null}>();
  const [error,warn]=useState("");
  const [busy,wait]=useState(false);
  const selected=services.find(s=>s.service_id===serviceId);
  const person=team.find(p=>p.staff_id===staffId);
  const matches=(p:Professional,id:string)=>!p.services?.length || p.services.includes(id);
  const offerings=services.filter(s=>!staff || !person || matches(person,s.service_id));
  const people=team.filter(p=>matches(p,serviceId));
  const query=new URLSearchParams({date,serviceId,staffId}).toString();
  useEffect(()=>{
    if(step!==2 || !date)return;
    const controller=new AbortController();
    const signal=controller.signal;
    api<{slots:string[]}>(base+"/availability?"+query,{signal})
      .then(({slots})=>setResult({query,slots}))
      .catch(()=>{if(!signal.aborted)setResult({query,slots:null})});
    return ()=>controller.abort();
  },[step,date,base,query]);
  async function run(task:()=>Promise<void>){
    wait(true);warn("");
    try{await task()}catch(e){warn(e instanceof Error?e.message:"Please try again.")}
    finally{wait(false)}
  }
  return <fieldset disabled={busy} className="min-w-0">
    <p className="mb-4 text-xs tracking-widest uppercase">{name}</p>
    <motion.div key={step} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} aria-live="polite">
      <h2 className="mb-8 font-serif text-4xl">{headings[step]}</h2>
      {step===0 && (offerings.length?offerings.map(s=><button className={row} key={s.service_id} onClick={()=>{
        pick(s.service_id);go(staff?2:1);
      }}>{s.service_name}<small className="mt-1 block">{price(s)}</small></button>):"No services available.")}
      {step===1 && (people.length?people.map(p=><button className={row} key={p.staff_id} onClick={()=>{
        choose(p.staff_id);go(2);
      }}>{p.full_name}<small className="block">{p.specialty}</small></button>):"No professionals available.")}
      {step===2 && <>
        <label>Appointment date<input type="date" className={field+" my-5"} value={date} min={today()} onChange={e=>setDate(e.target.value)}/></label>
        <p>Available times in Nairobi</p>
        {date && (result?.query!==query?"Checking availability…":!result.slots?"Unable to load times.":!result.slots.length?"No times available. Try another date.":
          <div className="mt-4 grid grid-cols-3 gap-2">{result.slots.map(t=><button key={t} className="border border-[#A49B8F] py-3 hover:bg-white" onClick={()=>run(async()=>{
            sessionStorage.setItem("bookingSlug",slug);
            setTime(t);go((await supabase.auth.getSession()).data.session?4:3);
          })}>{t}</button>)}</div>)}
      </>}
      {step===3 && <form className="grid gap-4" onSubmit={e=>{
        e.preventDefault();
        const form=new FormData(e.currentTarget);
        void run(async()=>{
          const {error}=await supabase.auth.signInWithPassword({email:String(form.get("email")).trim(),password:String(form.get("password"))});
          if(error)throw error;
          go(4);
        });
      }}>
        <label>Email<input name="email" className={field} type="email" autoComplete="email" required/></label>
        <label>Password<input name="password" className={field} type="password" autoComplete="current-password" required/></label>
        <button className={action}>Sign In</button>
        <a className="underline" target="_blank" rel="noopener" href="/signup">Create an account in a new tab</a>
      </form>}
      {step>=4 && selected && <div className="grid gap-4">
        <p className="font-serif text-2xl">{selected.service_name}</p>
        <p>{price(selected)}</p><p>{person?.full_name}</p><p>{date} · {time} Nairobi</p>
        {step===4?<button className={action} onClick={()=>run(async()=>{
          sessionStorage.setItem("bookingSlug",slug);
          await api("/customer/appointments",{method:"POST",body:JSON.stringify({serviceId,staffId,appointmentDate:date,startTime:time})});
          go(5);
        })}>{busy?"Confirming…":"Confirm appointment"}</button>:<a className={action} href="/dashboard">My Bookings</a>}
      </div>}
    </motion.div>
    {error && <p className="my-4" role="alert">{error}</p>}
    {step>0 && step<5 && <button className="mt-8 underline" onClick={()=>{
      warn("");setResult(undefined);go(step>=3?2:step===2 && staff?0:step-1);
    }}>Back</button>}
  </fieldset>
}
