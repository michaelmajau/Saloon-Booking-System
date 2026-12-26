import {useEffect,useState} from "react";
import {Link, Navigate, Outlet, useLocation, useSearchParams} from "react-router-dom";
import {ArrowUpRight} from "lucide-react";
import {api,ApiError} from "../lib/api";
import {validStudio} from "../lib/customerBooking";
import {businessName,type Site} from "../pages/Business/StudioContact";
import MainLayout from "./Mainlayout";
import "./customer-auth.css";

export function RecoveryLayout(){
  const [params]=useSearchParams();
  const from=params.get("from");
  return from==="business" || from==="team"?<MainLayout/>:<CustomerAuthLayout/>;
}

export function CustomerAuthLayout(){
  const [params]=useSearchParams();
  const slug=params.get("studio");
  return <StudioAuth key={slug} slug={slug}/>;
}

function StudioAuth({slug}:{slug:string|null}){
  const location=useLocation();
  const [studio,setStudio]=useState<{name:string;site:Site}>();
  const [invalid,setInvalid]=useState(false);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!slug || !validStudio(slug))return;
    const controller=new AbortController();
    const {signal}=controller;
    const base="/public/businesses/"+slug;
    Promise.all([
      api<{business:{slug:string;business_name:string}}>(base,{signal}),
      api<{site:Site}>(base+"/website",{signal})
    ]).then(([{business},{site}])=>{
      if(signal.aborted)return;
      if(business.slug!==slug)setInvalid(true);
      else setStudio({name:business.business_name,site});
    }).catch(error=>{
      if(signal.aborted)return;
      if(error instanceof ApiError && [400,404].includes(error.status))setInvalid(true);
      else setFailed(true);
    });
    return ()=>controller.abort();
  },[slug]);
  if(slug!==null && (!validStudio(slug) || invalid)){
    const search=new URLSearchParams(location.search);
    for(const key of ["studio","service","staff"])search.delete(key);
    return <Navigate replace to={{pathname:location.pathname,search:search.toString(),hash:location.hash}}/>;
  }
  const mark=studio && businessName(studio.name,studio.site);
  return <div className="customer-auth">
    <nav aria-label="Customer authentication">
      <div className="auth-platform">
        <img src="/bookify-marketing/assets/fca73.svg" alt=""/>
        <span>Bookify<span>KE</span></span>
      </div>
      {mark && <>
        <div className="auth-studio" style={mark.style}>{mark.text}</div>
        <Link to={"/book/"+slug+"#services"}>Explore our services <ArrowUpRight size={16} aria-hidden="true"/></Link>
      </>}
    </nav>
    {failed?<main role="alert">Unable to load this business. <button onClick={()=>window.location.reload()}>Try again</button></main>
      :slug && !studio?<main role="status">Loading studio…</main>:<Outlet context={studio?.name}/>}
  </div>
}
