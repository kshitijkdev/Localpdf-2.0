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
  const report=await page.evaluate(async()=>{
    const {processPDF,mu,openPDF,render,extract}=await import('./engine.js')
    const {assist}=await import('./ai.js')
    const {groups}=await import('./ui.js')
    // The file input resets after selection. Generate a fresh two-page fixture.
    const source=await PDFLib.PDFDocument.create()
    source.setTitle('Private title')
    source.addPage().drawText('Private text',{x:30,y:760})
    source.addPage().drawText('Second')
    const bytes=await source.save()
    const doc=openPDF(mu,bytes)
    const pdf=new File([bytes],'test.pdf')
    const {c}=await render(doc,0)
    const photo=new File([await new Promise(resolve=>c.toBlob(resolve))],'a.png')
    const tick=async()=>{}
    let locked
    const checked=[]
    for(const name of Object.values(groups).flat()){
      console.log('Checking '+name)
      let files=[pdf]
      const opts={angle:'90',text:'DRAFT',margin:'15',parts:'',format:'PNG',password:'sample',color:'#111111',model:'test',question:'Private',style:'Short'}
      if(name==='Merge PDF')files.push(pdf)
      if(name==='Images to PDF')files=[photo]
      if(name==='Text to PDF')files=[new File(['Hello world'],'test.txt')]
      if(name==='Remove pages'||name==='Extract pages')opts.range='1'
      if(name==='Organize pages')opts.range='2,1'
      if(name==='Unlock PDF')files=[new File([locked],'locked.pdf')]
      const marks=[{page:0,points:[[0,0],[.9,.5]],kind:name,text:'Hello',color:'#111111'}]
      const args={files,name,marks,opts,doc,tick,signal:new AbortController().signal}
      try{
        if(groups['Local AI'].includes(name)){
          const previous=window.fetch
          window.fetch=async()=>Response.json({message:{content:'Mock answer'}})
          try{if(!(await assist(args))[0])throw Error('Empty AI response')}finally{window.fetch=previous}
        }else{
          const [data,ext]=await processPDF(args)
          if(!data.length)throw Error('Empty output')
          if(name==='Protect PDF')locked=data
          if(ext==='pdf'&&name!=='Protect PDF'){
            const read=openPDF(mu,data)
            if(!read.countPages())throw Error('No pages')
            if(name==='Remove metadata'&&(await PDFLib.PDFDocument.load(data)).getTitle())throw Error('Title retained')
            if(name==='Redact PDF'&&extract(read).join('').includes('Private text'))throw Error('Text retained')
            read.destroy()
          }
        }
      }catch(e){
        if(name!=='Compress PDF'||!e.message.startsWith('No size reduction'))throw Error(name+' '+e.message)
      }
      checked.push(name)
    }
    doc.destroy()
    return checked
  })
  assert.equal(report.length,25)
  console.log(report)
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await page.context().setOffline(true)
  await page.reload()
  await page.locator('nav button').first().waitFor()
}finally{await browser.close()}
