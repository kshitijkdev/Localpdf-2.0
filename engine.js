import mu from './mu/mupdf.js'
import {zipSync} from './zip.js'
import {pages,openPDF,security} from './core.js'
export {mu,openPDF}
const pdf=()=>window.PDFLib.PDFDocument
export async function render(doc,i,scale=1.5){
  const p=doc.loadPage(i)
  try{
    const [x,y,r,b]=p.getBounds(), w=r-x,h=b-y
    scale=Math.min(scale,4096/Math.max(w,h))
    const pix=p.toPixmap(mu.Matrix.scale(scale,scale),mu.ColorSpace.DeviceRGB,false)
    const c=document.createElement('canvas')
    c.width=pix.getWidth(); c.height=pix.getHeight()
    const png=pix.asPNG().slice()
    pix.destroy()
    const bitmap=await createImageBitmap(new Blob([png],{type:'image/png'}))
    c.getContext('2d').drawImage(bitmap,0,0)
    bitmap.close()
    return {c,w,h}
  }finally{p.destroy()}
}
export function extract(doc){
  return Array.from({length:doc.countPages()},(_,i)=>{
    const p=doc.loadPage(i), t=p.toStructuredText()
    try{return t.asText()}finally{t.destroy();p.destroy()}
  })
}
export function paint(c,marks,i){
  const ctx=c.getContext('2d'), W=c.width,H=c.height
  for(const m of marks.filter(m=>m.page===i)){
    const [[a,b],[x,y]]= [m.points[0],m.points.at(-1)]
    ctx.save()
    ctx.fillStyle=m.color
    if(m.kind==='Draw & sign'){
      ctx.strokeStyle=m.color;ctx.lineWidth=W*.003;ctx.lineCap='round';ctx.beginPath()
      for(const [u,v] of m.points)ctx.lineTo(u*W,v*H)
      ctx.stroke()
    }else if(m.kind==='Add text or image'){
      if(m.image)ctx.drawImage(m.image,a*W,b*H,W*.25,W*.25*m.image.height/m.image.width)
      else{ctx.font=W*.03+'px sans-serif';ctx.textBaseline='top';ctx.fillText(m.text,a*W,b*H)}
    }else{
      ctx.fillStyle=m.kind==='Redact PDF'?'#000':'rgba(255,211,0,.42)'
      const l=Math.floor(Math.min(a,x)*W),t=Math.floor(Math.min(b,y)*H)
      ctx.fillRect(l,t,Math.ceil(Math.max(a,x)*W)-l,Math.ceil(Math.max(b,y)*H)-t)
    }
    ctx.restore()
  }
}
async function encode(c,jpeg,q=.83){
  const blob=await new Promise(resolve=>c.toBlob(resolve,jpeg?'image/jpeg':'image/png',q))
  if(!blob)throw Error('Image too large')
  return new Uint8Array(await blob.arrayBuffer())
}
async function addImage(out,bytes,jpeg,w,h){
  const image=await (jpeg?out.embedJpg(bytes):out.embedPng(bytes))
  out.addPage([w,h]).drawImage(image,{x:0,y:0,width:w,height:h})
}
export const visual=['Add text or image','Draw & sign','Highlight','Redact PDF']
export async function processPDF({name,files,doc,opts:o,marks,tick}){
  const out=await pdf().create(), first=files[0], pack={}
  const done=async()=>[await out.save(),'pdf']
  if(name==='Protect PDF'||name==='Unlock PDF')
    return [security(mu,new Uint8Array(await first.arrayBuffer()),o.password,name==='Protect PDF'),'pdf']
  if(name==='Images to PDF'){
    for(const file of files){
      await tick(file.name)
      const img=await createImageBitmap(file),c=document.createElement('canvas')
      c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);img.close()
      const k=Math.min(595/c.width,842/c.height)
      await addImage(out,await encode(c,false),false,c.width*k,c.height*k)
    }
    return done()
  }
  if(name==='Text to PDF'){
    const lines=[]
    const text=await first.text()
    if(!text.trim())throw Error('This file is empty.')
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.font='24px sans-serif'
    for(const line of text.split(/\r?\n/)){
      let row=''
      for(const ch of line){
        if(ctx.measureText(row+ch).width>1030){lines.push(row);row=''}
        row+=ch
      }
      lines.push(row)
    }
    for(let j=0;j<lines.length;j+=42){
      await tick('Typesetting text')
      const c=document.createElement('canvas');c.width=1190;c.height=1684
      const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height)
      g.fillStyle='black';g.font='24px sans-serif'
      lines.slice(j,j+42).forEach((l,i)=>g.fillText(l,80,100+i*36))
      await addImage(out,await encode(c,false),false,595,842)
    }
    return done()
  }
  if(name==='Merge PDF'){
    if(files.length<2)throw Error('Choose at least two PDFs.')
    for(const f of files){
      await tick(f.name)
      const d=await pdf().load(await f.arrayBuffer())
      for(const p of await out.copyPages(d,d.getPageIndices()))out.addPage(p)
    }
    return done()
  }
  if(!doc)throw Error('Select a readable PDF.')
  const n=doc.countPages(),ids=pages(o.range||'',n)
  if(name==='PDF to text'||name==='PDF to Markdown'){
    const md=name.endsWith('Markdown'),text=extract(doc)
    if(!text.join('').trim())throw Error('No selectable text. OCR is unavailable.')
    return [text.map((s,i)=>md?'## Page '+(i+1)+'\n\n'+s:s).join('\n\n'),md?'md':'txt']
  }
  if(name==='PDF to images'||name==='Compress PDF'||visual.includes(name)){
    if(visual.includes(name)&&!marks.length)throw Error('Mark the preview first.')
    const compress=name==='Compress PDF',small=o.quality==='Smaller'
    for(const i of ids){
      await tick('Page '+(i+1)+' of '+n)
      const {c,w,h}=await render(doc,i,compress?(small?1:1.5):2)
      paint(c,marks,i)
      const jpeg=compress||o.format==='JPG'
      const data=await encode(c,jpeg,small?.52:.8)
      if(name==='PDF to images'){
        const ext=jpeg?'jpg':'png'
        if(ids.length===1)return [data,ext]
        pack['page-'+(i+1)+'.'+ext]=data
      }else await addImage(out,data,jpeg,w,h)
    }
    if(name==='PDF to images')return [zipSync(pack,{level:0}),'zip']
    const result=await done()
    if(compress&&result[0].length>=first.size)throw Error('No size reduction. Keep the original or try Smaller.')
    return result
  }
  const src=await pdf().load(await first.arrayBuffer(),{updateMetadata:false})
  if(name==='Split PDF'){
    const sets=o.parts.trim()?o.parts.split(';').map(r=>pages(r,n)):ids.map(i=>[i])
    for(const [i,set] of sets.entries()){
      await tick('Part '+(i+1)+' of '+sets.length)
      const d=await pdf().create()
      for(const p of await d.copyPages(src,set))d.addPage(p)
      pack['part-'+(i+1)+'.pdf']=await d.save()
    }
    return [zipSync(pack),'zip']
  }
  if(['Extract pages','Organize pages','Remove pages'].includes(name)){
    const order=name==='Remove pages'?src.getPageIndices().filter(i=>!ids.includes(i)):ids
    if(!order.length)throw Error('Keep at least one page.')
    for(const p of await out.copyPages(src,order))out.addPage(p)
    return done()
  }
  if(name==='Remove metadata'){
    const key=PDFLib.PDFName.of('Metadata')
    src.catalog.delete(key)
    for(const p of src.getPages())p.node.delete(key)
    delete src.context.trailerInfo.Info
    const tmp=openPDF(mu,await src.save())
    try{
      const buf=tmp.saveToBuffer('garbage=4,compress')
      const bytes=buf.asUint8Array().slice();buf.destroy()
      return [bytes,'pdf']
    }finally{tmp.destroy()}
  }
  for(const i of ids){
    const p=src.getPage(i),{width:w,height:h,x,y}=p.getCropBox()
    if(name==='Rotate PDF')p.setRotation(PDFLib.degrees((p.getRotation().angle+Number(o.angle))%360))
    else if(name==='Crop PDF'){
      const m=Number(o.margin)
      if(!(m>0&&m*2<Math.min(w,h)))throw Error('Choose a smaller positive margin.')
      p.setCropBox(x+m,y+m,w-2*m,h-2*m)
    }else if(name==='Watermark'||name==='Page numbers'){
      const mark=name==='Watermark',text=mark?o.text:String(i+1)
      const font=await src.embedFont(PDFLib.StandardFonts.Helvetica)
      const size=Math.min(mark?40:12,w*.85/font.widthOfTextAtSize(text,1))
      p.drawText(text,{font,size,x:x+(w-font.widthOfTextAtSize(text,size))/2,y:y+(mark?h/2:18),opacity:mark?.35:1})
    }else throw Error('Unknown operation')
  }
  return [await src.save(),'pdf']
}