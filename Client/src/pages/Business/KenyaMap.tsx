import { useEffect, useState } from "react";
import source from "../../assets/kenya.svg?url";

const parse=(svg:string)=>Array.from(new DOMParser().parseFromString(svg,"image/svg+xml").querySelectorAll("path[name]"),
  p=>({name:p.getAttribute("name")!,d:p.getAttribute("d")!}));
export default function KenyaMap({county,select}:{county:string;select:(name:string)=>void}){
  const [boundaries,setBoundaries]=useState<ReturnType<typeof parse>>([]);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(source,{signal:controller.signal}).then(res=>res.text()).then(svg=>{
      const regions=parse(svg);
      if(regions.length!==47)throw Error("Map unavailable");
      setBoundaries(regions);
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[]);
  const [hover,setHover]=useState("");
  const [search,setSearch]=useState("");
  const matches=boundaries.filter(p=>p.name.toLowerCase().includes(search.trim().toLowerCase()));
  if(failed)return <p>Use the county dropdown below. The map is unavailable.</p>;
  if(!boundaries.length)return <div className="h-80 bg-stone-100 motion-safe:animate-pulse" role="status">Loading map…</div>;
  return <div className="kenya-picker">
    <label className="ob-field"><span>Search counties</span>
      <div><input type="search" value={search} placeholder="Find a county" onChange={e=>setSearch(e.target.value)}/></div>
    </label>
    {search && <div className="suggestion-row">{matches.length?matches.map(p=><button type="button" key={p.name} onClick={()=>{select(p.name);setSearch("")}}>{p.name}</button>):"No counties found"}</div>}
    <svg viewBox="0 0 1000 1000" role="img" aria-label="Kenya counties. You can also use the county dropdown below.">
      {boundaries.map(({name,d})=><path key={name} d={d} fill={county===name?"#70263e":hover===name || (search && matches.some(m=>m.name===name))?"#b57882":"#dfcfc2"}
        stroke="white" strokeWidth="2" onMouseEnter={()=>setHover(name)} onMouseLeave={()=>setHover("")}
        onClick={()=>select(name)}><title>{name}</title></path>)}
    </svg>
    <p aria-live="polite">{hover || county || "Choose a county"}</p>
    <a href="https://simplemaps.com/svg/country/ke" target="_blank" rel="noopener">Map © SimpleMaps</a>
  </div>
}
