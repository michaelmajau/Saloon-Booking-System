import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
import salon from "../../assets/Signup1.avif";
import spa from "../../assets/signin.avif";
import barber from "../../assets/barber.avif";

export function StudioHero({site,category,name}:{site:Record<string,string>;category:string;name:string}) {
  const fallback = category.includes("spa") ? spa : category === "barbershop" ? barber : salon;
  const reduced = useReducedMotion();
  const connection = (navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection;
  const auto = !reduced && !connection?.saveData && !/2g|3g/.test(connection?.effectiveType ?? "");
  const [requested,request] = useState(false);
  const [failed,fail] = useState(false);
  const [playing,play] = useState(false);
  const [visible,show] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  return <div className="st-media relative overflow-hidden bg-[#D9D5CE]">
    <motion.img initial={reduced ? false : {opacity:0}} animate={{opacity:1}} transition={{duration:0.85}}
      style={!site.photo && fallback===salon?{transform:"scale(1.85)",transformOrigin:"88% 47%"}:undefined}
      src={site.photo || fallback} alt={site.photo ? name : ""} fetchPriority="high"
      onError={e=>{if(e.currentTarget.src !== new URL(fallback,location.href).href) e.currentTarget.src=fallback}}
      className="absolute inset-0 size-full object-cover" />
    {site.type==="video" && site.video && !failed && <>
      {(auto || requested) && <video preload="metadata" ref={video} src={site.video} muted playsInline loop autoPlay
        onPlaying={()=>{play(true);show(true)}} onPause={()=>play(false)} onError={()=>fail(true)}
        className={`absolute inset-0 size-full object-cover ${visible?"":"opacity-0"}`} />}
      <button aria-label={playing?"Pause video":"Play video"} onClick={()=>{
        if(!video.current) request(true);
        else if(playing) video.current.pause();
        else void video.current.play().catch(()=>fail(true));
      }} className="absolute right-5 bottom-5 grid size-11 place-items-center border border-white/60 bg-black/35 text-white hover:bg-black/60">
        {playing?<Pause size={16}/>:<Play size={16}/>}
      </button>
    </>}
  </div>
}
