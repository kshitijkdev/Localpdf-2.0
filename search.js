export function chunks(pages){
  return pages.flatMap((text,i)=>(text.trim().match(/[\s\S]{1,2400}/gu)||[]).map(s=>'Page '+(i+1)+'\n'+s))
}
export function rank(parts,question){
  const words=new Set(question.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])
  const score=s=>[...words].reduce((n,w)=>n+(s.toLowerCase().includes(w)?w.length:0),0)
  return [...parts].sort((a,b)=>score(b)-score(a)).slice(0,3)
}