import {mkdirSync,cpSync,existsSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
const copy=(from,to=from)=>cpSync(from,'dist/'+to,{recursive:true})
for(const path of ['index.html','icon.svg','style.css','core.js','engine.js','app.js','ui.js','ai.js','search.js','manifest.webmanifest','sw.js'])
  if(existsSync(path))copy(path)
copy('node_modules/mupdf/dist','mu')
copy('node_modules/pdf-lib/dist/pdf-lib.min.js','pdf-lib.min.js')
copy('node_modules/fflate/esm/browser.js','zip.js')
copy('node_modules/@fontsource/outfit/files/outfit-latin-400-normal.woff2','outfit.woff2')
