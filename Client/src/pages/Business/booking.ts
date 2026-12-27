export type Service = {service_id:string;service_name:string;price:number;duration_minutes:number};
export type Professional = {staff_id:string;full_name:string;specialty?:string;services:string[]};
export const price = (s:Service)=>s.duration_minutes+" min · KES "+Number(s.price).toLocaleString("en-KE");
export const action = "inline-flex items-center justify-center bg-[#303030] px-6 py-4 text-sm tracking-wide text-white transition-colors hover:bg-[#554f47] disabled:opacity-50";
