export const fonts:Record<string,number[]> = {
 "Cormorant Garamond": [300,400,500,600,700],
 "Playfair Display": [400,500,600,700],
 "Cinzel": [400,500,600,700],
 "Bodoni Moda": [400,500,600,700],
 "Libre Baskerville": [400,500,600,700],
 "Montserrat": [300,400,500,600,700],
 "Poppins": [300,400,500,600,700],
 "Inter": [300,400,500,600,700],
 "Oswald": [300,400,500,600,700],
 "Great Vibes": [400]
};
const profiles:Record<string,string[]> = {
  instagram:["instagram.com"],tiktok:["tiktok.com"],facebook:["facebook.com","fb.com"],
  youtube:["youtube.com"],x:["x.com","twitter.com"],snapchat:["snapchat.com"]
};

export function validLink(key:string,value:string){
  if(!value)return true;
  try{
    const url=new URL(value);
    if(url.protocol!=="https:" || url.username || url.password || url.port || /[\s\\]/.test(value))return false;
    const host=url.hostname;
    if(key==="website")return host.includes(".");
    if(key==="maps"){
      if(["google.com","www.google.com","google.co.ke","www.google.co.ke"].includes(host))
        return /^\/maps(?:\/|$)/.test(url.pathname);
      if(host==="goo.gl")return url.pathname.startsWith("/maps/");
      return ["maps.google.com","maps.google.co.ke","maps.app.goo.gl"].includes(host) &&
        (url.pathname.length>1 || url.searchParams.has("q"));
    }
    return url.pathname.length>1 && Object.hasOwn(profiles,key) &&
      profiles[key]!.some(domain=>host===domain || host.endsWith("."+domain));
  }catch{return false}
}

export function validOption(key:string,value:string,site:Record<string,string>){
  switch(key){
    case "font":return Object.hasOwn(fonts,value);
    case "size":return /^\d{2}$/.test(value) && +value>=18 && +value<=64;
    case "weight":return /^[3-7]00$/.test(value) && fonts[site.font || "Cormorant Garamond"]?.includes(+value)===true;
    case "spacing":return /^\d{1,2}$/.test(value) && +value<=24;
    case "caps":return ["original","uppercase","lowercase","title"].includes(value);
    case "display":return ["both","name","logo"].includes(value);
    case "phone":case "secondary":case "whatsapp":
      return !value || (/^\+?[\d ()-]{7,25}$/.test(value) && /^[1-9]\d{6,14}$/.test(value.replace(/\D/g,"").replace(/^00/,"+").replace(/^0/,"254").replace(/^\+/,"")));
    case "email":return !value || (value.length<=254 && /^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(value));
    case "building":case "floor":case "town":return value.length<=120;
    case "directions":case "greeting":return value.length<=500;
    case "maps":case "website":return validLink(key,value);
    default:return Object.hasOwn(profiles,key) && validLink(key,value);
  }
}
