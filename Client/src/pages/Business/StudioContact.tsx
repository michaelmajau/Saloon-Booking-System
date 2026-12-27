import {useState,type CSSProperties} from "react";
import {motion,useReducedMotion} from "motion/react";
import {ArrowDownRight,Globe,Mail,MapPin,Phone} from "lucide-react";
import {FaInstagram,FaTiktok,FaFacebook,FaYoutube,FaXTwitter,FaSnapchat,FaWhatsapp} from "react-icons/fa6";
import "./studio-fonts.css";

export type Site=Record<string,string>;
export type Hours={weekly_hours?:Record<string,{open:boolean;start:string;end:string}>;opening_time?:string;closing_time?:string};
export const fonts:Record<string,number[]> = {"Cormorant Garamond":[300,400,500,600,700],"Playfair Display":[400,500,600,700],"Cinzel":[400,500,600,700],"Bodoni Moda":[400,500,600,700],"Libre Baskerville":[400,500,600,700],"Montserrat":[300,400,500,600,700],"Poppins":[300,400,500,600,700],"Inter":[300,400,500,600,700],"Oswald":[300,400,500,600,700],"Great Vibes":[400]};
export const socials=[
  ["Instagram",FaInstagram],["TikTok",FaTiktok],["Facebook",FaFacebook],["YouTube",FaYoutube],
  ["X",FaXTwitter],["Snapchat",FaSnapchat],["Website",Globe]
] as const;

type Identity={name:string;site:Site;logo?:string;details:()=>void};
export function Wordmark({name,site,logo,details}:Identity){
  const [failed,fail]=useState("");
  const image=logo && logo!==failed && site.display!=="name";
  const wordmark=businessName(name,site);
  return <button type="button" className="st-name" style={wordmark.style} onClick={details} aria-label={name+" · Studio information"}>
    {image && <img src={logo} alt="" onError={()=>fail(logo!)}/>}
    {(!image || site.display!=="logo") && <span>{wordmark.text}</span>}
  </button>
}

export function businessName(name:string,site:Site){
  const family=Object.hasOwn(fonts,site.font)?site.font:"Cormorant Garamond";
  const style:CSSProperties={
    fontFamily:family,
    fontSize:site.size?"min("+Number(site.size)+"px, 7cqw)":undefined,
    fontWeight:fonts[family].includes(+site.weight)?+site.weight:family==="Great Vibes"?400:undefined,
    letterSpacing:site.spacing?Number(site.spacing)/100+"em":undefined,
    textTransform:site.caps==="original"?"none":site.caps==="lowercase"?"lowercase":site.caps==="title"?"capitalize":"uppercase"
  };
  return {style,text:site.caps==="title"?name.toLowerCase():name};
}

export function StudioNav(props:Identity & {gallery:boolean;book:()=>void;preview?:boolean}){
  const reduced=useReducedMotion();
  return <header>
    <Wordmark {...props}/>
    <nav>
      {props.gallery && <a href="#gallery" onClick={e=>{if(props.preview)e.preventDefault()}}><span>Studio gallery</span><span>The studio</span><ArrowDownRight/></a>}
      <a href="#contact" onClick={e=>{
        e.preventDefault();
        e.currentTarget.closest(".studio-site")?.querySelector("#contact")?.scrollIntoView({behavior:reduced?"instant":"smooth"});
      }}>Contact</a>
      <button type="button" className="st-appointments" onClick={props.book}>Book with us</button>
    </nav>
  </header>
}

export function dial(value=""){
  const digits=value.replace(/\D/g,"");
  return digits.startsWith("00")?digits.slice(2):digits.replace(/^0/,"254").replace(/^([17]\d{8})$/,"254$1");
}
const days=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const external={target:"_blank",rel:"noopener noreferrer"};
const secure=(url:string)=>/^https:\/\//i.test(url);
export function Contact({name,site,hours={}}:{name:string;site:Site;hours?:Hours}){
  const reduced=useReducedMotion();
  const message=site.greeting || "Hello, I would like to enquire about your services at "+name+".";
  const chat="https://wa.me/"+dial(site.whatsapp)+"?text="+encodeURIComponent(message);
  const links=socials.filter(([label])=>secure(site[label.toLowerCase()]));
  const location=[...new Set([site.building,site.floor,site.address,site.town,site.county].filter(Boolean))];
  const schedule=hours.weekly_hours || (hours.opening_time && hours.closing_time);
  return <motion.section id="contact" className="st-contact" initial={reduced?false:{opacity:0,y:14}}
    whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{duration:.55}}>
    <div className="st-label st-dash">Find us</div>
    <div className="st-intro"><h2>Come visit us.</h2><p>Get in touch with {name}.</p></div>
    <div className="st-columns">
      {!!(location.length || schedule || site.directions || secure(site.maps)) && <div>
        <h3>Visit us</h3>
        {location.length>0 && <p>{location.join(", ")}</p>}
        {site.directions && <p>{site.directions}</p>}
        {secure(site.maps) && <a className="st-route" href={site.maps} {...external}><MapPin/> Get directions</a>}
        {schedule && <dl>{days.map(day=>{
          const d=hours.weekly_hours?.[day];
          const start=d?.start ?? hours.opening_time,end=d?.end ?? hours.closing_time;
          return <div key={day}><dt>{day}</dt><dd>{d?.open===false?"Closed":start && end?start.slice(0,5)+" – "+end.slice(0,5):"—"}</dd></div>
        })}</dl>}
      </div>}
      {(site.phone || site.secondary || site.email || site.whatsapp) && <div>
        <h3>Get in touch</h3>
        {[site.phone,site.secondary].map((value,i)=>value && <a key={i} href={"tel:+"+dial(value)}><Phone/>{value}</a>)}
        {site.email && <a href={"mailto:"+site.email}><Mail/>{site.email}</a>}
        {site.whatsapp && <><a href={chat} {...external}><FaWhatsapp/>{site.whatsapp}</a>
          <a className="st-chat" href={chat} {...external}>Chat on WhatsApp <ArrowDownRight/></a></>}
      </div>}
      {links.length>0 && <div><h3>Follow us</h3>{links.map(([label,Icon])=>
        <a key={label} href={site[label.toLowerCase()]} {...external}><Icon/>{label}</a>)}</div>}
    </div>
  </motion.section>
}
