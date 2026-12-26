import { useState } from "react";
import { HeroEditor, GalleryEditor } from "../Business/WebsiteEditor";
import { useWebsiteMedia, type GalleryItem } from "../Business/useWebsiteMedia";
import { messageFor, useBusinessData } from "./businessData";
import type { Professional, Service } from "../Business/booking";


const path="/admin/booking-website";
type Profile={gallery:GalleryItem[];business_name:string;slug:string;logo_url:string|null;booking_website:Record<string,string>};

export function WebsiteSettings(){
  const {data,error}=useBusinessData<Profile>(path);
  return <div className="bk-card bk-panel mt-6">
    {data?<Editor key={data.slug} profile={data}/>:<p>{error || "Loading website…"}</p>}
  </div>
}

function Editor({profile}:{profile:Profile}){
  const base="/public/businesses/"+encodeURIComponent(profile.slug);
  const menu=useBusinessData<{services:Service[]}>("/admin/services");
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
  const uploads=useWebsiteMedia(profile.gallery);
  const media=(key:string,label:string)=>uploads.field(key,label,key==="logo"?logo:site[key],()=>update(key,""));
  function text(key:string,label:string,type="text"){
    return <label key={key}>{label}<input className="bk-field" type={type} maxLength={2000} value={site[key] || ""}
      placeholder={type==="url"?"https://":undefined} onChange={e=>update(key,e.target.value)}/></label>
  }
  return <form onChange={()=>say("")} onSubmit={async e=>{
    e.preventDefault();setBusy(true);say("Saving…");
    try{
      const saved=await uploads.publish(name,logo,site);
      setLogo(saved.logo_url || "");
      setSite(saved.booking_website);
      say("Website saved.");
    }catch(e){say(messageFor(e))}finally{setBusy(false)}
  }}>
    <fieldset disabled={busy} className="mt-6 grid gap-6 md:grid-cols-2">
      <h2 className="col-span-full text-xl font-semibold">Website identity</h2>
      <label>Business name<input className="bk-field" required maxLength={120} value={name} onChange={e=>{rename(e.target.value);say("")}}/></label>
      <label>Business description<textarea className="bk-field" maxLength={2000} value={site.description || ""} onChange={e=>update("description",e.target.value)}/></label>
      {media("logo","Business logo")}
      <div className="grid content-start gap-3">
        <label>Booking link<input className="bk-field" readOnly value={location.origin+"/book/"+profile.slug}/></label>
        <a target="_blank" rel="noopener" href={"/book/"+profile.slug} className="admin-secondary">Preview saved website</a>
      </div>
      <HeroEditor media={uploads} type={site.type} change={v=>update("type",v)} remove={key=>update(key,"")} photo={site.photo} video={site.video}/>
      <GalleryEditor media={uploads} name={name}/>
      <h3 className="col-span-full text-xl font-semibold">Public contact and services</h3>
      {text("email","Public email","email")}
      {text("phone","Public phone","tel")}
      {text("whatsapp","WhatsApp with country code","tel")}
      {["Website","Instagram","Facebook","TikTok"].map(label=>text(label.toLowerCase(),label,"url"))}
      {menu.data?.services.map(s=>{
        const key="disabled-"+s.service_id;
        return <div className="grid gap-3" key={key}>
          {text("service-"+s.service_id,s.service_name+" description")}
          <label><input type="checkbox" checked={site[key]!=="yes"} onChange={e=>{
            if(!e.target.checked)update(key,"yes");
            else setSite(prev=>{const next={...prev};delete next[key];return next});
          }}/> Enable online booking for {s.service_name}</label>
        </div>;
      })}
      {team.data?.staff.map(p=>media("staff-"+p.staff_id,p.full_name+" photograph"))}
      {(menu.error || team.error) && <p>{menu.error || team.error}</p>}
      <div className="flex flex-wrap gap-3 md:col-span-2">
        <button disabled={uploads.preparing} className="admin-primary">Save Changes</button>
        <a target="_blank" rel="noopener" href={"/book/"+profile.slug} className="admin-secondary">Preview Booking Website</a>
      </div>
    </fieldset>
    <p role="status">{uploads.progress || uploads.error || notice}</p>
  </form>
}
