import {chromium} from 'playwright-core'
import {PDFDocument} from 'pdf-lib'
import mu from 'mupdf'
import {security,openPDF} from './core.js'
import assert from 'node:assert/strict'
const sample=await PDFDocument.create()
sample.addPage().drawText('LocalPDF sample')
sample.addPage().drawText('Second page')
const bytes=await sample.save()
const locked=security(mu,bytes,'sample-secret',true)
assert.throws(()=>openPDF(mu,locked,'wrong'))
const plain=security(mu,locked,'sample-secret',false)
assert.equal((await PDFDocument.load(plain)).getPageCount(),2)
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e.message))
  page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
  page.setDefaultTimeout(12000)
  await page.goto('http://127.0.0.1:8765/')
  await page.locator('nav button').first().waitFor()
  assert.equal(await page.locator('nav button').count(),25)
  await page.locator('nav').getByText('Extract pages',{exact:true}).click()
  await page.locator('#picker').setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:Buffer.from(bytes)})
  await page.locator('canvas').waitFor()
  await page.locator('[name=range]').fill('2')
  await page.locator('#run').click()
  await page.locator('#result a').waitFor()
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await page.context().setOffline(true)
  await page.reload()
  await page.locator('nav button').first().waitFor()
}finally{await browser.close()}
