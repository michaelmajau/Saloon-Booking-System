import { useState } from "react";
import { Menu } from "lucide-react";
import { StudioHero } from "./StudioHero";
import { action } from "./booking";

export function StudioFront({business:b,site,menu,book}:{
  business:{business_name:string;logo_url?:string;business_type:string};
  site:Record<string,string>;menu:()=>void;book:()=>void;
}){
  const [brokenLogo,hideLogo]=useState(false);
  return <>
    <header className="grid h-20 grid-cols-[1fr_1.5fr_1fr] items-center gap-2 px-[3.5%] md:h-28 md:grid-cols-3">
      <button className="flex items-center gap-3 justify-self-start text-sm tracking-wider" aria-label="Menu" onClick={menu}>
        <Menu strokeWidth={1.25} size={26}/><span className="hidden sm:inline">Menu</span>
      </button>
      <a href="#home" className="line-clamp-2 text-center font-serif text-lg leading-tight tracking-[.13em] uppercase [overflow-wrap:anywhere] md:text-3xl md:tracking-[.2em]">
        {b.logo_url && !brokenLogo?<img src={b.logo_url} alt={b.business_name} onError={()=>hideLogo(true)} className="mx-auto h-14 max-w-full object-contain"/>:b.business_name}
      </a>
      <button onClick={book} aria-label="Book an Appointment" className={action+" justify-self-end max-md:px-4 max-md:py-3"}>
        Book<span className="hidden md:inline">&nbsp;an Appointment</span>
      </button>
    </header>
    <StudioHero site={site} category={b.business_type || ""} name={b.business_name}/>
  </>;
}
