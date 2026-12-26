import { ArrowDownRight, ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { useReducedMotion } from "motion/react";
import { StudioHero } from "./StudioHero";
import type { Service } from "./booking";
import "./studio.css";

export type Photo = {id:string;src:string;title:string;description:string;alt:string};
type Props={
  business:{business_name:string;business_type:string;logo_url?:string};
  site:Record<string,string>;
  services:Service[];
  gallery:Photo[];
  book:(service?:string)=>void;
  details:()=>void;
};

const number=(n:number)=>String(n).padStart(2,"0");

function useSlides(count:number){
  const reduced=useReducedMotion();
  const [override,setPaused]=useState<boolean>();
  const paused=override ?? !!reduced;
  const [hover,hold]=useState(false);
  const [focused,setFocused]=useState(false);
  const [position,setPosition]=useState(0);
  const touch=useRef<[number,number]|null>(null);
  const index=position%count;
  useEffect(()=>{
    if(count<2 || paused || hover || focused)return;
    const timer=setInterval(()=>{if(!document.hidden)setPosition(n=>(n+1)%count)},5000);
    return ()=>clearInterval(timer);
  },[count,paused,hover,position,focused]);
  function shift(delta:number){
    setPosition(n=>(n+count+delta)%count);
  }
  const events={
    onFocus:(e:React.FocusEvent)=>setFocused(e.target instanceof HTMLElement && e.target.matches(".st-card button")),
    onBlur:()=>setFocused(false),
    onMouseEnter:()=>hold(true),onMouseLeave:()=>hold(false),
    onKeyDown:(e:KeyboardEvent)=>{
      if(e.key==="ArrowRight" || e.key==="ArrowLeft"){
        e.preventDefault();shift(e.key==="ArrowRight"?1:-1);
      }
    },
    onTouchStart:(e:TouchEvent)=>{const t=e.touches[0];touch.current=[t.clientX,t.clientY]},
    onTouchEnd:(e:TouchEvent)=>{
      if(!touch.current)return;
      const t=e.changedTouches[0], dx=t.clientX-touch.current[0],dy=t.clientY-touch.current[1];
      if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy))shift(dx<0?1:-1);
      touch.current=null;
    }
  };
  const controls=count>1 && <div className="st-controls">
    <button aria-label="Previous slide" onClick={()=>shift(-1)}><ArrowLeft/></button>
    <button aria-label={paused?"Play slideshow":"Pause slideshow"} onClick={()=>setPaused(!paused)}>{paused?<Play/>:<Pause/>}</button>
    <button aria-label="Next slide" onClick={()=>shift(1)}><ArrowRight/></button>
  </div>;
  const progress=<div className="st-progress">
    <div aria-hidden="true">{Array.from({length:count},(_,i)=><i key={i} className={i===index?"current":""}/>)}</div>
    <span aria-live={paused?"polite":"off"}>{number(index+1)} / {number(count)}</span>
  </div>;
  return {index,events,controls,progress};
}

function Services({services,book}:{services:Service[];book:Props["book"]}){
  const {index,events,controls,progress}=useSlides(services.length);
  return <section id="services" className="st-services" aria-label="Services" aria-roledescription="carousel" {...events}>
    <div className="st-label">Service menu</div>
    <h2>Our services</h2>
    <div className="st-row" key={index}>
      {Array.from({length:Math.min(3,services.length)},(_,offset)=>{
        const n=(index+offset)%services.length;
        const s=services[n];
        return <article key={s.service_id} className="st-card">
          <button onClick={()=>book(s.service_id)} aria-label={"Book "+s.service_name+", "+s.duration_minutes+" minutes, KES "+s.price}/>
          <span className="st-label st-dash">{number(n+1)}</span>
          <h3>{s.service_name}</h3>
          <div><span><small>Duration</small>{s.duration_minutes} mins</span>
            <span><small>Price</small>KES {Number(s.price).toLocaleString("en-KE")}</span></div>
        </article>
      })}
    </div>
    <div className="st-bottom">{progress}{controls}</div>
  </section>
}

function GalleryImage({photo}:{photo:Photo}){
  const [failed,fail]=useState(false);
  return <div className="st-picture">{failed?<span>{photo.alt || photo.title}</span>:
    <img loading="lazy" src={photo.src} alt={photo.alt || photo.title} onError={()=>fail(true)}/>}</div>
}

function Gallery({gallery,intro}:{gallery:Photo[];intro:string}){
  const {index,events,controls,progress}=useSlides(gallery.length);
  const photo=gallery[index];
  return <section id="gallery" className="st-gallery" aria-label="Studio gallery" aria-roledescription="carousel" {...events}>
    <div className="st-label">The studio gallery</div>
    <div className="st-intro"><h2>A closer look</h2><p>{intro}</p></div>
    <div className="st-spread">
      <GalleryImage key={photo.id} photo={photo}/>
      <div className="st-caption">
        {progress}
        <div key={photo.id}><h3>{photo.title}</h3><p>{photo.description}</p></div>
        {controls}
      </div>
    </div>
  </section>
}

export function StudioFront({business:b,site,services,gallery,book,details}:Props){
  const name=b.business_name;
  const [broken,hide]=useState(false);
  return <div className="studio-site">
    <header>
      <button className="st-name" onClick={details} aria-label={name+" · Studio information"}>
        {b.logo_url && !broken && <img src={b.logo_url} alt="" onError={()=>hide(true)}/>}{name}
      </button>
      <nav>
        {!!gallery.length && <a href="#gallery"><span>Studio gallery</span><span>The studio</span><ArrowDownRight/></a>}
        <button className="st-appointments" onClick={()=>book()}>Appointments</button>
      </nav>
    </header>
    <div className="st-wrap">
      <section className="st-hero">
        <div>
          <div className="st-label st-dash">Appointments</div>
          <h1>Book your<br/><em>next visit.</em></h1>
          <button className="st-check" onClick={()=>book()}>Check availability <ArrowDownRight/></button>
        </div>
        <StudioHero key={site.video || site.photo} site={site} category={b.business_type || ""} name={name}/>
      </section>
      {services.length?<Services services={services} book={book}/>:
        <section className="st-services"><h2>Our services</h2><p>Online services are currently unavailable. Please check back soon.</p></section>}
    </div>
    {!!gallery.length && <Gallery gallery={gallery} intro={site.description || "Explore the details of "+name+"."}/>}
    <footer><button onClick={details} className="st-name">{name}</button><small>Powered by BookifyKE</small></footer>
  </div>;
}
