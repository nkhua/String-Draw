import {defaults,geometry,workspace,anchors,corners,plan,sample,demand,center,tray,reach,scaledSetup,projectConfig} from './motion.js'
import {examples} from './art.js'
import {wireControls} from './serial.js'
const $=id=>document.getElementById(id)
const icons={
  sliders:'M3 6h6m4 0h8M3 18h10m4 0h4M9 3v6h4V3ZM13 15v6h4v-6Z',
  usb:'M12 22V3m-3 3 3-4 3 4M5 9v4l7 4 7-4V9M3 8h4V5H3Zm14 0h4V5h-4Z',
  pen:'m4 16 12-12 4 4L8 20l-5 1Zm9-9 4 4',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  undo:'M9 5 3 11l6 6M3 11h12a6 6 0 0 1 6 6',
  play:'M6 3 20 12 6 21Z',pause:'M7 4h3v16H7Zm8 0h3v16h-3Z',
  reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
  spark:'M10 4q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9ZM19 1v7m-3.5-3.5h7M20 17v4m-2-2h4',
  pulse:'M2 12h5l3-9 4 18 3-9h5'
}
const icon=k=>`<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="${['play','pause'].includes(k)?'currentColor':'none'}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon)))
let config={...defaults}, drawing={name:'Bloom',strokes:examples.Bloom}, job
let time=0,playing=false,last=0, editing=false, draft=null, toastTimer, live
const rig=$('rig')
let zoomed=false
$('zoom').onclick=()=>{zoomed=!zoomed;stage()}
const fmt=n=>n.toFixed(1)
const sizeLabel=c=>{
  const {side,limit,fits}=reach(c)
  const {length,neutral}=geometry(c)
  return `${fits?'Within estimate':'Preview only'} · ${fmt(side)} mm square, ${fmt(limit)} mm limit. At neutral, each string spans ${fmt(length)} mm and arm A points ${fmt(-neutral*180/Math.PI)}° above horizontal. Mirror the other arms.`
}
const pathData=paths=>paths.map(path=>'M'+path.map(p=>p.map(n=>n===null?'':n.toFixed(4)).join(',')).join('L')).join('')
const clock=s=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')
function toast(message){
  clearTimeout(toastTimer)
  $('toast').textContent=message
  $('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,6000)
}
function stage(){
  const {width:w,height:h}=tray
  const box=workspace(config), r=2.15
  const {limit,fits,side}=reach(config)
  const vw=Math.max(w+24,config.width+2*config.arm+14), vh=Math.max(h+24,config.height+2*config.arm+14)
  const width=zoomed?side*1.35:vw,height=zoomed?side*1.35:vh
  rig.setAttribute('viewBox',[(w-width)/2,(h-height)/2,width,height].join(' '))
  $('zoom').textContent=zoomed?'Box':'Zoom'
  const shafts=anchors(config)
  const line=`stroke-linejoin="round" stroke-linecap="round" fill="none" stroke-width="${Math.min(.26*r,side/(zoomed?230:95))}"`
  rig.innerHTML=`
    <defs>
      <pattern id="grid" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5V0H5" fill="none" stroke="#dfe4dd" stroke-width=".16"/></pattern>
      <linearGradient id="chrome" x2=".3" y2="1"><stop stop-color="#f6f6f3"/><stop offset=".5" stop-color="#aaaead"/><stop offset=".7" stop-color="#e2e4df"/><stop offset="1" stop-color="#888e8b"/></linearGradient>
      <linearGradient id="body" x2=".4" y2="1"><stop stop-color="#535855"/><stop offset="1" stop-color="#1c211f"/></linearGradient>
      <g id="motor">
        <rect x="-4.5" y="-3.9" width="9" height="9" rx="1.6" fill="#19251b" opacity=".14"/>
        <rect x="-4.5" y="-4.5" width="9" height="9" rx="1.4" fill="url(#body)" stroke="#171e1a" stroke-width=".2"/>
        ${[[-3.45,-3.45],[3.45,-3.45],[3.45,3.45],[-3.45,3.45]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r=".38" fill="url(#chrome)"/>`).join('')}
        <circle r="3.6" fill="url(#chrome)" stroke="#181d1a" stroke-width=".25"/>
        <circle r="2.9" fill="#343835" stroke="#686c69" stroke-width=".24"/>
        <circle r="1.48" fill="url(#chrome)"/><circle r=".68" fill="#333a36"/>
      </g>
    </defs>
    <rect x="${-2*r}" y="${-1.3*r}" width="${w+4*r}" height="${h+4*r}" fill="#162819" opacity=".09" rx="1"/>
    <rect x="-1.5" y="-1.5" width="${w+3}" height="${h+3}" fill="#efe7d6" stroke="#616d46" stroke-width="3" rx="2"/>
    <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="${editing?'#fff6ec':'#fffffc'}" stroke="#b3ac99" stroke-width=".7"/>
    <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="url(#grid)"/>
    <g fill="#565445" text-anchor="middle" font-family="Consolas,monospace" font-size="8">
      <text x="${w/2}" y="27">2.25 in</text>
      <text x="${w/2}" y="${h-21}">2.25 in</text>
    </g>
    <rect x="${(w-limit)/2}" y="${(h-limit)/2}" width="${limit}" height="${limit}" fill="#29875f" fill-opacity=".09" stroke="#29875f" stroke-dasharray="3 2" stroke-width="${zoomed?.16:.9}"/>
    <rect x="${(w-side)/2}" y="${(h-side)/2}" width="${side}" height="${side}" fill="none" stroke="#a39881" stroke-width="${zoomed?.15:.55}" />
    <path id="preview" ${line} stroke="#232e32"/>
    <path id="ink" ${line} stroke="#172629"/>
    <path id="draft" ${line} stroke="#e9582c"/>
    <path id="strings" stroke="#be6238" stroke-width="${zoomed?.1:.18*r}" opacity="${editing?.23:.82}" fill="none"/>
    ${shafts.map(([x,y],i)=>`<g transform="translate(${x} ${y}) scale(${r})">
      <rect x="-4.5" y="${y>h/2?-15:-4.5}" width="9" height="19.5" rx="1.4" fill="url(#body)"/>
      <rect x="-3.6" y="${y>h/2?-12.5:9.6}" width="7.2" height="2.9" fill="#ddbb54"/>
      <use href="#motor"/>
      <text x="${x>w/2?-8:8}" y="1" text-anchor="middle" fill="#474e49" font-family="Consolas,monospace" font-weight="bold" font-size="4">${'ABCD'[i]}</text>
    </g>`).join('')}
    ${shafts.map(([x,y],i)=>`<g id="arm${i}">
      <path d="M${x} ${y}h${config.arm}" stroke="#774723" stroke-width="8" stroke-linecap="round"/>
      <path d="M${x} ${y}h${config.arm}" stroke="#f3b572" stroke-width="6.5" stroke-linecap="round"/>
      <circle cx="${x}" cy="${y}" r="2.6" fill="#fff0aa" stroke="#544233"/>
      <circle cx="${x+config.arm}" cy="${y}" r="1.6" fill="white" stroke="#544233"/>
    </g>`).join('')}
    <g id="head" opacity="${editing?.25:1}">
      <circle cy=".6" r="2.58" fill="#1a231d" opacity=".2"/><circle r="2.52" fill="#ff6c34" stroke="#b3441c" stroke-width=".18"/>
      <circle r="1.67" fill="#ffbf83"/><circle r="1" fill="#2b302e"/><circle r=".43" fill="#fff"/>
    </g>`
  $('preview').setAttribute('d',job?pathData(job.paths):'')
  $('ink').setAttribute('d',$('preview').getAttribute('d'))
  $('boxSize').textContent=zoomed?fmt(side)+' mm square · close-up':'8 × 8 in paper · 8 × 12.5 in box'
  $('rangeInfo').textContent=`${fits?'Within estimate':'Preview only'} · ${fmt(side)} mm square selected. Green dashes show the ${fmt(limit)} mm estimated limit.`
  $('rangeInfo').classList.toggle('warning',!fits)
  $('fit').textContent=fits?'Full paper':'Fit to travel'
  $('title').textContent=drawing.name
  $('stats').textContent=job?`${job.paths.length} stroke${job.paths.length>1?'s':''} · ${Math.round(job.ink)} mm`:'Draw inside the dashed line'
  $('note').textContent=(!job?'Drag on the paper to sketch.':job.paths.length>1?`${job.paths.length-1} manual pencil lift${job.paths.length===2?'':'s'} between strokes.`:'Single continuous stroke.')+(fits?' Positive angles turn clockwise from neutral.':' A dash means the tip cannot reach that point.')
  for(const b of $('examples').children) b.classList.toggle('selected',examples[b.textContent]===drawing.strokes)
  $('undo').hidden=!editing
  $('draw').setAttribute('aria-pressed',editing)
  $('draw').innerHTML=icon('pen')+(editing?'Done':'Freehand')
  rig.classList.toggle('edit',editing)
  updateControls()
  showTime()
}
function updateControls(){
  const active=live?.active===true
  for(const id of ['play','reset','seek','export','connect','undo']) $(id).disabled=!job || active
  for(const id of ['setup','draw','fit','rotation','rate','create']) $(id).disabled=active
  $('generate').querySelector('textarea').disabled=active
  for(const button of $('examples').children) button.disabled=active
  $('seek').setAttribute('aria-label',live?'Uno plot progress':'Simulation time')
}
function readPose(p,down){
  const scale=Math.min(2,config.side/(zoomed?75:24))
  const targets=demand(config,p), shafts=anchors(config)
  $('strings').setAttribute('d',targets.map(t=>t.tip?'M'+t.tip+'L'+p:'').join(''))
  $('head').setAttribute('transform',`translate(${p}) scale(${scale*(down?.8:1)})`)
  $('position').textContent=`X ${fmt(p[0])}   Y ${fmt(p[1])} mm`
  $('pencil').innerHTML='<i></i>Pencil '+(down?'down':'up')
  $('pencil').classList.toggle('down',down)
  targets.forEach(({length,angle,tip},i)=>{
    const [x,y]=shafts[i]
    const arm=$('arm'+i)
    arm.setAttribute('visibility',tip?'visible':'hidden')
    if(tip) arm.setAttribute('transform',`rotate(${Math.atan2(tip[1]-y,tip[0]-x)*180/Math.PI} ${x} ${y})`)
    $('len'+i).textContent=fmt(length)+' mm'
    $('deg'+i).textContent=angle===null?'—':(angle>0?'+':'')+fmt(angle)+'°'
  })
}
function showTime(){
  const s=job?sample(job,time):{p:center(config),down:false,ink:0}
  readPose(live?.p??s.p,live?.down??s.down)
  $('preview').setAttribute('opacity',live || time>0?.18:1)
  // Separate subpaths restart SVG dash patterns, so clip progress per stroke.
  $('ink').setAttribute('d',time>0?traced(s):'')
  $('seek').value=job?10000*time/job.duration:0
  $('time').textContent=clock(time)+' / '+clock(job?.duration||0)
}
function traced(s){
  if(time>=job.duration) return $('preview').getAttribute('d')
  const drawing=s.down && time>job.segments[s.index].start
  return job.trace.slice(0,job.offsets[s.index])+(drawing?'L'+s.p:'')
}
function pause(){
  playing=false
  cancelAnimationFrame(lastFrame)
  $('play').innerHTML=icon('play')+(time>0 && time<job?.duration?'Resume':'Simulate')
}
function clearLive(){
  if(!live) return
  live=null
  $('liveControls').hidden=true
  updateControls()
}
let lastFrame
function tick(now){
  if(!playing) return
  time=Math.min(job.duration,time+(now-last)*parseFloat($('rate').value)/1000)
  last=now
  showTime()
  if(time>=job.duration) pause()
  else lastFrame=requestAnimationFrame(tick)
}
function install(next,c=config,edit=false){
  if(live?.active || $('hardware').open) throw Error('Finish Uno control before changing the drawing.')
  const j=next.strokes.length?plan(next.strokes,c,next.placed):null
  if(!j && !edit) throw Error('The drawing is empty.')
  if(j){
    let prefix=''
    j.offsets=j.segments.map((s,i)=>{
      if(s.down && !j.segments[i-1]?.down) prefix+='M'+s.a
      const before=prefix.length
      if(s.down) prefix+='L'+s.b.map(n=>n===null?'':n.toFixed(4))
      return before
    })
    j.trace=prefix
  }
  clearLive()
  time=0
  pause()
  job=j; drawing=next; editing=edit; config=c; draft=null
  stage()
}
$('play').onclick=()=>{
  if(playing) return pause()
  clearLive()
  if(editing) install(drawing)
  if(time>=job.duration) time=0
  last=performance.now();playing=true
  $('play').innerHTML=icon('pause')+'Pause'
  lastFrame=requestAnimationFrame(tick)
}
$('reset').onclick=()=>{clearLive();time=0;pause();showTime()}
$('seek').oninput=()=>{clearLive();time=job.duration*$('seek').value/10000;pause();showTime()}
$('monitor').innerHTML=corners.map((name,i)=>`<div class="servo"><b>${'ABCD'[i]}</b>${name}<span id="len${i}"></span><span id="deg${i}"></span></div>`).join('')
for(const [name,strokes] of Object.entries(examples)){
  const button=document.createElement('button')
  const {paths}=plan(strokes,{...defaults,side:tray.side})
  button.innerHTML=`<svg aria-hidden="true" viewBox="-22 35 247 247"><path d="${pathData(paths)}" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/></svg>${name}`
  button.onclick=()=>install({name,strokes})
  $('examples').append(button)
}

let prior
$('draw').onclick=()=>{
  if(editing) return install(job?drawing:prior)
  prior=drawing
  zoomed=true
  install({name:'Sketch',strokes:[],placed:true},config,true)
}
$('undo').onclick=()=>install({...drawing,strokes:drawing.strokes.slice(0,-1)},config,true)
function point(e){
  const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(rig.getScreenCTM().inverse())
  const b={x:(tray.width-config.side)/2,y:(tray.height-config.side)/2,w:config.side,h:config.side}
  return [Math.max(0,Math.min(1,(x-b.x)/b.w)),Math.max(0,Math.min(1,(y-b.y)/b.h))]
}
rig.onpointerdown=e=>{
  if(!editing || !e.isPrimary || e.button!==0) return
  time=0;pause();showTime()
  const start=point(e)
  if(start.some(v=>v===0 || v===1)) return
  rig.setPointerCapture(e.pointerId)
  draft=[start]
}
rig.onpointermove=e=>{
  if(!draft || !e.isPrimary || draft.length>=3000) return
  const q=point(e), prev=draft.at(-1)
  if(Math.hypot(q[0]-prev[0],q[1]-prev[1])<.004) return
  draft.push(q)
  const w=config.side,h=w,x=(tray.width-w)/2,y=(tray.height-h)/2
  $('draft').setAttribute('d',pathData([draft.map(([a,b])=>[x+a*w,y+b*h])]))
}
rig.onpointercancel=()=>{draft=null;$('draft').setAttribute('d','')}
rig.onpointerup=e=>{
  if(!draft || !e.isPrimary) return
  try {
    if(draft.length>1) install({...drawing,strokes:[...drawing.strokes,draft]},config,true)
  } catch(err){toast(err.message)}
  finally{rig.onpointercancel()}
}
// Setup and file exchange

const fields={width:'Shaft spacing X (mm)',height:'Shaft spacing Y (mm)',arm:'Shaft to string hole (mm)',sweep:'Total sweep (°)',speed:'Speed (mm/s)',side:'Drawing side (mm)'}
$('geometry').innerHTML=Object.entries(fields).map(([k,label])=>`<label>${label}<input name="${k}" type="number" step="any" required></label>`).join('')
const readConfig=()=>Object.fromEntries([...new FormData($('dimensions'))].map(([k,v])=>[k,Number(v)]))
function hint(){
  try { $('sizeHint').textContent=sizeLabel(readConfig()) }
  catch(err){$('sizeHint').textContent=err.message}
}
function fill(c){
  for(const k of Object.keys(fields)) $('dimensions').elements[k].value=c[k]
  hint()
}
$('geometry').oninput=hint
$('setup').onclick=()=>{pause();fill(config);$('settings').showModal()}
$('defaults').onclick=()=>fill(defaults)
$('fit').onclick=()=>{
  try {install(drawing,reach(config).fits?{...config,side:tray.side}:scaledSetup(config),editing)}
  catch(err){toast(err.message)}
}
$('fitSetup').onclick=()=>{
  try {fill(scaledSetup(readConfig()))}
  catch(err){$('sizeHint').textContent=err.message}
}
$('square').onclick=()=>{
  try {
    const c=scaledSetup(readConfig(),true)
    if(['width','height','arm','sweep'].some(k=>config[k]!==c[k])) clearCalibration()
    install({name:'Test square',strokes:[[[0,0],[1,0],[1,1],[0,1],[0,0]]]},c)
    $('settings').close()
  } catch(err){$('sizeHint').textContent=err.message}
}
function clearCalibration(){
  for(const input of $('measurements').querySelectorAll('input')) input.value=''
  $('verified').checked=false
}
$('dimensions').onsubmit=e=>{
  e.preventDefault()
  try {
    const c=readConfig()
    workspace(c)
    if(['width','height','arm','sweep'].some(key=>c[key]!==config[key])) clearCalibration()
    install(drawing,c,editing)
    localStorage.setItem('geometry-arms-v3',JSON.stringify(c))
    $('settings').close()
  } catch(err){$('sizeHint').textContent=err.message}
}
for(const btn of document.querySelectorAll('.close')) btn.onclick=()=>btn.closest('dialog').close()
$('export').onclick=()=>{pause();$('downloads').showModal()}
function save(data,type,ext){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([data],{type}))
  link.download='string-draw.'+ext
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
$('svg').onclick=()=>{
  const {x,y,w,h}=workspace(config)
  save(`<svg xmlns="http://www.w3.org/2000/svg" width="8in" height="8in" viewBox="${x} ${y} ${w} ${h}"><path d="${pathData(job.paths)}" fill="none" stroke="#19221b" stroke-width=".25" stroke-linejoin="round" stroke-linecap="round"/></svg>`,'image/svg+xml','svg')
}
$('json').onclick=()=>save(JSON.stringify({version:3,drawing,config}),'application/json','json')
$('csv').onclick=()=>{
  const rows=['seconds,x_mm,y_mm,pencil,A_mm,A_deg,B_mm,B_deg,C_mm,C_deg,D_mm,D_deg']
  for(let i=0;i<=Math.ceil(job.duration*50);i++){
    const t=Math.min(i/50,job.duration)
    const {p,down}=sample(job,t)
    rows.push([t,...p,Number(down),...demand(config,p).flatMap(s=>[s.length,s.angle])].map(n=>n===null?'':n.toFixed(4)).join(','))
  }
  save(rows.join('\n'),'text/csv','csv')
}
$('load').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file) return
  try {
    if(file.size>1000000) throw Error('File too large.')
    const {version,drawing:d,config:c}=JSON.parse(await file.text())
    if(typeof d.name!=='string' || !d.strokes?.length) throw Error('Invalid drawing.')
    install({name:d.name.slice(0,60),strokes:d.strokes,placed:d.placed===true},projectConfig(version,version===3?Object.fromEntries(Object.keys(fields).map(k=>[k,c[k]])):c))
    clearCalibration()
    $('downloads').close()
  } catch(err){alert('Cannot open project. '+err.message)}
}

async function checkAI(){
  try {
    const {model,installed}=await (await fetch('/status')).json()
    $('model').classList.toggle('live',installed)
    $('model').textContent=installed?'Local · '+model:'Start Ollama with '+model
    $('model').prepend(document.createElement('i'))
  } catch{$('model').textContent='Studio disconnected. Restart the local server.'}
}
let pending
$('generate').onsubmit=async e=>{
  e.preventDefault()
  if(pending){pending.abort();return}
  const prompt=e.target.querySelector('textarea').value.trim()
  if(!prompt) return
  const original=drawing
  const controller=pending=new AbortController()
  $('create').textContent='Drawing…  ·  Cancel'
  try {
    const res=await fetch('/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt}),signal:controller.signal})
    const data=await res.json()
    if(!res.ok) throw Error(data.error)
    if(drawing!==original || $('hardware').open || live?.active) return toast('Preview changed. Generate again to replace it.')
    install({name:prompt.slice(0,60),strokes:data.strokes})
  } catch(err){if(err.name!=='AbortError') toast(err.message)}
  finally {pending=null;$('create').innerHTML=icon('spark')+'Generate drawing';checkAI()}
}
try {install(drawing,JSON.parse(localStorage.getItem('geometry-arms-v3'))||config)}
catch{install(drawing,defaults)}
checkAI()
wireControls(()=>{pause();return {job,config}}, {
  start(){
    time=0
    pause()
    editing=false;draft=null
    live={p:center(config),down:false,active:true}
    stage()
  },
  move(frame){
    time=frame.time
    live.p=frame.p
    live.down=frame.down
    showTime()
  },
  pencil(down){
    live.down=down
    readPose(live.p,down)
  },
  finish(){
    live.active=false
    updateControls()
  }
})

