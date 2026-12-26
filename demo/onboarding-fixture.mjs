import {randomUUID} from 'node:crypto'
import {accounts} from './seed.mjs'

// Available only in the disposable verification server. No external email or storage.
export function onboardingFixture(db,service){
  const files=new Map()
  const tickets=new Map()
  const owner='first-owner@setup.test'
  return async function handle(req,res){
    const url=new URL(req.url,'http://127.0.0.1:5199')
    const path=url.pathname
    const privileged=req.headers.authorization==='Bearer '+service
    function json(data,status=200){
      res.writeHead(status,{'Content-Type':'application/json'})
      res.end(JSON.stringify(data))
    }
    if(path==='/auth/v1/signup'||path==='/auth/v1/invite'){
      let raw=''
      for await(const chunk of req)raw+=chunk
      const {email,data}=JSON.parse(raw)
      if(email!==owner && email!=='visitor@setup.test' && !(privileged && email==='invite@setup.test'))return json({},403)
      const id=randomUUID()
      await db.query('insert into auth.users values($1,$2,$3)',[id,email,data])
      const user={id,email,user_metadata:data,role:'authenticated',aud:'authenticated',created_at:new Date().toISOString()}
      accounts.push(user)
      return json(user)
    }
    if(path==='/fixture/verify'){
      const user=accounts.find(a=>a.email===(url.searchParams.get('customer')?'visitor@setup.test':owner))
      user.email_confirmed_at=new Date().toISOString()
      return json({verified:true})
    }
    const bucket=path.includes('/studio-gallery')?'studio-gallery':'booking-media'
    const object=path.split('/'+bucket+'/')[1]
    if(req.method==='DELETE' && privileged){
      let raw=''
      for await(const chunk of req)raw+=chunk
      for(const key of JSON.parse(raw).prefixes)files.delete(key)
      return json([])
    }
    if(!object)return json({},404)
    if(req.method==='POST' && privileged){
      const token=randomUUID()
      tickets.set(token,object)
      if(path.includes('/object/sign/'))return json({signedURL:'/object/sign/'+bucket+'/'+object+'?token='+token})
      return json({url:'/object/upload/sign/'+bucket+'/'+object+'?token='+token})
    }
    if(req.method==='PUT' && tickets.get(url.searchParams.get('token'))===object){
      const request=new Request(url,{method:'PUT',headers:req.headers,body:req,duplex:'half'})
      const form=await request.formData()
      const file=form.get('')
      files.set(object,Buffer.from(await file.arrayBuffer()))
      return json({Key:object})
    }
    if(req.method==='GET' && files.has(object) && (bucket==='booking-media' || tickets.get(url.searchParams.get('token'))===object)){
      res.writeHead(200,{'Content-Type':'image/png'})
      return res.end(files.get(object))
    }
    return json({},404)
  }
}
