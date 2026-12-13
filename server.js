import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { status,generate } from './ai.js'

export function studio() {
  let busy=false
  return createServer(async(req,res)=>{
    const host='127.0.0.1:'+req.socket.localPort
    const respond=(code,body,type='application/json')=>{
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff',
        'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'"})
      res.end(type==='application/json'?JSON.stringify(body):body)
    }
    if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host))
      return respond(403,{error:'Local requests only.'})
    const route=req.url
    if (req.method==='POST' && route==='/generate') {
      if (req.headers['content-type']!=='application/json' || req.headers.origin!=='http://'+host)
        return respond(403,{error:'Use the local studio.'})
      if (busy) return respond(429,{error:'A drawing is already being generated.'})
      busy=true
      const cancel=new AbortController()
      res.on('close',()=>cancel.abort())
      try {
        let body=''
        req.setEncoding('utf8')
        for await (const part of req) {
          body+=part
          if(body.length>4096) return respond(413,{error:'Prompt is too long.'})
        }
        const strokes=await generate(JSON.parse(body).prompt,fetch,cancel.signal)
        return respond(200,{strokes})
      } catch(e) {
        return respond(400,{error:e.message==='fetch failed'?'Start Ollama locally, then try again.':e.message})
      } finally {busy=false}
    }
    if(req.method==='GET' && route==='/status') return respond(200,await status())
    const types={'/':'text/html','/style.css':'text/css','/app.js':'text/javascript',
      '/motion.js':'text/javascript','/art.js':'text/javascript','/serial.js':'text/javascript',
      '/guide':'text/plain','/firmware':'text/plain'}
    if(req.method!=='GET' || !Object.hasOwn(types,route)) return respond(404,{error:'Unknown route.'})
    const file=({'/':'public/index.html','/guide':'README.md','/firmware':'firmware/StringDraw/StringDraw.ino'})[route] || 'public'+route
    try { respond(200,await readFile(new URL(file,import.meta.url)),types[route]) }
    catch {respond(404,{error:'File unavailable.'})}
  })
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const port=Number(process.env.PORT||4178), url='http://127.0.0.1:'+port
  function open() {
    if(process.platform==='win32' && process.argv.includes('--open'))
      spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true})
  }
  studio().on('error',async e=>{
    if(e.code==='EADDRINUSE' && process.argv.includes('--open')) {
      const check=await fetch(url+'/status').then(r=>r.json()).catch(()=>null)
      if(typeof check?.installed==='boolean') return open()
    }
    console.error(e.message)
    process.exitCode=1
  }).listen(port,'127.0.0.1',()=>{console.log('String Draw is running at '+url+'   •   Ctrl+C to stop');open()})
}
