import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { supabase } from "../../lib/supabase";

const path="/admin/booking-website";
const formats:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","video/mp4":"mp4","video/webm":"webm"};
type Selection={file:File;url:string};
export function useWebsiteMedia(){
  const pending=useRef(new Map<string,Selection>());
  const [error,setError]=useState("");
  const [,refresh]=useState(0);
  useEffect(()=>{
    const files=pending.current;
    return ()=>{for(const item of files.values()) URL.revokeObjectURL(item.url);files.clear()};
  },[]);
  function remove(key:string){
    const item=pending.current.get(key);
    if(item)URL.revokeObjectURL(item.url);
    pending.current.delete(key);
    setError("");
    refresh(n=>n+1);
  }
  function source(key:string,fallback=""){return pending.current.get(key)?.url ?? fallback}
  function field(key:string,label:string,value:string,onRemove:()=>void){
    const video=key==="video";
    const src=source(key,value);
    return <div className="website-upload grid content-start gap-3 border-t border-stone-200 py-4" key={key}>
      <strong>{label}</strong>
      {src && (video?<video controls muted playsInline src={src} className="max-h-56 w-full"/>:<img className="max-h-48 object-contain" src={src} alt={label}/>)}
      <label>{src?"Replace":"Upload"} {video?"video":"image"}
        <input type="file" className="bk-field block w-full" accept={video?"video/mp4,video/webm":"image/png,image/jpeg,image/webp"}
          onChange={e=>{
            const file=e.target.files?.[0];e.target.value="";
            if(!file)return;
            if(!formats[file.type] || file.type.startsWith("video/")!==video || !file.size || file.size>52428800){
              setError("Choose a supported file up to 50 MB.");return;
            }
            remove(key);
            pending.current.set(key,{file,url:URL.createObjectURL(file)});
          }}/>
      </label>
      {src && <button type="button" className="admin-secondary w-fit underline" onClick={()=>{remove(key);onRemove()}}>Remove {label}</button>}
    </div>
  }
  async function publish(name:string,logo:string,settings:Record<string,string>){
    const site={...settings};
    const tenant=sessionStorage.getItem("businessId");
    const check=()=>{if(!tenant || tenant!==sessionStorage.getItem("businessId"))throw Error("Business changed. Please reopen settings.")};
    for(const [key,{file}] of pending.current){
      check();
      const {object,token,publicUrl}=await api<{object:string;token:string;publicUrl:string}>(path+"/upload",{method:"POST",body:JSON.stringify({ext:formats[file.type]})});
      const {error}=await supabase.storage.from("booking-media").uploadToSignedUrl(object,token,file);
      if(error)throw error;
      if(key==="logo")logo=publicUrl;
      else site[key]=publicUrl;
    }
    check();
    const result=await api<{logo_url:string|null;booking_website:Record<string,string>;slug:string}>(path,{method:"PATCH",body:JSON.stringify({business_name:name,logo_url:logo,booking_website:site})});
    for(const key of pending.current.keys())remove(key);
    return result;
  }
  return {field,publish,source,remove,error};
}
