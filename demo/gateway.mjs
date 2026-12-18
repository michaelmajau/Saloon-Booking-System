// Local-only subset of the Supabase REST protocol. Values always use bind parameters.
const ident=s=>{
  if(!/^[a-z][a-z_0-9]*$/.test(s))throw Error('Unsupported field')
  return '"'+s+'"'
}
const operators=new Map(Object.entries({eq:'=',gt:'>',gte:'>=',lt:'<',lte:'<=',neq:'<>'}))
export async function gateway(pool,req,res,role,sub){
  const db=await pool.connect()
  res.setHeader('Content-Type','application/json')
  res.setHeader('Cache-Control','no-store')
  try{
    const {pathname,searchParams:q}=new URL(req.url,'http://127.0.0.1')
    const rpc=pathname.startsWith('/rest/v1/rpc/')
    const table=pathname.slice(rpc?13:9)
    const target='public.'+ident(table)
    const args=[]
    const param=x=>'$'+args.push(x)
    await db.query('BEGIN')
    await db.query('SET LOCAL ROLE '+ident(role))
    await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({role,sub})])
    let raw=''
    for await (const part of req)raw+=part
    const data=JSON.parse(raw||'{}')
    const fields=Object.keys(data)
    const where=[]
    for(const [key,v] of q){
      if(['order','select','limit','offset','on_conflict'].includes(key))continue
      const col=key==='businesses.status'?'b.status':'t.'+ident(key)
      const dot=v.indexOf('.'),op=v.slice(0,dot),val=v.slice(dot+1)
      if(op==='in')where.push(col+' = any('+param(val.slice(1,-1).split(','))+')')
      else if(operators.has(op))where.push(col+operators.get(op)+param(val))
      else throw Error('Unsupported operator')
    }
    const filter=where.length?' where '+where.join(' and '):''
    const select=q.get('select')||'*'
    let join=''
    const projection=select.split(/,(?![^()]*\))/).map(field=>{
      if(field==='*')return 't.*'
      const relation=field.match(/^businesses(!inner)?\((.+)\)$/)
      if(relation){
        join=' join public.businesses b on b.business_id=t.business_id'
        return 'json_build_object('+relation[2].split(',').map(c=>param(c)+'::text,b.'+ident(c)).join(',')+') as businesses'
      }
      if(field==='pos_sale_items!tenant_sale_items(*)')return '(select json_agg(i) from public.pos_sale_items i where i.business_id=t.business_id and i.sale_id=t.sale_id) pos_sale_items'
      return 't.'+ident(field)
    }).join(',')
    let sql
    if(rpc){
      const params=fields.map(k=>ident(k)+'=>'+param(k==='p_items'?JSON.stringify(data[k]):data[k]))
      sql='select * from '+target+'('+params.join(',')+')'
    }else if(req.method==='GET'||req.method==='HEAD'){
      sql='select '+projection+' from '+target+' t'+join+filter
      if(q.has('order'))sql+=' order by '+q.get('order').split(',').map(o=>{
        const [key,dir]=o.split('.')
        return 't.'+ident(key)+(dir==='desc'?' desc':' asc')
      }).join(',')
      if(q.has('limit'))sql+=' limit '+param(q.get('limit'))
      if(q.has('offset'))sql+=' offset '+param(q.get('offset'))
    }else{
      if(req.method==='POST'){
        sql='insert into '+target+' as t ('+fields.map(ident)+') values ('+fields.map(k=>param(data[k]))+')'
        if(q.has('on_conflict')){
          sql+=' on conflict ('+q.get('on_conflict').split(',').map(ident)+') '
          sql+=req.headers.prefer?.includes('ignore-duplicates')?'do nothing':'do update set '+fields.map(k=>ident(k)+'=excluded.'+ident(k))
        }
      }else if(req.method==='PATCH')sql='update '+target+' t set '+fields.map(k=>ident(k)+'='+param(data[k]))+filter
      else if(req.method==='DELETE')sql='delete from '+target+' t'+filter
      else throw Error('Unsupported method')
      if(q.has('select'))sql+=' returning '+projection
    }
    const {rows}=await db.query(sql,args)
    const single=req.headers.accept?.includes('vnd.pgrst.object')
    if(single&&rows.length!==1)throw Object.assign(Error('Expected one row'),{code:'PGRST116'})
    await db.query('COMMIT')
    res.setHeader('Content-Range','*/'+rows.length)
    const scalar=rpc&&!['consume_google_oauth_state','admin_finance_summary'].includes(table)
    res.end(JSON.stringify(scalar?rows[0]?.[table]:single?rows[0]:rows))
  }catch(e){
    await db.query('ROLLBACK')
    const status=e.code==='42501'?403:e.code==='PGRST116'?406:400
    if(status===400)console.log(req.url.split('?')[0],e.message)
    res.writeHead(status)
    res.end(JSON.stringify({code:e.code,message:e.message}))
  }finally{db.release()}
}
