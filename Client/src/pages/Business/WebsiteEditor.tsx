import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { StudioGallery } from "./StudioFront";
import { ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import type { useWebsiteMedia, GalleryItem } from "./useWebsiteMedia";

type Media=ReturnType<typeof useWebsiteMedia>;

export function HeroEditor({media,type,change,remove,photo="",video=""}:{
  media:Media;type:string;change:(type:string)=>void;remove:(key:string)=>void;photo?:string;video?:string;
}){
  return <section className="col-span-full grid gap-4 border-t border-stone-200 pt-6">
    <h3 className="text-xl font-semibold">Hero media</h3>
    <label>Media type<select className="bk-field block w-full border border-stone-300 p-3" value={type || "photo"} onChange={e=>{
      if(e.target.value==="photo")media.remove("video");
      change(e.target.value)
    }}>
      <option value="photo">Photograph</option><option value="video">Video</option>
    </select></label>
    <p>Public files up to 50 MB. Use JPG, PNG, WebP, MP4 or WebM.</p>
    {type==="video" && media.field("video","Hero video",video,()=>remove("video"))}
    {media.field("photo",type==="video"?"Fallback photograph":"Hero photograph",photo,()=>remove("photo"))}
  </section>
}

export function GalleryEditor({media,name}:{media:Media;name:string}){
  const {gallery,setGallery}=media;
  const published=gallery.filter(item=>item.published);
  const dialog=useRef<HTMLDialogElement>(null);
  const [preview,show]=useState(false);
  function update(id:string,patch:Partial<GalleryItem>){
    setGallery(items=>items.map(item=>item.id===id?{...item,...patch}:item));
  }
  function move(index:number,offset:number){
    const next=[...gallery];
    const [item]=next.splice(index,1);
    next.splice(index+offset,0,item);
    setGallery(next);
  }
  const field="bk-field block w-full border border-stone-300 bg-white p-3";
  return <fieldset disabled={media.preparing} className="col-span-full my-5 grid min-w-0 gap-4 border-t border-stone-200 pt-6">
    <h3 className="text-xl font-semibold">Studio gallery</h3>
    <p>Add up to 24 photographs. JPG, PNG or WebP, up to 10 MB each. Only published photos appear on your website.</p>
    {media.preparing && <p role="status">Preparing photographs…</p>}
    {media.error && <p role="alert">{media.error}</p>}
    {media.progress && media.total>0 && <progress className="w-full" aria-label="Files uploaded" value={media.uploaded} max={media.total}/>}
    {published.length>0 && <button className="w-fit underline" type="button" onClick={()=>{show(true);dialog.current?.showModal()}}>Preview studio gallery</button>}
    {createPortal(<dialog className="m-auto w-[96vw] backdrop:bg-black/60" ref={dialog} onClose={()=>show(false)}>
      <button type="button" className="p-4 underline" onClick={()=>dialog.current?.close()}>Close gallery preview</button>
      {preview && !!published.length && <div className="studio-site"><StudioGallery gallery={published} name={name}/></div>}
    </dialog>,document.body)}
    <label>Add photographs<input className={field} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>{
      media.addPhotos(Array.from(e.target.files ?? []));e.target.value="";
    }}/></label>
    {gallery.map((item,i)=><article className="grid min-w-0 gap-3 border border-stone-300 p-4" key={item.id}>
      <div className="flex flex-wrap items-center gap-2">
        <img className="mr-auto size-20 object-cover" src={item.src} alt={item.alt}/>
        <button type="button" className="p-2" aria-label={"Move photo "+(i+1)+" up"} disabled={!i} onClick={()=>move(i,-1)}><ArrowUp size={18}/></button>
        <button type="button" className="p-2" aria-label={"Move photo "+(i+1)+" down"} disabled={i===gallery.length-1} onClick={()=>move(i,1)}><ArrowDown size={18}/></button>
        <button type="button" className="p-2" aria-label={"Delete photo "+(i+1)} onClick={()=>{media.remove("gallery-"+item.id);setGallery(gallery.filter(x=>x.id!==item.id))}}><Trash2 size={18}/></button>
      </div>
      <label>Replace photograph<input type="file" className={field} aria-label={"Replace photo "+(i+1)}
        accept="image/jpeg,image/png,image/webp" onChange={e=>{
          media.addPhotos(Array.from(e.target.files ?? []),item.id);e.target.value="";
        }}/></label>
      <label>Photo title<input required maxLength={100} className={field} value={item.title} onChange={e=>update(item.id,{title:e.target.value})}/></label>
      <label>Short description<textarea maxLength={400} className={field} value={item.description} onChange={e=>update(item.id,{description:e.target.value})}/></label>
      <label>Alternative text<input required maxLength={180} className={field} value={item.alt} onChange={e=>update(item.id,{alt:e.target.value})}/></label>
      <label><input type="checkbox" checked={item.published} onChange={e=>update(item.id,{published:e.target.checked})}/> Published</label>
    </article>)}
  </fieldset>
}
