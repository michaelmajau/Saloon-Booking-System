import {Branding,ContactEditor} from "../Business/Customize";
import {StudioFront} from "../Business/StudioFront";
import type {Hours,Site} from "../Business/StudioContact";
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
  const hours=useBusinessData<Hours>(base+"/website");
  const [dirty,mark]=useState(false);
  const [preview,show]=useState(false);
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
  const url=location.origin+"/book/"+profile.slug;
  const change=(patch:Site)=>{mark(true);say("");setSite(current=>({...current,...patch}))};
  const brand={name,logo:uploads.source("logo",logo),site,change,gallery:uploads.gallery.some(p=>p.published)};
  return <form onChange={()=>{mark(true);say("")}} onInvalid={e=>{const group=(e.target as Element).closest("details");if(group)group.open=true}}
    onClick={e=>{if((e.target as Element).closest(".website-upload button,article button")){mark(true);say("")}}} onSubmit={async e=>{
    e.preventDefault();setBusy(true);say("Saving…");
    try{
      const saved=await uploads.publish(name,logo,site);
      setLogo(saved.logo_url || "");
      setSite(saved.booking_website);
      mark(false);say("Website saved.");
    }catch(e){say(messageFor(e))}finally{setBusy(false)}
  }}>
    <fieldset disabled={busy} className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <h2 className="text-xl font-semibold">Booking Website</h2>
        {dirty && <span className="text-sm text-amber-900">Unsaved changes</span>}
        <button disabled={uploads.preparing} className="admin-primary">Save Changes</button>
      </div>
      <p role="status">{uploads.progress || uploads.error || notice}</p>
      <details className="web-section" open><summary>Website Identity</summary>
      <div className="grid gap-5 md:grid-cols-2">
      <label>Business name<input className="bk-field" required maxLength={120} value={name} onChange={e=>{rename(e.target.value);say("")}}/></label>
      <label>Business description<textarea className="bk-field" maxLength={2000} value={site.description || ""} onChange={e=>update("description",e.target.value)}/></label>
      {media("logo","Business logo")}
      <div className="grid content-start gap-3">
        <label>Booking link<input className="bk-field" readOnly value={location.origin+"/book/"+profile.slug}/></label>
        <a target="_blank" rel="noopener" href={"/book/"+profile.slug} className="admin-secondary">Preview saved website</a>
      </div>
      </div></details>
      <details className="web-section"><summary>Website Branding</summary>
        <Branding {...brand}/>
        <button className="admin-primary mt-5" disabled={uploads.preparing}>Save branding</button>
        <p className="mt-2 text-sm">Saves all pending website changes.</p>
      </details>
      <details className="web-section"><summary>Hero Media</summary>
      <HeroEditor media={uploads} type={site.type} change={v=>update("type",v)} remove={key=>update(key,"")} photo={site.photo} video={site.video}/>
      </details>
      <details className="web-section"><summary>Studio Gallery</summary>
      <GalleryEditor media={uploads} name={name}/>
      </details>
      <details className="web-section"><summary>Contact &amp; Social Links</summary>
        <ContactEditor site={site} change={change}/>
        <button disabled={uploads.preparing} className="admin-primary mt-5">Save contact details</button>
      </details>
      <details className="web-section"><summary>Services &amp; Team</summary>
      <div className="grid gap-5 md:grid-cols-2">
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
      </div></details>
      <details className="web-section" onToggle={e=>show(e.currentTarget.open)}><summary>Website Preview</summary>
        {preview && <StudioFront preview business={{business_name:name,logo_url:brand.logo,business_type:""}}
          site={{...site,photo:uploads.source("photo",site.photo),video:uploads.source("video",site.video)}}
          services={(menu.data?.services ?? []).filter(s=>site["disabled-"+s.service_id]!=="yes")}
          gallery={uploads.gallery.filter(p=>p.published)} hours={hours.data} details={()=>{}} book={()=>{}}/>}
      </details>
      <details className="web-section"><summary>Share Website</summary>
        <div className="web-tools">
          <button type="button" onClick={()=>navigator.clipboard.writeText(url).then(()=>say("Booking link copied."),()=>say("Copy the link from Website Identity."))}>Copy booking link</button>
          <a target="_blank" rel="noopener" href={url} className="admin-secondary">Preview Booking Website</a>
        </div>
      </details>
    </fieldset>
  </form>
}
