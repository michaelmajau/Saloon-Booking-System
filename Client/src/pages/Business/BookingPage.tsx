import { useEffect, useRef, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { X } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { api } from "../../lib/api";
import { Skeleton, RequestError } from "../../components/Loading";
import {dial} from "./StudioContact";
import { StudioFront, type Photo } from "./StudioFront";
import { bookingSearch, validStudio } from "../../lib/customerBooking";

import { type Professional, type Service } from "./booking";
type Business = {business_name:string;logo_url?:string;business_type:string;address?:string;county?:string};
type Details = {gallery?:Photo[];weekly_hours?:Record<string,{open:boolean;start:string;end:string}>;site:Record<string,string>;opening_time?:string;closing_time?:string;phone?:string;email?:string;location?:string};
type Data = {business:Business;services:Service[];staff:Professional[]} & Details;

export default function BookingPage(){
  const {slug=""} = useParams();
  if(!validStudio(slug))return <RequestError message="This booking link is unavailable."/>;
  return <Studio slug={slug} key={slug}/>;
}

function Panel({label,close,children}:{label:string;close:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current!;
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    dialog.showModal();
    return ()=>{dialog.close();document.body.style.overflow=overflow};
  },[]);
  return <dialog ref={ref} aria-label={label} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}
    className="m-0 h-dvh max-h-none w-full max-w-xl bg-transparent text-[#303030] backdrop:bg-black/40">
    <motion.div initial={{x:"-100%"}} animate={{x:0}} transition={{duration:.32,ease:"easeOut"}}
      className="min-h-full bg-[#F2EFE9] p-7 md:p-14">
      <button onClick={close} className="mb-10 flex items-center gap-3 text-sm"><X size={21}/> Close</button>
      {children}
    </motion.div>
  </dialog>
}

function Studio({slug}:{slug:string}){
  const base="/public/businesses/"+encodeURIComponent(slug);
  const [data,setData]=useState<Data>();
  const [failed,fail]=useState(false);
  const [panel,open]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    const signal=controller.signal;
    let lastWebsite:Details={site:{}};
    let version=0;
    const website=async()=>{
      const request=++version;
      try{
        const details=await api<Details>(base+"/website",{signal});
        if(request===version)lastWebsite={gallery:[],...details};
      }catch{
        // Keep this studio's last successful response until the next refresh.
      }
      return lastWebsite;
    };
    const refresh=()=>Promise.all([
      api<{business:Business}>(base,{signal}),
      api<{services:Service[]}>(base+"/services",{signal}),
      api<{staff:Professional[]}>(base+"/staff",{signal}),
      website(),
    ]).then(([info,menu,team,details])=>{
      if(!signal.aborted)setData({...info,...menu,...team,...details});
    }).catch(()=>{if(!signal.aborted)fail(true)});
    void refresh();
    // Refresh the published menu and renew signed gallery URLs in long-lived tabs.
    const timer=window.setInterval(()=>{if(!document.hidden)void refresh()},50*60*1000);
    const galleryTimer=window.setInterval(async()=>{
      if(document.hidden)return;
      const details=await website();
      if(!signal.aborted)setData(current=>current && {...current,...details});
    },30000);
    window.addEventListener("focus",refresh);
    return ()=>{controller.abort();window.clearInterval(galleryTimer);window.clearInterval(timer);window.removeEventListener("focus",refresh)};
  },[base]);
  const ready=!!data;
  useEffect(()=>{
    if(ready && window.location.hash==="#services"){
      document.getElementById("services")?.scrollIntoView({block:"start"});
    }
  },[ready]);
  if(!data)return <main className="min-h-screen bg-[#F2EFE9] p-10">{failed?<RequestError message="This booking link is unavailable."/>:<Skeleton label="Loading studio…" />}</main>;
  const {business:b,services,staff,site}=data;
  const address=[b.address ?? data.location,site.town,b.county].filter(Boolean).join(", ");
  // ProtectedRoute sends signed-out customers to sign-in with the same selection.
  const book=(service?:string,staffId?:string)=>window.location.assign("/dashboard"+bookingSearch(slug,service,staffId));
  return <MotionConfig reducedMotion="user"><main id="home" className="min-h-screen bg-[#f8f3e9] text-[#261f19] [&_button]:cursor-pointer">
    <StudioFront business={b} hours={data} site={{...site,address:b.address ?? data.location ?? '',county:b.county ?? ''}} services={services} gallery={data.gallery ?? []}
      details={()=>open(true)} book={book}/>
    {panel && <Panel label="Studio information" close={()=>open(false)}>
      <div className="grid gap-6">
        <h2 className="font-serif text-4xl">{b.business_name}</h2>
        {site.description && <p>{site.description}</p>}
        <nav className="flex gap-6 underline"><a href={"/dashboard"+bookingSearch(slug)}>My Bookings</a><a href={"/sign-in"+bookingSearch(slug)}>Sign In</a></nav>
        <section id="team" className="grid gap-4">
          {staff.map(p=><article key={p.staff_id} className="flex items-center gap-4 border-t border-stone-300 pt-4">
            {site["staff-"+p.staff_id] && <img className="size-16 object-cover" src={site["staff-"+p.staff_id]} alt=""/>}
            <div><h3 className="font-serif text-xl">{p.full_name}</h3><p>{p.specialty}</p></div>
            <button className="ml-auto underline" onClick={()=>book(undefined,p.staff_id)}>Book</button>
          </article>)}
        </section>
        {services.map(s=>site["service-"+s.service_id] && <div key={s.service_id}>
          <b>{s.service_name}</b><p>{site["service-"+s.service_id]}</p>
        </div>)}
        <p>{address}</p>
          <div className="grid content-start gap-3">
            {data.weekly_hours ? ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map(day=>{
              const d=data.weekly_hours![day];return <p key={day}>{day} · {d?.open?d.start+" – "+d.end:"Closed"}</p>
            }) : data.opening_time && data.closing_time && <p>Opening hours · {data.opening_time.slice(0,5)} – {data.closing_time.slice(0,5)}</p>}
            {data.phone && <a href={"tel:"+data.phone}>{data.phone}</a>}
            {data.email && <a href={"mailto:"+data.email}>{data.email}</a>}
          </div>
          <div className="grid content-start gap-3 md:text-right">
            {site.whatsapp && <a href={"https://wa.me/"+dial(site.whatsapp)+"?text="+encodeURIComponent(site.greeting || "Hello, I would like to enquire about your services at "+b.business_name+".")}>WhatsApp</a>}
            {["Website","Instagram","Facebook","TikTok"].map(label=>{
              const url=site[label.toLowerCase()];
              return url?.startsWith("https://") && <a href={url} key={label}>{label}</a>
            })}
          </div>
        </div>
    </Panel>}
  </main></MotionConfig>;
}
