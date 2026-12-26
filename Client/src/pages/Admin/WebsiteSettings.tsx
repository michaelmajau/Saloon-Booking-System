import { useState } from "react";
import { useWebsiteMedia } from "../Business/useWebsiteMedia";
import { messageFor, useBusinessData } from "./businessData";
import type { Professional, Service } from "../Business/booking";


const path="/admin/booking-website";
type Profile={business_name:string;slug:string;logo_url:string|null;booking_website:Record<string,string>};

export function WebsiteSettings(){
  const {data,error}=useBusinessData<Profile>(path);
  return <details className="bk-card bk-panel mt-6">
    <summary className="cursor-pointer font-semibold">Booking Website</summary>
    {data?<Editor key={data.slug} profile={data}/>:<p>{error || "Loading website…"}</p>}
  </details>
}

function Editor({profile}:{profile:Profile}){
  const base="/public/businesses/"+encodeURIComponent(profile.slug);
  const menu=useBusinessData<{services:Service[]}>(base+"/services");
  const team=useBusinessData<{staff:Professional[]}>(base+"/staff");
  const [name,rename]=useState(profile.business_name);
  const [logo,setLogo]=useState(profile.logo_url || "");
  const [site,setSite]=useState(profile.booking_website);
  const [busy,setBusy]=useState(false);
  const [notice,say]=useState("");
  function update(key:string,value:string){
    if(key==="type" && value==="photo")uploads.remove("video");
    say("");
    if(key==="logo")setLogo(value);
    else setSite(prev=>({...prev,[key]:value}));
  }
  const uploads=useWebsiteMedia();
  const media=(key:string,label:string)=>uploads.field(key,label,key==="logo"?logo:site[key],()=>update(key,""));
  function text(key:string,label:string,type="text"){
    return <label key={key}>{label}<input className="bk-field" type={type} maxLength={2000} value={site[key] || ""}
      placeholder={type==="url"?"https://":undefined} onChange={e=>update(key,e.target.value)}/></label>
  }
  return <form onSubmit={async e=>{
    e.preventDefault();setBusy(true);say("Saving…");
    try{
      const saved=await uploads.publish(name,logo,site);
      setLogo(saved.logo_url || "");
      setSite(saved.booking_website);
      say("Website saved.");
    }catch(e){say(messageFor(e))}finally{setBusy(false)}
  }}>
    <fieldset disabled={busy} className="mt-6 grid gap-6 md:grid-cols-2">
      <label>Business name<input className="bk-field" required maxLength={120} value={name} onChange={e=>{rename(e.target.value);say("")}}/></label>
      <label>Business description<textarea className="bk-field" maxLength={2000} value={site.description || ""} onChange={e=>update("description",e.target.value)}/></label>
      {media("logo","Business logo")}
      <div><label>Hero media<select className="bk-field" value={site.type || "photo"} onChange={e=>update("type",e.target.value)}>
        <option value="photo">Photograph</option><option value="video">Video</option>
      </select></label><p className="my-3">Public files up to 50 MB. Use JPG, PNG, WebP, MP4 or WebM.</p>
      {site.type==="video" && media("video","Hero video")}
      {media("photo",site.type==="video"?"Fallback photograph":"Hero photograph")}</div>
      {text("email","Public email","email")}
      {text("phone","Public phone","tel")}
      {text("whatsapp","WhatsApp with country code","tel")}
      {["Website","Instagram","Facebook","TikTok"].map(label=>text(label.toLowerCase(),label,"url"))}
      {menu.data?.services.map(s=>text("service-"+s.service_id,s.service_name+" description"))}
      {team.data?.staff.map(p=>media("staff-"+p.staff_id,p.full_name+" photograph"))}
      {(menu.error || team.error) && <p>{menu.error || team.error}</p>}
      <div className="flex flex-wrap gap-3 md:col-span-2">
        <button className="admin-primary">Save Changes</button>
        <a target="_blank" rel="noopener" href={"/book/"+profile.slug} className="admin-secondary">Preview Booking Website</a>
      </div>
    </fieldset>
    <p role="status">{uploads.error || notice}</p>
  </form>
}
