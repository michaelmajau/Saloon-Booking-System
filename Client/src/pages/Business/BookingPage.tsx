import { useEffect, useRef, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { api } from "../../lib/api";
import { Skeleton, RequestError } from "../../components/Loading";
import { StudioHero } from "./StudioHero";
import { Appointment } from "./Appointment";

import { action, price, type Professional, type Service } from "./booking";
type Business = {business_name:string;logo_url?:string;business_type:string;address?:string;county?:string};
type Details = {site:Record<string,string>;opening_time?:string;closing_time?:string;phone?:string;email?:string;location?:string};
type Data = {business:Business;services:Service[];staff:Professional[]} & Details;
const section = "mx-auto max-w-6xl border-t border-[#D9D5CE] py-20 md:py-28";
const title = "mb-12 font-serif text-4xl font-light md:text-6xl";

export default function BookingPage(){
  const {slug=""} = useParams();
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
  const [brokenLogo,hideLogo]=useState(false);
  const [panel,open]=useState<"menu"|{service?:string;staff?:string}|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    const signal=controller.signal;
    Promise.all([
      api<{business:Business}>(base,{signal}),
      api<{services:Service[]}>(base+"/services",{signal}),
      api<{staff:Professional[]}>(base+"/staff",{signal}),
      api<Details>(base+"/website",{signal}).catch(()=>({site:{}})),
    ]).then(([info,menu,team,details])=>{
      if(!signal.aborted)setData({...info,...menu,...team,...details});
    }).catch(()=>{if(!signal.aborted)fail(true)});
    return ()=>controller.abort();
  },[base]);
  if(!data)return <main className="min-h-screen bg-[#F2EFE9] p-10">{failed?<RequestError message="This booking link is unavailable."/>:<Skeleton label="Loading studio…" />}</main>;
  const {business:b,services,staff,site}=data;
  const address=[data.location || b.address,b.county].filter(Boolean).join(", ");
  const links=[["Home","#home"],["Our Services","#services"],["Our Team","#team"],["About Us","#about"],["Contact","#contact"],["My Bookings","/dashboard"],["Sign In","/sign-in"]];
  return <MotionConfig reducedMotion="user"><main id="home" className="min-h-screen bg-[#F2EFE9] font-sans text-[#303030] [&_button]:cursor-pointer">
    <header className="grid h-20 grid-cols-[1fr_1.5fr_1fr] items-center gap-2 px-[3.5%] md:h-28 md:grid-cols-3">
      <button className="flex items-center gap-3 justify-self-start text-sm tracking-wider" aria-label="Menu" onClick={()=>open("menu")}>
        <Menu strokeWidth={1.25} size={26}/><span className="hidden sm:inline">Menu</span>
      </button>
      <a href="#home" className="line-clamp-2 text-center font-serif text-lg leading-tight tracking-[.13em] uppercase [overflow-wrap:anywhere] md:text-3xl md:tracking-[.2em]">
        {b.logo_url && !brokenLogo?<img src={b.logo_url} alt={b.business_name} onError={()=>hideLogo(true)} className="mx-auto h-14 max-w-full object-contain"/>:b.business_name}
      </a>
      <button onClick={()=>open({})} aria-label="Book an Appointment" className={action+" justify-self-end max-md:px-4 max-md:py-3"}>
        Book<span className="hidden md:inline">&nbsp;an Appointment</span>
      </button>
    </header>
    <StudioHero site={site} category={b.business_type || ""} name={b.business_name}/>
    {panel && <Panel label={panel==="menu"?"Menu":"Book an Appointment"} close={()=>open(null)}>
      {panel==="menu"?<nav className="grid gap-6 font-serif text-3xl md:text-5xl">
        {links.map(([label,url])=><a key={url} href={url} onClick={()=>{if(url.startsWith("/"))sessionStorage.setItem("bookingSlug",slug);open(null)}} className="transition-colors hover:text-[#807467]">{label}</a>)}
      </nav>:<Appointment {...panel} services={services} team={staff} slug={slug} base={base} name={b.business_name}/>}
    </Panel>}
    <div className="px-[7%]">
      <section id="about" className="mx-auto max-w-3xl py-28 text-center md:py-40">
        <h1 className="break-words font-serif text-5xl md:text-7xl">{b.business_name}</h1>
        {site.description && <p className="mt-9 whitespace-pre-line text-lg leading-9">{site.description}</p>}
      </section>
      <section id="services" className={section}>
        <h2 className={title}>Our Services</h2>
        {services.map(s=><article key={s.service_id} className="grid items-center gap-5 border-t border-[#D9D5CE] py-8 md:grid-cols-[1fr_auto_auto] md:gap-14">
          <div><h3 className="font-serif text-3xl">{s.service_name}</h3>
          {site["service-"+s.service_id] && <p className="mt-3 max-w-xl leading-7">{site["service-"+s.service_id]}</p>}</div>
          <p className="text-sm tracking-wide">{price(s)}</p>
          <button className="w-fit border-b pb-1 text-sm" onClick={()=>open({service:s.service_id})}>Book Service</button>
        </article>)}
        {!services.length && <p>Online services are currently unavailable.</p>}
      </section>
      <section id="team" className={section}>
        <h2 className={title}>Our Team</h2>
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-3">{staff.map(p=><article key={p.staff_id}>
          {site["staff-"+p.staff_id] && <img loading="lazy" className="mb-6 aspect-[4/5] w-full object-cover" alt={p.full_name} src={site["staff-"+p.staff_id]}/>}
          <h3 className="font-serif text-3xl">{p.full_name}</h3>
          <p className="mt-2">{p.specialty}</p>
          <button className="mt-5 border-b pb-1 text-sm" onClick={()=>open({staff:p.staff_id})}>Book with {p.full_name}</button>
        </article>)}</div>
      </section>
      <footer id="contact" className={section}>
        <div className="grid gap-10 md:grid-cols-3">
          <div><h2 className="mb-4 font-serif text-3xl">{b.business_name}</h2>{address}</div>
          <div className="grid content-start gap-3">
            {data.opening_time && data.closing_time && <p>Opening hours · {data.opening_time.slice(0,5)} – {data.closing_time.slice(0,5)}</p>}
            {data.phone && <a href={"tel:"+data.phone}>{data.phone}</a>}
            {data.email && <a href={"mailto:"+data.email}>{data.email}</a>}
          </div>
          <div className="grid content-start gap-3 md:text-right">
            {site.whatsapp && <a href={"https://wa.me/"+site.whatsapp.replace(/\D/g,"")}>WhatsApp</a>}
            {["Instagram","Facebook","TikTok"].map(label=>{
              const url=site[label.toLowerCase()];
              return url?.startsWith("https://") && <a href={url} key={label}>{label}</a>
            })}
          </div>
        </div>
        <p className="mt-16 text-xs tracking-widest text-[#736a60]">Powered by BookifyKE</p>
      </footer>
    </div>
  </main></MotionConfig>
}
