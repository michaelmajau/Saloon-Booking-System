import { ArrowDownRight, ArrowUpRight, ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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
  const reduced=!!useReducedMotion();
  const [override,setPaused]=useState<boolean>();
  const paused=override ?? reduced;
  const [hover,hold]=useState(false);
  const [focused,setFocused]=useState(false);
  const [hidden,setHidden]=useState(document.hidden);
  const [slide,setSlide]=useState({position:0,direction:0});
  const touch=useRef<[number,number]|null>(null);
  const suppress=useRef(0);
  const index=((slide.position%count)+count)%count;
  const running=!paused && !hover && !focused && !hidden;
  useEffect(()=>{
    const change=()=>setHidden(document.hidden);
    document.addEventListener("visibilitychange",change);
    return ()=>document.removeEventListener("visibilitychange",change);
  },[]);
  function shift(direction:number){
    if(count>1)setSlide(prev=>({position:prev.position+direction,direction}));
  }
  const events={
    onFocus:(e:React.FocusEvent)=>setFocused(e.target instanceof HTMLElement && e.target.matches(":focus-visible")),
    onBlur:()=>setFocused(false),
    onKeyDown:(e:KeyboardEvent)=>{
      setFocused(true);
      if(e.key==="ArrowRight" || e.key==="ArrowLeft"){
        e.preventDefault();
        if((e.target as HTMLElement).closest(".st-card"))
          e.currentTarget.querySelector<HTMLButtonElement>(".st-controls button:last-child")?.focus();
        shift(e.key==="ArrowRight"?1:-1);
      }
    },
    onTouchStart:(e:TouchEvent)=>{
      const t=e.touches[0];
      suppress.current=0;
      touch.current=[t.clientX,t.clientY];
    },
    onTouchEnd:(e:TouchEvent)=>{
      if(!touch.current)return;
      const t=e.changedTouches[0], dx=t.clientX-touch.current[0],dy=t.clientY-touch.current[1];
      if(Math.hypot(dx,dy)>12)suppress.current=performance.now()+500;
      if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy))shift(dx<0?1:-1);
      touch.current=null;
    },
    onClickCapture:(e:React.MouseEvent)=>{
      if(e.detail && performance.now()<suppress.current){e.preventDefault();e.stopPropagation()}
    }
  };
  const controls=count>1 && <div className="st-controls">
    <button type="button" aria-label="Previous slide" onClick={()=>shift(-1)}><ArrowLeft/></button>
    <button type="button" aria-label={paused?"Play slideshow":"Pause slideshow"} onClick={()=>setPaused(!paused)}>{paused?<Play/>:<Pause/>}</button>
    <button type="button" aria-label="Next slide" onClick={()=>shift(1)}><ArrowRight/></button>
  </div>;
  // The progress animation doubles as the clock so pause and resume stay in sync.
  const progress=count>1 && <div className="st-progress">
    <div aria-hidden="true"><i key={slide.position} style={{animationPlayState:running?"running":"paused"}}
      onAnimationEnd={()=>shift(1)}/></div>
    <span aria-live={running?"off":"polite"}>{number(index+1)} / {number(count)}</span>
  </div>;
  return {index,events,controls,progress,hold,reduced,...slide};
}

function Services({services,book}:{services:Service[];book:Props["book"]}){
  const {index,events,controls,progress,hold,reduced,position,direction}=useSlides(services.length);
  const [finished,finish]=useState(0);
  const moving=!reduced && finished!==position && services.length>1;
  const size=Math.min(3,services.length);
  return <section id="services" className="st-services" aria-label="Services" aria-roledescription="carousel" {...events}>
    <div className="st-label">Service menu</div>
    <div className="st-heading"><h2>Our services</h2>{progress}{controls}</div>
    <div className="st-window" onPointerEnter={e=>hold(e.pointerType==="mouse")} onPointerLeave={()=>hold(false)}>
      <div className="st-row" key={position} data-size={size} data-motion={moving?direction:0}
        onAnimationEnd={e=>{if(e.target===e.currentTarget)finish(position)}}>
        {Array.from({length:size+Number(moving)},(_,slot)=>{
          const offset=slot-(moving && direction>0?1:0);
          const n=(index+offset+services.length)%services.length;
          const s=services[n];
          const outgoing=offset<0 || offset===size;
          return <article key={offset} className="st-card" data-active={offset===0} aria-hidden={outgoing}>
            <button type="button" tabIndex={outgoing?-1:0} onClick={()=>book(s.service_id)}
              aria-label={"Book "+s.service_name+", "+s.duration_minutes+" minutes, KES "+s.price}/>
            <span className="st-label st-dash">{number(n+1)}<ArrowUpRight aria-hidden="true"/></span>
            <h3>{s.service_name}</h3>
            <div><span><small>Duration</small>{s.duration_minutes} mins</span>
              <span><small>Price</small>KES {Number(s.price).toLocaleString("en-KE")}</span></div>
            <strong>Book this service</strong>
          </article>
        })}
      </div>
    </div>
  </section>
}

function GalleryImage({photo}:{photo:Photo}){
  const [failed,fail]=useState(false);
  return <div className="st-picture">{failed?<span>{photo.alt || photo.title}</span>:
    <img loading="lazy" src={photo.src} alt={photo.alt || photo.title} onError={()=>fail(true)}/>}</div>
}

export function StudioGallery({gallery,name}:{gallery:Photo[];name:string}){
  const {index,events,controls,progress,reduced}=useSlides(gallery.length);
  const photo=gallery[index];
  const transition={duration:reduced?0:.72,ease:"easeInOut" as const};
  return <section id="gallery" className="st-gallery" aria-label="Studio gallery" aria-roledescription="carousel" {...events}>
    <div className="st-label">The studio gallery</div>
    <div className="st-intro"><h2>A closer look</h2><p>Explore the details of {name}.</p></div>
    <div className="st-spread">
      <div className="st-frame">
        <AnimatePresence initial={false}>
          <motion.div key={photo.id+photo.src.split("?")[0]} initial={{opacity:0,scale:reduced?1:1.04}}
            animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={transition}>
            <GalleryImage photo={photo}/>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="st-caption">
        {gallery.length>1 && progress}
        <motion.div key={photo.id} initial={{opacity:0,y:reduced?0:8}} animate={{opacity:1,y:0}} transition={transition}>
          <h3>{photo.title}</h3><p>{photo.description}</p>
        </motion.div>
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
        <button className="st-appointments" onClick={()=>book()}>Book with us</button>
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
    {!!gallery.length && <StudioGallery gallery={gallery} name={name}/>}
    <footer><button onClick={details} className="st-name">{name}</button><small>Powered by BookifyKE</small></footer>
  </div>;
}
