import test from 'node:test'
import assert from 'node:assert/strict'
import {examples,library,decodeArt} from '../public/art.js'
import {center,defaults as c,workspace,pose,fit,plan,sample,pulses,frames,distance,validate,anchors,demand,scaledSetup,projectConfig,reach,tray} from '../public/motion.js'
import {generate} from '../ai.js'
import {studio} from '../server.js'

const cal=[1,-1,1,-1].map(sign=>({minus:-45*sign,plus:45*sign,span:500}))
const fitted=scaledSetup(c)
const full={...c,side:tray.side}
const square=[[[0,0],[1,0],[1,1],[0,1],[0,0]]]
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)

test('8 inch page centred with 2.25 inch top and bottom margins',()=>{
  const page=workspace(c)
  near(page.w,8*25.4)
  near(page.y,2.25*25.4)
  near(tray.height-page.y-page.h,2.25*25.4)
  assert.deepEqual(center(c),[101.6,158.75])
  const [a,b,d]=fit(square,full)[0]
  near(a[0],0);near(a[1],57.15)
  near(b[0],203.2);near(d[1],260.35)
  near(fit([[[0,0],[1,0]]],c)[0][0][1],158.75)
  near(fit([[[0,0],[1,0]]],full,true)[0][0][1],57.15)
  assert.throws(()=>workspace({...c,speed:0}))
  assert.throws(()=>workspace({...c,sweep:Infinity}))
})
test('paper position is independent of shaft spacing, with the origin at the box corner',()=>{
  const [tl,tr,br,bl]=anchors(c)
  near(tl[0],10);near(tl[1],15)
  near(distance(tl,tr),183.2);near(distance(tl,bl),287.5)
  near(br[0],193.2);near(br[1],302.5)
  near(demand(c,center())[0].length,177.636208302249)
  const other={...c,width:160,height:250}
  assert.deepEqual(fit(square,c),fit(square,other))
  const [a,b,,d]=anchors(other)
  near(distance(a,b),160);near(distance(a,d),250)
  near(a[0],21.6);near(a[1],33.75)
})
test('paper preview is independent of reach and cannot drive hardware',()=>{
  const job=plan(square,full)
  assert.ok(!reach(full).fits)
  assert.equal(demand(c,job.paths[0][2])[0].angle,null)
  assert.throws(()=>[...frames(job,full,cal)],/Preview only/)
  assert.throws(()=>[...frames(job,fitted,cal)],/leaves/)
  assert.ok(reach(c).fits)
  assert.equal(reach(c).limit,44.9)
  assert.equal(reach(fitted).side,40)
  near(reach(scaledSetup(c,true)).side,20)
  const tiny=scaledSetup({...c,arm:10},true)
  near(reach(tiny).side,reach(tiny).limit)
  near(reach(projectConfig(1,{...c,width:130,height:130,diameter:165,size:100})).side,80)
  near(projectConfig(2,{size:100}).side,tray.side)
  assert.deepEqual(projectConfig(3,c),c)
  assert.throws(()=>workspace({...c,arm:95}))
})
test('all 160801 pencil positions preserve the four arm radii and string lengths',()=>{
  const shafts=anchors(c), [cx,cy]=center()
  const home=pose(c,center())
  near(home[0].tip[0],52.16676068552928)
  near(home[0].tip[1],-11.869393243787666)
  for(const t of home) near(t.angle,0)
  for(let i=-200;i<=200;i++) for(let j=-200;j<=200;j++){
    const p=[cx+i/10,cy+j/10]
    pose(c,p).forEach(({tip,angle,length},k)=>{
      near(distance(tip,shafts[k]),50)
      near(distance(tip,p),length)
      assert.ok(Math.abs(angle)<34.6)
    })
  }
  assert.throws(()=>pose(c,[0,0]))
})
test('reflection reverses the clockwise sign, diagonal corners match the arm diagram',()=>{
  const [a,b,c1,d]=pose(c,[81.6,138.75])
  near(a.angle,-34.59630422178976)
  near(c1.angle,29.256985695054233)
  const reflected=pose(c,[121.6,138.75])
  near(reflected[1].angle,-a.angle)
  near(reflected[0].angle,-b.angle)
  near(reflected[2].angle,-d.angle)
  near(reflected[3].angle,-c1.angle)
})
test('motion starts and ends home with no ink during travel',()=>{
  const j=plan([[[0,0],[1,0]],[[1,1],[0,1]]],full)
  near(j.ink,406.4)
  assert.deepEqual(sample(j,0).p,center(c))
  const t=sample(j,j.duration/2)
  assert.ok(!t.down)
  near(t.ink,203.2)
  near(t.p[0],203.2)
  near(t.p[1],158.75)
  assert.deepEqual(sample(j,j.duration).p,center(c))
  near(sample(j,j.duration).ink,406.4)
})
test('all supplied drawings are bounded and generate valid frames and manual changes',()=>{
  for(const s of [...Object.values(examples),square,...library.map(k=>decodeArt([k+' 40 50 65']))]){
    const job=plan(s,fitted)
    const changes=[]
    let last=center(c),count=0
    for(const f of frames(job,fitted,cal)){
      if(f.action){changes.push(f.action);continue}
      count++
      assert.ok(distance(last,f.p)<=c.speed*.020001)
      assert.ok(f.values.every(v=>v>=1050 && v<=1950))
      last=f.p
    }
    assert.ok(count>0)
    assert.deepEqual(changes,s.flatMap(()=>['lower','lift']))
    near(distance(last,center(c)),0)
  }
})
test('plot frames carry the corresponding path position and pencil state through a shared endpoint',()=>{
  const config={...c,side:6}
  const job=plan([[[0,0],[1,0]],[[1,0],[1,1]]],config)
  let down=false, time=0, last, sharedTravel=false
  for(const frame of frames(job,config,cal)){
    if(frame.action){
      down=frame.action==='lower'
      assert.deepEqual(last.p,job.paths[frame.index].at(down?0:-1))
      continue
    }
    assert.equal(frame.down,down)
    near(distance(frame.p,sample(job,frame.time).p),0)
    assert.ok(frame.time>=time && frame.time-time<=.020001)
    if(!down && frame.time===time) sharedTravel=true
    time=frame.time
    last=frame
  }
  assert.ok(sharedTravel)
  near(time,job.duration)
  assert.deepEqual(last.p,center())
  assert.equal(last.down,false)
})
test('different servo directions, asymmetric calibration and range refusal',()=>{
  assert.deepEqual(pulses(c,center(c),cal),[1500,1500,1500,1500])
  const benchRange=cal.map(() => ({minus:18,plus:-17,span:200}))
  const small={...c,side:10,speed:1}
  const commands=[...frames(plan(square,small),small,benchRange)].filter(f=>f.values)
  assert.ok(commands.some(f=>f.values.some(v=>v!==1500)))
  assert.ok(commands.every(f=>f.values.every(v=>v>=1320 && v<=1680)))
  assert.ok(pulses(c,[101.6,149],cal)[0]<1500)
  assert.ok(pulses(c,[101.6,149],cal)[1]<1500)
  for(const mod of [{minus:0},{minus:20},{minus:-10},{span:800},{plus:NaN}]){
    assert.throws(()=>[...frames(plan(square,fitted),fitted,[{...cal[0],...mod},...cal.slice(1)])])
  }
})
test('input limits reject malformed, empty, overlong and non-geometric input',()=>{
  for(const s of [[],[[]],[[[1,1],[1,1]]],[[[0,0],[0,NaN]]],[Array(12001).fill([1,2])]]) assert.throws(()=>validate(s))
  for(const command of ['ARM','L 1 0 Infinity 1','Q 1 2','C 10000 0 8','<svg>','TEST A'])
    assert.throws(()=>decodeArt([command]))
  assert.throws(()=>plan([[[0,0],[2,0]]],c,true))
})
test('local AI accepts only validated strokes and retries invalid output once',async()=>{
  let calls=0
  const fake=async(url,options)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/chat')
    assert.ok(!JSON.parse(options.body).tools)
    calls++
    const lines=calls===2?[{shape:'sailboat',coords:'30 25 60 70'}]:[{shape:'ARM',coords:''}]
    return Response.json({message:{content:JSON.stringify({lines})}})
  }
  assert.equal((await generate('boat',fake)).length,3)
  assert.equal(calls,2)
  await assert.rejects(generate('bad',fake))
  assert.equal(calls,4)
  await assert.rejects(generate('',fake))
})
test('server serves only known files and blocks cross-origin generation',async t=>{
  const app=studio()
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
  t.after(()=>app.close())
  const url='http://127.0.0.1:'+app.address().port
  for(const route of ['/','/app.js','/serial.js','/style.css','/art.js','/motion.js','/firmware','/guide'])
    assert.equal((await fetch(url+route)).status,200,route)
  assert.equal((await fetch(url+'/server.js')).status,404)
  assert.equal((await fetch(url+'/generate',{method:'POST',headers:{origin:'https://example.com'}})).status,403)
})
