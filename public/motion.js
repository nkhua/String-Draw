// Model the box and paper independently of the servo shafts.
export const tray = Object.freeze({width:203.2,height:317.5,side:203.2,insetX:10,insetY:15})
export const defaults = {
  width: tray.width-2*tray.insetX, height: tray.height-2*tray.insetY,
  arm: 50, sweep: 90, speed: 5, side: 40
}
export const corners = ['Top left', 'Top right', 'Bottom right', 'Bottom left']
export const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1])
export const center = () => [tray.width / 2, tray.height / 2]
export function anchors(c) {
  const x=(tray.width-c.width)/2,y=(tray.height-c.height)/2
  return [[x,y],[x+c.width,y],[x+c.width,y+c.height],[x,y+c.height]]
}
export const interpolate = (a,b,u) => a.map((v,i) => v+(b[i]-v)*u)

const rad=Math.PI/180
const mirrors=[[1,1],[-1,1],[-1,-1],[1,-1]]

// Work in the top-left shaft's coordinate system and reflect at the end.
// The neutral arm is perpendicular to the shaft-to-centre vector.
export function geometry(c) {
  const x=c.width/2,y=c.height/2
  return {x,y,neutral:Math.atan2(y,x)-Math.PI/2,length:Math.hypot(x,y,c.arm)}
}

export function workspace(c) {
  for (const [key,lo,hi] of [
    ['width',50,1000], ['height',50,1000], ['arm',5,200],
    ['sweep',10,180], ['speed',1,20], ['side',.1,tray.side]
  ]) {
    if (!Number.isFinite(c[key]) || c[key]<lo || c[key]>hi) throw Error('Invalid '+key)
  }
  const {x,y,neutral,length}=geometry(c)
  const range=c.sweep*.45*rad // leave 10% of each half-sweep
  const low=neutral-range,high=neutral+range
  // Keep the target strictly between the four tips. On this branch the
  // distance to the tip decreases with angle. At each angular limit its
  // extrema over the square occur at the two diagonal corners.
  function covers(h) {
    if(Math.atan2(y-h,x+h)<=high || Math.atan2(y+h,x-h)>=low+Math.PI) return false
    const gap=(t,d)=>Math.hypot(x+d-c.arm*Math.cos(t),y+d-c.arm*Math.sin(t))
    return gap(low,-h)>=length && gap(high,h)<=length
  }
  let min=0,max=Math.min(tray.side/2,x-c.arm-2,y-c.arm-2)
  if(max<=0) throw Error('Arms too long for shaft spacing.')
  for(let i=0;i<32;i++){
    const mid=(min+max)/2
    if(covers(mid)) min=mid
    else max=mid
  }
  const limit=Math.floor(min*20)/10
  if(limit<.1) throw Error('No usable arm travel.')
  return {w:tray.side,h:tray.side,x:0,y:(tray.height-tray.side)/2,limit}
}

export function scaledSetup(c,test=false) {
  const {limit}=workspace(c)
  return {...c,side:Math.min(limit,test?20:40),speed:test?3:c.speed}
}

export function projectConfig(version,c) {
  if(version===3) {workspace(c);return c}
  if(![1,2].includes(version)) throw Error('Unsupported project version.')
  // Preserve the artwork size only. Old guide and drum settings cannot
  // describe the new mechanism.
  const oldLimit=version===1?Math.min(80,c.width-24,c.height-24,
    Math.PI*c.diameter*c.sweep/720*.9*Math.SQRT2):tray.side
  const next={...defaults,side:oldLimit*c.size/100}
  workspace(next)
  return next
}

export function demand(c,p) {
  const {neutral,length}=geometry(c)
  return anchors(c).map(([ax,ay],i)=>{
    const [sx,sy]=mirrors[i]
    const u=sx*(p[0]-ax),v=sy*(p[1]-ay),d=Math.hypot(u,v)
    // Intersection of the shaft circle and the fixed-length string circle.
    const cos=(d*d+c.arm*c.arm-length*length)/(2*d*c.arm)
    if(!Number.isFinite(cos) || Math.abs(cos)>1+1e-10)
      return {length,angle:null,tip:null}
    const t=Math.atan2(v,u)-Math.acos(Math.max(-1,Math.min(1,cos)))
    const angle=sx*sy*(t-neutral)/rad
    const tip=[ax+sx*c.arm*Math.cos(t),ay+sy*c.arm*Math.sin(t)]
    return {length,angle:Math.abs(angle)<1e-10?0:angle,tip}
  })
}

export function pose(c,p) {
  const targets=demand(c,p)
  if(targets.some(t=>t.angle===null || Math.abs(t.angle)>c.sweep*.45+1e-7))
    throw Error('Required arm angle exceeds usable servo range.')
  return targets
}

export function reach(c) {
  const {limit}=workspace(c)
  return {side:c.side,limit,fits:c.side<=limit+1e-7}
}

export function validate(strokes) {
  if (!Array.isArray(strokes) || !strokes.length || strokes.length>150)
    throw Error('Use 1 to 150 strokes.')
  let count = 0
  for (const path of strokes) {
    if (!Array.isArray(path) || path.length < 2 || (count+=path.length)>12000)
      throw Error('Use at least two points per stroke and at most 12,000 points in total.')
    if (!path.every(p => Array.isArray(p) && p.length===2 && p.every(n => Number.isFinite(n) && Math.abs(n)<=1e5)))
      throw Error('Each point needs two finite coordinates.')
    if (!path.some(p => distance(p,path[0])>1e-6)) throw Error('Empty stroke.')
  }
  return strokes
}

export function fit(strokes,c,placed=false) {
  validate(strokes)
  workspace(c)
  const [cx,cy]=center(c)
  // Freehand coordinates are fractions of the drawing rectangle.
  if (placed) return strokes.map(path => path.map(([x,y]) => {
    if (x<0 || y<0 || x>1 || y>1) throw Error('Stroke outside drawing area.')
    return [cx+(x-.5)*c.side,cy+(y-.5)*c.side]
  }))
  const pts = strokes.flat(), xs = pts.map(p=>p[0]), ys = pts.map(p=>p[1])
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys)
  const k=c.side/Math.max(r-l,b-t)
  return strokes.map(path => path.map(([x,y])=>[cx+(x-(l+r)/2)*k,cy+(y-(t+b)/2)*k]))
}

export function plan(strokes,c,placed=false) {
  const paths = fit(strokes,c,placed)
  const segments = []
  let last=center(c), duration=0, ink=0
  function line(p,down) {
    const length = distance(last,p)
    if (length>0) {
      const start=duration
      duration+=length/c.speed
      segments.push({a:last,b:p,start,end:duration,down,ink})
      if (down) ink+=length
    }
    last=p
  }
  for (const [p,...rest] of paths) {
    line(p,false)
    for (const q of rest) line(q,true)
  }
  line(center(c),false)
  if (duration>3600) throw Error('Over one hour of motion. Reduce the size or simplify the drawing.')
  return {segments,duration,ink,paths}
}

export function sample(job,time) {
  let lo=0,hi=job.segments.length-1
  while (lo<hi) {
    const mid=(lo+hi)>>1
    if (job.segments[mid].end<=time) lo=mid+1
    else hi=mid
  }
  const s=job.segments[lo]
  const p=interpolate(s.a,s.b,Math.min(1,Math.max(0,(time-s.start)/(s.end-s.start))))
  return {index:lo,p,down:time<job.duration && s.down, ink:s.ink+(s.down?distance(s.a,p):0)}
}

// Calibration is signed clockwise rotation in degrees from 1500 us at EACH test pulse.
// Keep 10% in reserve even when the geometric model says the point fits.
export function pulses(c,p,cal) {
  if (!Array.isArray(cal) || cal.length!==4) throw Error('Calibrate all four servos.')
  return pose(c,p).map(({angle},i)=>{
    const {minus,plus,span} = cal[i]
    if (![minus,plus].every(n=>Number.isFinite(n) && Math.abs(n)>=1 && Math.abs(n)<=90)
      || ![200,300,400,500].includes(span) || minus*plus>=0) throw Error('Enter opposite signed angles for servo '+'ABCD'[i]+'.')
    const low = angle*minus>0
    const ratio = angle/(low?minus:plus)
    if (ratio>.900001) throw Error('Servo '+'ABCD'[i]+' needs more travel. Reduce drawing scale in Setup.')
    return Math.round(1500+(low?-span:span)*ratio)
  })
}

// Include all stroke boundaries, with 20 ms spacing or slower.
// Force a manual pencil change at each transition, even for touching strokes.
export function* frames(job,c,cal) {
  const {fits,side}=reach(c)
  if(!fits) throw Error('Preview only. Use Fit to travel in Setup before attempting a hardware run.')
  const home=center(c)
  for(const path of job.paths) for(const p of path) {
    if(p.some((n,i)=>!Number.isFinite(n) || Math.abs(n-home[i])>side/2+1e-7))
      throw Error('Path leaves the calculated hardware area.')
  }
  let prev=[1500,1500,1500,1500], time=0
  if (job.duration>900) throw Error('Keep hardware jobs under 15 minutes.')
  for (const [index,path] of job.paths.entries()) {
    const before=index ? job.paths[index-1].at(-1) : center(c)
    yield* run([before,path[0]],false)
    yield {action:'lower',index}
    yield* run(path,true)
    yield {action:'lift',index}
  }
  yield* run([job.paths.at(-1).at(-1),center(c)],false)

  function* run(path,down) {
    for (let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i]
      const length=distance(a,b), duration=length/c.speed
      const steps = Math.max(1,Math.ceil(length/(c.speed*.02)))
      for (let j=1;j<=steps;j++) {
        const p=interpolate(a,b,j/steps)
        const values=pulses(c,p,cal)
        if (values.some((v,k)=>Math.abs(v-prev[k])>10))
          throw Error('Pulse change too fast. Reduce speed in Setup.')
        yield {p,values,down,time:time+duration*(j/steps)}
        prev=values
      }
      time+=duration
    }
  }
}
