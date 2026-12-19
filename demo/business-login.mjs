import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const base = 'http://127.0.0.1:5199'
const browser = await chromium.launch({channel:'chrome',headless:true})
const page = await browser.newPage()
page.setDefaultTimeout(10000)
await page.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort())
const owner = 'owner@bookify-studio.test'
async function login(email,password='DemoOnly!42') {
  await page.fill('input[type=email]',email)
  await page.fill('input[type=password]',password)
  await page.click('button[type=submit]')
}
try {
  for (const width of [1440,390]) {
    await page.setViewportSize({width,height:850})
    await page.goto(base)
    if (width < 500) await page.click('.menu-button')
    await page.click(width < 500 ? '.mobile-menu a[href="/business/login"]' : '.login-link')
    await page.waitForURL(base+'/business/login')
    await page.getByText('Welcome back').waitFor()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
  }
  await page.click('[aria-label="Show password"]')
  assert.equal(await page.locator('#business-password').getAttribute('type'),'text')
  await page.click('[aria-label="Hide password"]')
  await login(owner,'wrong')
  await page.getByText('Incorrect email or password.').waitFor()
  for (const role of ['client','barber']) {
    await page.reload()
    await login(role+'@bookify-studio.test')
    await page.getByText(/active owner or administrator/).waitFor()
    await page.goto(base+'/admin/reports')
    await page.waitForURL(base+'/business/login')
  }
  console.log('PASS desktop/mobile navigation, password toggle, incorrect password, customer and staff rejection')
  await page.setViewportSize({width:1440,height:900})
  // Simulate a second membership in the picker only. Dashboard requests still use real tenant checks.
  await page.route('**/api/businesses/me',async route=>{
    const response=await route.fetch()
    const {memberships}=await response.json()
    memberships.push({...memberships[0],role:'admin',business_id:'second',businesses:{business_name:'Second salon',slug:'second',status:'active'}})
    await route.fulfill({response,json:{memberships}})
  })
  await page.check('[name=remember]')
  await login(owner)
  await page.getByRole('button',{name:/Second salon/}).waitFor()
  await page.getByRole('button',{name:/Bookify Studio/}).click()
  await page.locator('a[href="/book/bookify-studio"]').first().waitFor()
  await page.reload()
  await page.locator('a[href="/book/bookify-studio"]').first().waitFor()
  assert(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.endsWith('-auth-token'))))
  await page.click('button[aria-label="Sign out"]:visible')
  await page.waitForURL(base+'/business/login')
  assert(await page.evaluate(()=>![...Object.keys(localStorage),...Object.keys(sessionStorage)].some(k=>k.endsWith('-auth-token')||k==='businessId')))
  console.log('PASS picker, remembered login, refresh, logout storage')
  await page.unroute('**/api/businesses/me')
  await page.route('**/auth/v1/recover*',route=>route.fulfill({json:{}}))
  await page.getByText('Forgot password?').click()
  await page.fill('#forgot-email',owner)
  const request=page.waitForRequest('**/auth/v1/recover*')
  await page.click('button[type=submit]')
  assert.equal(new URL((await request).url()).searchParams.get('redirect_to'),base+'/reset-password?from=business')
  await page.getByText(/reset link is on its way/).waitFor()
  await page.goto(base+'/reset-password?from=business#error=access_denied&error_code=otp_expired')
  await page.getByText(/expired or has already/).waitFor()
  await page.goto(base+'/business/login')
  await login(owner)
  await page.locator('a[href="/book/bookify-studio"]').first().waitFor()
  await page.reload()
  await page.locator('a[href="/book/bookify-studio"]').first().waitFor()
  assert(await page.evaluate(()=>Object.keys(sessionStorage).some(k=>k.endsWith('-auth-token'))&&!Object.keys(localStorage).some(k=>k.endsWith('-auth-token'))))
  // The local auth adapter accepts an authenticated user update without changing the fixture password.
  await page.goto(base+'/reset-password?from=business')
  await page.locator('input[type=password]').first().fill('Replacement42!')
  await page.locator('input[type=password]').last().fill('Replacement42!')
  await page.click('button[type=submit]')
  await page.locator('a[href="/business/login"]').first().waitFor()
  console.log('PASS temporary login refresh, recovery request, expired link and reset return path')
} finally {
  await browser.close()
}
