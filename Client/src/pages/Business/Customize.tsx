import {useState} from "react";
import {Phone,Mail,MessageCircle,MapPin,Building,Map,Navigation,Signpost,DoorOpen} from "lucide-react";
import {FaWhatsapp} from "react-icons/fa6";
import {fonts,socials,StudioNav,type Site} from "./StudioContact";
import "./customize.css";

type Editor={site:Site;change:(patch:Site)=>void};
const defaults={font:"Cormorant Garamond",weight:"500",size:"27",spacing:"9",caps:"uppercase",display:"both"};
const weights:Record<number,string>={300:"Light",400:"Regular",500:"Medium",600:"Semi-bold",700:"Bold"};

export function Branding({site,change,name,logo,gallery}:Editor & {name:string;logo:string;gallery:boolean}){
  const [mobile,setMobile]=useState(false);
  const settings={...defaults,...site};
  const {font,size,spacing}=settings;
  return <div className="web-custom">
    <div className="web-tools">
      <strong>Live navbar preview</strong>
      {["Desktop","Mobile"].map((label,i)=><button key={label} type="button" aria-pressed={mobile===!!i} onClick={()=>setMobile(!!i)}>{label}</button>)}
      <button type="button" onClick={()=>change(defaults)}>Reset to default</button>
    </div>
    <div className="web-sample">
      <div className="studio-site" style={{width:mobile?375:"100%",maxWidth:"100%"}}>
        <StudioNav name={name} logo={logo} site={site} gallery={gallery} book={()=>{}} details={()=>{}} preview/>
      </div>
    </div>
    <strong>Business name font</strong>
    <div className="web-fonts">{Object.entries(fonts).map(([family,options])=>
      <button type="button" key={family} style={{fontFamily:family,fontWeight:400}} aria-pressed={family===font}
        onClick={()=>change({font:family,weight:options.includes(+settings.weight)?settings.weight:"400"})}>{family}</button>)}</div>
    <div className="web-grid">
      <label>Font size · {size}px<input aria-label="Adjust font size" type="range" min="18" max="64" value={size} onChange={e=>change({size:e.target.value})}/></label>
      <label>Size in pixels<input className="bk-field" type="number" min={18} max={64} required value={size} onChange={e=>change({size:e.target.value})}/></label>
      <div className="web-tools col-span-full">{["Small","Medium","Large","Extra Large"].map((label,i)=>{
        const value=["18","27","40","56"][i];
        return <button key={label} type="button" aria-pressed={value===size} onClick={()=>change({size:value})}>{label}</button>
      })}</div>
      <label>Font weight<select className="bk-field" value={settings.weight} onChange={e=>change({weight:e.target.value})}>
        {fonts[font].map(w=><option key={w} value={w}>{weights[w]}</option>)}</select></label>
      <label>Capitalization<select className="bk-field" value={settings.caps} onChange={e=>change({caps:e.target.value})}>
        <option value="original">Original</option><option value="uppercase">Uppercase</option><option value="lowercase">Lowercase</option><option value="title">Title Case</option></select></label>
      <label>Logo display<select className="bk-field" value={settings.display} onChange={e=>change({display:e.target.value})}>
        <option value="both">Logo and business name</option><option value="name">Business name only</option><option disabled={!logo} value="logo">Logo only</option></select></label>
      <label>Letter spacing · {spacing}%<input type="range" min="0" max="24" value={spacing} onChange={e=>change({spacing:e.target.value})}/></label>
    </div>
  </div>
}

const fields=[
  ["phone","Primary phone","0712 345 678",Phone,"tel"],
  ["secondary","Secondary phone","+254 700 000 000",Phone,"tel"],
  ["whatsapp","WhatsApp number","Include the country code outside Kenya",FaWhatsapp,"tel"],
  ["email","Business email","hello@example.com",Mail,"email"],
  ["greeting","WhatsApp greeting","Leave blank for the standard enquiry",MessageCircle],
  ["county","County","County",Map],
  ["town","Town or neighbourhood","Town or neighbourhood",MapPin],
  ["address","Street address","Street and number",Signpost],
  ["building","Building name","Building",Building],
  ["floor","Floor or shop number","Floor or shop",DoorOpen],
  ["directions","Additional directions","Landmarks or access instructions",Navigation],
  ["maps","Google Maps location","https://maps.app.goo.gl/…",MapPin,"url"]
] as const;
export function ContactEditor({site,change,onboarding=false}:Editor & {onboarding?:boolean}){
  function field(key:string,label:string,placeholder:string,Icon:typeof fields[number][3] | typeof socials[number][1],type="text"){
    if(onboarding && ["phone","email","whatsapp","county","address","town","instagram","website"].includes(key))return null;
    return <label key={key}><span><Icon aria-hidden="true"/>{label}</span>
      <input className="bk-field" type={type} placeholder={placeholder} value={site[key] || ""}
        maxLength={type==="url"?2000:type==="email"?254:key==="address"?250:key==="county"?80:["directions","greeting"].includes(key)?500:120}
        pattern={type==="url"?"https://.+":type==="tel"?"[+0-9 ()\\-]{7,25}":undefined}
        onChange={e=>change({[key]:e.target.value})}/></label>
  }
  return <div className="web-custom">
    <p>Only enter details you want customers to see. Opening hours come from your business settings.</p>
    <strong>Business contact details</strong><div className="web-grid">{fields.slice(0,5).map(([k,l,p,i,t])=>field(k,l,p,i,t))}</div>
    <strong>Business location</strong><div className="web-grid">{fields.slice(5).map(([k,l,p,i,t])=>field(k,l,p,i,t))}</div>
    <strong>Social media profiles</strong><div className="web-grid">{socials.map(([label,Icon])=>field(label.toLowerCase(),label+" URL","https://…",Icon,"url"))}</div>
  </div>
}
