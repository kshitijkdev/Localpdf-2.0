export const $=s=>document.querySelector(s)
export const groups={
  Organize:['Merge PDF','Split PDF','Organize pages','Extract pages','Remove pages','Rotate PDF','Crop PDF'],
  Convert:['Images to PDF','PDF to images','PDF to text','PDF to Markdown','Text to PDF'],
  Edit:['Add text or image','Highlight','Watermark','Page numbers','Draw & sign'],
  Privacy:['Compress PDF','Protect PDF','Unlock PDF','Remove metadata','Redact PDF'],
  'Local AI':['Summarize','Chat with PDF','Smart rename']
}
export function button(label,action,parent){
  const b=document.createElement('button')
  b.type='button'; b.textContent=label; b.onclick=action; parent.append(b)
  return b
}
export function sidebar(select){
  $('#menu').onclick=()=>document.body.classList.toggle('open')
  $('#theme').onclick=()=>document.body.classList.toggle('light')
  function list(){
    const nav=$('nav')
    nav.replaceChildren()
    for(const [category,names] of Object.entries(groups)){
      const matches=names.filter(n=>n.toLowerCase().includes($('#search').value.toLowerCase()))
      if(!matches.length)continue
      const h=document.createElement('h2')
      h.textContent=category; nav.append(h)
      for(const name of matches){
        const b=button(name,()=>{
          document.body.classList.remove('open')
          $('#category').textContent=category
          $('h1').textContent=name
          select(name)
          list()
          window.scrollTo(0,0)
        },nav)
        b.classList.toggle('active',name===$('h1').textContent)
      }
    }
    if(!nav.children.length)nav.textContent='No matching tools'
  }
  $('#search').oninput=list
  list(); $('nav button').click()
}