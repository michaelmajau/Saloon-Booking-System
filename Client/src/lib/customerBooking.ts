// Forward only booking identifiers between fixed customer routes.
export function validStudio(value:string){
  return value.length<=64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function bookingSearch(studio:string,service?:string,staff?:string){
  const params=new URLSearchParams({studio:validStudio(studio)?studio:""});
  if(service)params.set("service",service);
  if(staff)params.set("staff",staff);
  return "?"+params.toString();
}

export function customerSearch(){
  const params=new URLSearchParams(window.location.search);
  const studio=params.get("studio");
  if(studio===null)return "";
  const id=(key:string)=>{
    const value=params.get(key);
    return value && /^[a-f0-9-]{36}$/i.test(value)?value:undefined;
  };
  return bookingSearch(studio,id("service"),id("staff"));
}
