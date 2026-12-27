import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { randomBytes, createHmac } from 'node:crypto'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { mkdtempSync,writeFileSync,unlinkSync } from 'node:fs'
import { gateway } from './gateway.mjs'
import pg from 'pg'
import { accounts, seed } from './seed.mjs'

process.chdir(import.meta.dirname)
// Match the REST wire format for PostgreSQL date and numeric values.
pg.types.setTypeParser(1082, value => value)
pg.types.setTypeParser(1700, Number)
const host='127.0.0.1', base='http://127.0.0.1:5199'
const bin=resolve('node_modules/@embedded-postgres/windows-x64/native/bin')
const data=mkdtempSync(resolve('node_modules/cluster-'))
const random=()=>randomBytes(32).toString('hex')
const password=random(), secret=random()
const keyFile=data+'.pw'
const jwt=claims=>{
  const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url')
  const body=encode({alg:'HS256',typ:'JWT'})+'.'+encode(claims)
  return body+'.'+createHmac('sha256',secret).update(body).digest('base64url')
}
const sessions=new Map()
async function auth(req,res){
  res.setHeader('Content-Type','application/json')
  res.setHeader('Cache-Control','no-store')
  const path=req.url.split('?')[0], token=req.headers.authorization?.slice(7)
  if(path==='/auth/v1/token' && req.method==='POST'){
    let raw=''
    for await (const chunk of req) raw+=chunk
    const input=JSON.parse(raw)
    const user=accounts.find(x=>input.phone ? x.phone_confirmed_at && '+'+x.phone===input.phone : x.email===input.email)
    if(user && input.password==='DemoOnly!42'){
      const exp=Math.floor(Date.now()/1000)+14400
      const access_token=jwt({role:'authenticated',sub:user.id,exp,jti:random()})
      sessions.set(access_token,{user,exp})
      return res.end(JSON.stringify({user,access_token,token_type:'bearer',expires_in:14400,expires_at:exp,refresh_token:random()}))
    }
  }
  const session=sessions.get(token)
  if(path==='/auth/v1/user' && session?.exp>Date.now()/1000)return res.end(JSON.stringify(session.user))
  if(path==='/auth/v1/logout'){sessions.delete(token);res.writeHead(204);return res.end()}
  res.writeHead(401);res.end('{"message":"Local demo account required"}')
}

let started=false
const ctl=(...args)=>execFileSync(join(bin,'pg_ctl.exe'),['-D',data,...args],{windowsHide:true,stdio:'inherit'})
function stop(code){
  if(started)ctl('stop','-m','fast','-w')
  process.exit(code)
}
process.on('SIGINT',()=>stop(0))
process.on('SIGTERM',()=>stop(0))
async function main(){
  // Never accept external connection strings or project credentials.
  for(const k of Object.keys(process.env))if(/^(PG|PGRST_|GOOGLE_|SUPABASE_|VITE_|DATABASE_URL)/i.test(k))delete process.env[k]
  writeFileSync(keyFile,password+'\n')
  try{
    execFileSync(join(bin,'initdb.exe'),['-D',data,'-U','postgres','--pwfile='+keyFile,'-A','scram-sha-256','-E','UTF8','--no-locale'],{windowsHide:true})
  }finally{unlinkSync(keyFile)}
  ctl('start','-l',join(data,'postgres.log'),'-o','-h 127.0.0.1 -p 55439 -c timezone=Africa/Nairobi','-w')
  started=true
  const db=new pg.Client({host,port:55439,user:'postgres',database:'postgres',password})
  await db.connect()
  const authPassword=random()
  await db.query("create role authenticator login noinherit password '"+authPassword+"'")
  await seed(db)
  const fixture=process.argv.includes('--onboarding')
  const verify=process.argv.includes('--verify')
  if(!fixture && !verify)await db.end()
  const pool=new pg.Pool({host,port:55439,user:'authenticator',database:'postgres',password:authPassword})
  const service=jwt({role:'service_role'})
  Object.assign(process.env,{NODE_ENV:'test',SUPABASE_URL:base,SUPABASE_SECRET_KEY:service,
    SUPABASE_PUBLISHABLE_KEY:'local-only',CLIENT_URL:base,VITE_SUPABASE_URL:base,
    VITE_SUPABASE_PUBLISHABLE_KEY:'local-only',VITE_API_URL:base})
  const serverRequire=createRequire(resolve('../Server/package.json'))
  serverRequire('tsx/cjs')
  const {app}=serverRequire('../Server/src/index.ts')
  const {createServer:createVite}=createRequire(resolve('../Client/package.json'))('vite')
  const simulate=fixture && (await import('./onboarding-fixture.mjs')).onboardingFixture(db,service)
  const http=createServer()
  const vite=await createVite({root:resolve('../Client'),envDir:false,mode:'development',
    define:{'import.meta.env.VITE_SUPABASE_URL':JSON.stringify(base),
      'import.meta.env.VITE_TEAM_PHONE_ENROLLMENT':JSON.stringify(String(fixture)),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY':JSON.stringify('local-only'),
      'import.meta.env.VITE_API_URL':JSON.stringify(base)},
    server:{middlewareMode:true,hmr:{server:http},fs:{strict:true,allow:[resolve('../Client')]}}})
  http.on('request',(req,res)=>{
    if(req.headers.host!=='127.0.0.1:5199'||(req.headers.origin && req.headers.origin!==base)){
      res.writeHead(403);return res.end()
    }
    if(simulate && /^\/(auth\/v1\/(signup|invite)|storage\/v1\/|fixture\/verify)/.test(req.url))
      return simulate(req,res).catch(e=>{console.error(e.message);res.writeHead(500);res.end()})
    if(req.url.startsWith('/auth/v1/'))return auth(req,res).catch(()=>{res.writeHead(400);res.end()})
    if(req.url.startsWith('/rest/v1/')){
      const token=req.headers.authorization?.slice(7)
      const session=sessions.get(token)
      const role=token===service?'service_role':session?.exp>Date.now()/1000?'authenticated':'anon'
      return gateway(pool,req,res,role,session?.user.id)
    }
    if(req.url.startsWith('/api/'))return app(req,res)
    vite.middlewares(req,res)
  })
  await new Promise((ok,fail)=>http.once('error',fail).listen(5199,host,ok))
  console.log('Demo ready '+base+'/team/login')
  if(fixture){
    await import('./onboarding.mjs')
    await db.end()
    stop(0)
  }
  if(verify){
    await import('./business-login.mjs')
    await import('./verify.mjs')
    process.argv.push('--after-browser')
    await import('./api.mjs')
    await import('./staff.mjs')
    const shared=accounts.find(a=>a.email==='barber@bookify-studio.test')
    shared.phone='254712345678'
    shared.phone_confirmed_at=new Date().toISOString()
    await db.query("select provision_business_staff(business_id,$1,$2,'barber',null) from businesses where slug='urban-cuts'",
      [accounts.find(a=>a.email==='owner@urban-cuts.test').id,shared.id])
    await db.end()
    await import('./team-login.mjs')
    stop(0)
  }
}
main().catch(e=>{console.error(e.message,e.stack?.split('\n').slice(1,5));stop(1)})

