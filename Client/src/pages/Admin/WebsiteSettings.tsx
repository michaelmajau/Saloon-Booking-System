import { useState } from "react";
import { api } from "../../lib/api";
import { messageFor, useBusinessData } from "./businessData";
import type { Professional, Service } from "../Business/booking";
import { supabase } from "../../lib/supabase";

const path="/admin/booking-website";
type Profile={business_name:string;slug:string;logo_url:string|null;booking_website:Record<string,string>};
const formats:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","video/mp4":"mp4","video/webm":"webm"};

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
    say("");
    if(key==="logo")setLogo(value);
    else setSite(prev=>({...prev,[key]:value}));
  }
  async function upload(key:string,file:File){
    const ext=formats[file.type];
    if(!ext || file.type.startsWith("video/")!==(key==="video") || file.size>52428800){
      say("Choose a supported file up to 50 MB.");return;
    }
    setBusy(true);say("Uploading…");
    try{
      const {object,token,publicUrl}=await api<{object:string;token:string;publicUrl:string}>(path+"/upload",{method:"POST",body:JSON.stringify({ext})});
      const {error}=await supabase.storage.from("booking-media").uploadToSignedUrl(object,token,file);
      if(error)throw error;
      update(key,publicUrl);
      say("Uploaded. Save Changes to publish.");
    }catch(e){say(messageFor(e))}finally{setBusy(false)}
  }
  function media(key:string,label:string){
    const src=key==="logo"?logo:site[key];
    const video=key==="video";
    return <div key={key} className="grid content-start gap-3 border-t border-stone-200 py-4">
      <strong>{label}</strong>
      {src && (video?<video controls muted playsInline src={src} className="max-h-56"/>:<img className="max-h-48 object-contain" src={src} alt={label}/>)}
      <label>{src?"Replace":"Upload"} {video?"video":"image"}
        <input type="file" className="bk-field" accept={video?"video/mp4,video/webm":"image/png,image/jpeg,image/webp"}
          onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void upload(key,file)}}/>
      </label>
      {src && <button type="button" className="admin-secondary w-fit" onClick={()=>update(key,"")}>Remove {label}</button>}
    </div>
  }
  function text(key:string,label:string,type="text"){
    return <label key={key}>{label}<input className="bk-field" type={type} maxLength={2000} value={site[key] || ""}
      placeholder={type==="url"?"https://":undefined} onChange={e=>update(key,e.target.value)}/></label>
  }
  return <form onSubmit={async e=>{
    e.preventDefault();setBusy(true);say("Saving…");
    try{
      await api(path,{method:"PATCH",body:JSON.stringify({business_name:name,logo_url:logo,booking_website:site})});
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
      {["Instagram","Facebook","TikTok"].map(label=>text(label.toLowerCase(),label,"url"))}
      {menu.data?.services.map(s=>text("service-"+s.service_id,s.service_name+" description"))}
      {team.data?.staff.map(p=>media("staff-"+p.staff_id,p.full_name+" photograph"))}
      {(menu.error || team.error) && <p>{menu.error || team.error}</p>}
      <div className="flex flex-wrap gap-3 md:col-span-2">
        <button className="admin-primary">Save Changes</button>
        <a target="_blank" rel="noopener" href={"/book/"+profile.slug} className="admin-secondary">Preview Booking Website</a>
      </div>
    </fieldset>
    <p role="status">{notice}</p>
  </form>
}
