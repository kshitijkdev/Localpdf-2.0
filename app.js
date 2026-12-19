import {$,sidebar,button,groups} from './ui.js'
import {mu,openPDF,render,paint,visual,processPDF} from './engine.js'
let name,files=[],doc,page=0,marks=[],future=[],base,version=0,job,url
const canvas=$('canvas'),picker=$('#picker'),status=$('#status'),result=$('#result')
const ai=()=>groups['Local AI'].includes(name)
const size=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB'
function reset(){
  job?.abort()
  if(url)URL.revokeObjectURL(url)
  result.replaceChildren();status.textContent=''
}
function input(label,key,values,initial=''){
  const l=document.createElement('label')
  l.textContent=label
  const el=document.createElement(Array.isArray(values)?'select':'input')
  el.name=key
  if(Array.isArray(values)){
    for(const v of values)el.add(new Option(v,v))
  }else{
    el.type=values;el.value=initial
    el.required=!['parts','range','stamp','text'].includes(key)
    if(key==='stamp')el.accept='image/jpeg,image/png'
    if(key==='text'&&name==='Watermark')el.required=true
    if(name==='Remove pages')el.required=true
  }
  l.append(el);$('#settings').append(l)
  return el
}
function select(next){
  reset()
  name=next;marks=[];future=[];page=0
  const accept=name==='Images to PDF'?'image/png,image/jpeg':name==='Text to PDF'?'.txt,.md':'.pdf'
  if(picker.accept!==accept)files=[]
  picker.accept=accept;picker.multiple=['Merge PDF','Images to PDF'].includes(name)
  if(!picker.multiple)files=files.slice(0,1)
  $('#settings').replaceChildren()
  $('#run').textContent=name
  let hint=picker.multiple?'Add files in the order you want. Use the arrows to rearrange them.':'Select a file to start. Your document stays on this device.'
  if(['Extract pages','Remove pages','Organize pages','Rotate PDF','PDF to images'].includes(name))
    input('Pages in order · e.g. 3, 1-2'+(name==='Remove pages'?'':' · blank for all'),'range','text')
  if(name==='Split PDF')input('Groups separated by ; e.g. 1-3;4-6 · blank for one file per page','parts','text')
  if(name==='Rotate PDF')input('Clockwise degrees','angle',['90','180','270'])
  if(name==='Crop PDF'){
    input('Inset on each edge (points)','margin','number','24')
    hint='Cropping hides edges. Use Redact PDF to permanently remove information.'
  }
  if(name==='PDF to images')input('Format','format',['PNG','JPG'])
  if(name==='Compress PDF'){
    input('Quality','quality',['Balanced','Smaller'])
    hint='Best for scans. Rebuilds pages as JPEG images, losing selectable text, links and forms.'
  }
  if(name==='Remove metadata')hint='Removes document properties and document/page XMP. Embedded files and other hidden data may remain.'
  if(name==='Watermark')input('Watermark text','text','text','DRAFT')
  if(['Protect PDF','Unlock PDF'].includes(name))input(name==='Protect PDF'?'New password':'Current password','password','password')
  if(visual.includes(name)){
    hint='Drag on the preview. Export flattens every page to an image.'
    if(name==='Draw & sign')hint+=' A drawn signature is a visual mark only.'
    if(name==='Redact PDF')hint+=' Cover sensitive areas completely and review before sharing.'
    if(name==='Add text or image'){
      hint='Click the page to place text or an image. Export flattens pages.'
      input('Text','text','text');input('Image override (optional)','stamp','file')
    }
    if(['Draw & sign','Add text or image'].includes(name))input('Ink','color','color','#162443')
  }
  if(ai()){
    hint='Requires a downloaded local Ollama model. Only selectable text is supported.'
    input('Installed local model','model','text','llama3')
    if(name==='Chat with PDF')input('Ask a question','question','text')
    if(name==='Summarize')input('Style','style',['Short','Detailed','Bullet points'])
  }
  $('#hint').textContent=hint
  refresh()
}
function draw(){
  if(!base)return
  canvas.width=base.width;canvas.height=base.height
  canvas.getContext('2d').drawImage(base,0,0)
  paint(canvas,marks,page)
  $('#undo').disabled=!marks.length;$('#redo').disabled=!future.length
}
async function preview(){
  const id=++version
  $('#preview').hidden=true;base=null
  if(!doc)return
  const count=doc.countPages()
  $('#counter').textContent=(page+1)+' / '+count
  $('#prev').disabled=page===0;$('#next').disabled=page>=count-1
  $('#undo').hidden=$('#redo').hidden=!visual.includes(name)
  try{
    const {c}=await render(doc,page,1.4)
    if(id!==version)return
    base=c;draw();$('#preview').hidden=false
  }catch(e){status.textContent=e.message}
}
async function refresh(){
  const id=++version
  doc?.destroy();doc=null;page=0;marks=[];future=[]
  $('#preview').hidden=true;$('#queue').replaceChildren()
  files.forEach((file,i)=>{
    const row=document.createElement('div'),label=document.createElement('span')
    row.className='row';label.textContent=file.name+' · '+size(file.size);row.append(label)
    function move(j){reset();[files[i],files[j]]=[files[j],files[i]];refresh()}
    if(i)button('↑',()=>move(i-1),row)
    if(i<files.length-1)button('↓',()=>move(i+1),row)
    button('Remove',()=>{reset();files.splice(i,1);refresh()},row)
    $('#queue').append(row)
  })
  if(!files.length||picker.accept!=='.pdf'||name==='Unlock PDF')return
  try{
    const bytes=new Uint8Array(await files[0].arrayBuffer())
    if(id!==version)return
    doc=openPDF(mu,bytes)
    if(name==='Organize pages'){
      const field=$('[name=range]')
      const order=Array.from({length:doc.countPages()},(_,i)=>i+1)
      field.value=order.join(', ')
      const row=document.createElement('div');row.className='bar'
      for(const d of [-1,1])button(d<0?'Move earlier':'Move later',()=>{
        if(!order.includes(page+1))return
        const i=order.indexOf(page+1),j=i+d
        if(j<0||j>=order.length)return
        ;[order[i],order[j]]=[order[j],order[i]]
        field.value=order.join(', ')
      },row)
      $('#queue').append(row)
    }
    await preview()
  }catch(e){status.textContent=e.message}
}
function add(list){
  if(!list.length)return
  if(!picker.multiple&&list.length>1){status.textContent='Choose one file for this tool.';return}
  reset();files=picker.multiple?files.concat([...list]):[list[0]];refresh()
}
picker.onchange=()=>{add(picker.files);picker.value=''}
$('#drop').ondragover=e=>e.preventDefault()
$('#drop').ondrop=e=>{e.preventDefault();if(!job)add(e.dataTransfer.files)}
$('#prev').onclick=()=>{page--;preview()}
$('#next').onclick=()=>{page++;preview()}
$('#undo').onclick=()=>{if(marks.length)future.push(marks.pop());draw()}
$('#redo').onclick=()=>{if(future.length)marks.push(future.pop());draw()}
const point=e=>[e.offsetX/canvas.clientWidth,e.offsetY/canvas.clientHeight].map(v=>Math.max(0,Math.min(1,v)))
canvas.onpointerdown=async e=>{
  if(job||!visual.includes(name)||!e.isPrimary)return
  const o=Object.fromEntries(new FormData($('form')))
  const m={kind:name,page,points:[point(e)],color:o.color,text:o.text}
  if(name==='Add text or image'){
    if(o.stamp.size){
      const id=version
      try{m.image=await createImageBitmap(o.stamp)}catch{status.textContent='Choose a valid image.';return}
      if(id!==version)return
    }else if(!o.text){status.textContent='Enter text or choose an image first.';return}
  }else canvas.setPointerCapture(e.pointerId)
  marks.push(m);future=[];draw()
}
canvas.onpointermove=e=>{
  if(canvas.hasPointerCapture(e.pointerId)&&marks.length){marks.at(-1).points.push(point(e));draw()}
}
canvas.onpointerup=e=>{
  if(canvas.hasPointerCapture(e.pointerId)&&marks.length){
    const m=marks.at(-1);m.points.push(point(e))
    if(m.kind!=='Draw & sign'&&m.points[0].some((v,i)=>Math.abs(v-m.points.at(-1)[i])<.002))marks.pop()
    draw()
  }
}
$('#cancel').onclick=()=>job?.abort()
$('form').onsubmit=async e=>{
  e.preventDefault()
  if(job)return
  reset()
  if(!files.length){status.textContent='Select a file first.';return}
  const opts=Object.fromEntries(new FormData(e.target))
  job=new AbortController()
  const {signal}=job
  function busy(on){
    $('fieldset').disabled=on;$('#cancel').hidden=!on
    $('aside').inert=on
  }
  busy(true)
  const tick=async msg=>{
    status.textContent=msg
    await new Promise(resolve=>setTimeout(resolve,0))
    signal.throwIfAborted()
  }
  try{
    await tick('Processing…')
    const args={name,files,doc,opts,marks,tick,signal}
    const [data,ext,suggested]=ai()?await (await import('./ai.js')).assist(args):await processPDF(args)
    signal.throwIfAborted()
    const blob=new Blob([data],{type:ext==='pdf'?'application/pdf':'application/octet-stream'})
    url=URL.createObjectURL(blob)
    const a=document.createElement('a')
    a.download=suggested||files[0].name.replace(/\.[^.]+$/,'')+'-'+name.toLowerCase().replace(/\W+/g,'-')+'.'+ext
    a.href=url;a.textContent='Download '+ext.toUpperCase()
    result.append(a)
    if(ext==='pdf'&&name!=='Protect PDF')button('Use result',()=>{
      const f=new File([blob],a.download,{type:blob.type})
      select('Extract pages');files=[f];refresh()
    },result)
    if(ai())result.append(document.createTextNode('\n'+(suggested||data)))
    status.textContent=size(files.reduce((v,f)=>v+f.size,0))+' → '+size(blob.size)+' · '+a.download
  }catch(err){status.textContent=signal.aborted?'Cancelled':err.message}
  finally{job=null;busy(false)}
}
sidebar(select)

if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{
  status.textContent='Offline installation unavailable. Keep this tab open.'
})
