export const weekdays = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
export function schedule(hours:unknown){
  if(!hours || typeof hours!=="object" || Object.keys(hours).length!==7)return null;
  const week:Record<string,{open:boolean;start:string;end:string}>={};
  for(const day of weekdays){
    const {open,start,end}=(hours as Record<string,Record<string,unknown>>)[day] ?? {};
    if(typeof open!=="boolean" || typeof start!=="string" || typeof end!=="string" ||
        !clock.test(start) || !clock.test(end) || (open && start>=end))return null;
    week[day]={open,start,end};
  }
  const active=Object.values(week).filter(d=>d.open);
  if(!active.length)return null;
  return {weekly_hours:week,opening_time:active.map(d=>d.start).sort()[0]!,
    closing_time:active.map(d=>d.end).sort().at(-1)!};
}
