export function pages(value, count) {
  const all = Array.from({length:count}, (_,i)=>i)
  if (!value.trim()) return all
  return value.split(',').flatMap(part=>{
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    if (!m || +m[1]<1 || +(m[2]??m[1])>count || +(m[2]??m[1])<+m[1])
      throw Error('Use page numbers or ranges within this document, e.g. 1, 3-5.')
    return all.slice(+m[1]-1, +(m[2]??m[1]))
  })
}

export function openPDF(mu, bytes, password='') {
  const doc = mu.Document.openDocument(bytes, 'application/pdf')
  if (doc.needsPassword() && (!password || !doc.authenticatePassword(password))) {
    doc.destroy()
    throw Error('Password required or incorrect. Use Unlock PDF with the correct password.')
  }
  return doc
}

export function security(mu, bytes, password, protect) {
  if (!password || /[,=\x00-\x1f]/.test(password) || new TextEncoder().encode(password).length>100)
    throw Error('Enter 1–100 bytes without commas, equals signs or control characters.')
  const doc = openPDF(mu, bytes, protect?'':password)
  try {
    if (!protect && !doc.needsPassword()) throw Error('This PDF does not require a password.')
    const options = protect ? 'encrypt=aes-256,user-password='+password+',owner-password='+crypto.randomUUID() : 'encrypt=none,garbage=4'
    const buffer = doc.saveToBuffer(options)
    const result = buffer.asUint8Array().slice()
    buffer.destroy()
    const check = mu.Document.openDocument(result,'application/pdf')
    try {
      if (Boolean(check.needsPassword())!==protect || (protect && !check.authenticatePassword(password)) || check.countPages()!==doc.countPages())
        throw Error('Password verification failed. No output produced.')
      return result
    } finally { check.destroy() }
  } finally { doc.destroy() }
}
