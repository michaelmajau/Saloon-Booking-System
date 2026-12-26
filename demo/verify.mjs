import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {salons} from './seed.mjs'

const base='http://127.0.0.1:5199'
const day=n=>new Date(Date.now()+10800000+n*86400000).toISOString().slice(0,10)
mkdirSync('screenshots',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({viewport:{width:1440,height:960}})
page.setDefaultTimeout(12000)
await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort())
page.on('pageerror',e=>console.log('page error',e.message))
page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)console.log(r.status(),new URL(r.url()).pathname)})
const shot=name=>page.screenshot({path:'screenshots/'+name+'.png'})
const body=()=>page.locator('body').innerText()
async function login(slug,role){
  await page.goto(base+(role==='client'?'/sign-in':role==='owner'?'/business/login':'/team/login'))
  if(['barber','stylist'].includes(role))await page.locator('[aria-pressed]').filter({hasText:role}).click()
  await page.locator('input[type=email]').fill(role+'@'+slug+'.test')
  await page.locator('input[type=password]').fill('DemoOnly!42')
  await page.locator('button[type=submit]').click()
}
try{
  for(const [i,[name,slug,tag,area,names]] of salons.entries()){
    const other=salons[1-i]
    await login(slug,'owner')
    await page.waitForURL('**/admin/dashboard')
    await page.getByText(name,{exact:true}).first().waitFor()
    await page.waitForLoadState('networkidle')
    const text=await body()
    assert(text.includes(names[0]+' '+tag)&&!text.includes(other[0])&&!text.includes(other[4][0]+' '+other[2]))
    await shot(slug+'-dashboard')
    for(const [route,item] of [['services',tag+' Fade'],['inventory',tag+' Wax'],['customers',names[3]+' '+tag]]){
      await page.goto(base+'/admin/'+route)
      await page.getByText(item,{exact:true}).first().waitFor()
      assert(!(await body()).includes(other[0]))
      assert(!(await body()).includes(other[2]+' Fade'))
      assert(!(await body()).includes(other[2]+' Wax'))
      assert(!(await body()).includes(other[4][3]+' '+other[2]))
      if(route==='services')await shot(slug+'-services')
    }
    await page.locator('button[aria-label="Sign out"]:visible').first().click()
    await page.waitForURL('**/business/login')
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('businessId')),null)
    await page.goBack()
    await page.waitForLoadState('networkidle')
    assert(!(await body()).includes(names[3]+' '+tag))
    console.log('PASS owner, services, inventory, customers, logout/back',slug)
  }
  for(const [i,[name,slug,tag,,names]] of salons.entries()){
    await page.goto(base+'/book/'+slug)
    await page.locator('header .st-name').getByText(name,{exact:true}).or(page.locator('header .st-name').filter({hasText:name})).first().waitFor()
    await page.locator('header .st-name').click()
    const opts=await page.locator('#services h3,#team h3').allTextContents()
    assert.equal(opts.length,5)
    assert.equal(opts.filter(x=>x.includes(tag)).length,5)
    await page.getByRole('button',{name:'Close',exact:true}).click()
    await page.getByRole('button',{name:'Appointments',exact:true}).click()
    await page.locator('dialog fieldset button').first().click()
    await page.locator('dialog fieldset button').first().click()
    await page.locator('input[type=date]').fill(day(1))
    const choices=page.locator('dialog button').filter({hasText:/^\d\d:\d\d$/})
    await choices.first().waitFor()
    const slots=await choices.allTextContents()
    assert.equal(slots[0],i?'10:00':'09:00')
    assert(!slots.includes('12:00'))
    await shot(slug+'-booking')
    await page.getByRole('button',{name:'Close',exact:true}).click()
    await page.locator('header .st-name').click()
    await page.getByRole('link',{name:'Sign In'}).click()
    await page.waitForURL('**/sign-in')
    await login(slug,'client')
    await page.waitForURL('**/dashboard')
    await page.waitForLoadState('networkidle')
    assert((await body()).includes(names[3]))
    await shot(slug+'-customer')
    const form=page.locator('#book-appointment')
    await form.getByRole('button').filter({hasText:tag+' Fade'}).first().click()
    const initialAvailability=page.waitForResponse(r=>r.url().includes('/customer/availability?'))
    await form.getByRole('button').filter({hasText:names[1]+' '+tag}).first().click()
    await page.waitForLoadState('networkidle')
    assert.equal((await initialAvailability).status(),200)
    const response=page.waitForResponse(r=>r.url().includes('/customer/availability?')&&r.url().includes(day(3)))
    await page.locator('#booking-date').fill(day(3))
    const {slots:available}=await (await response).json()
    await form.getByRole('button',{name:available[0],exact:true}).click()
    await form.getByRole('button',{name:/Confirm appointment/}).click()
    await form.getByText('Your appointment has been confirmed.').waitFor()
    await shot(slug+'-confirmed')
    console.log('PASS browser booking confirmation',slug)
    await page.getByRole('button',{name:'Sign out'}).click()
    await page.waitForURL('**/sign-in')
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('bookingSlug')),null)
    for(const [j,role] of ['barber','stylist'].entries()){
      await login(slug,role)
      await page.waitForURL('**/staff/'+(j?'dashboard':'barber'))
      await page.getByRole('button',{name:'Sign out'}).waitFor()
      if(!j) await page.getByText('Next appointment',{exact:true}).first().waitFor()
      if(j){
        await page.getByLabel('Next day').click()
        await page.getByText(names[4]+' '+tag,{exact:true}).first().waitFor()
      }
      await page.waitForLoadState('networkidle')
      assert(!(await body()).includes(salons[1-i][0]))
      assert((await body()).length>100)
      await shot(slug+'-'+role)
      await page.getByRole('button',{name:'Sign out'}).click()
      await page.waitForURL('**/team/login')
    }
    console.log('PASS public availability, customer, barber, stylist',slug)
  }
} catch(e){
  console.log(page.url(),(await body()).slice(0,650))
  await page.screenshot({path:'node_modules/failure.png'})
  throw e
} finally {await browser.close()}
