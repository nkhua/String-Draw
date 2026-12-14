import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {wireControls} from '../public/serial.js'
import {defaults,frames,plan} from '../public/motion.js'

test('Uno preview advances only for acknowledged frames and freezes on rejection',async t=>{
  const elements=new Map()
  const element=id=>{
    if(!elements.has(id)) elements.set(id,{
      hidden:false, textContent:'', selectedIndex:0, value:'200',
      append(child){child.parent=this},
      contains(child){return child.parent===this || child.parent?.parent===this},
      querySelector(){return {}},
      querySelectorAll(){return Array.from({length:8},(_,i)=>({valueAsNumber:i%2?18:-18}))},
      showModal(){this.open=true},
      close(){this.open=false;this.onclose()},
      focus(){}
    })
    return elements.get(id)
  }
  const jogs=[{},{},{}], commands=[]
  let output, pendingMove
  const reply=text=>output.enqueue(new TextEncoder().encode(text+'\n'))
  const port={
    readable:new ReadableStream({start(controller){output=controller}}),
    writable:new WritableStream({write(bytes){
      const command=new TextDecoder().decode(bytes).trim()
      commands.push(command)
      if(command.startsWith('M ')) pendingMove=command
      else if(command==='SD?') reply('SD1')
      else if(command!=='STOP') reply('OK')
    }}),
    async open(){},async close(){}
  }
  for(const [key,value] of Object.entries({
    navigator:{serial:{requestPort:async()=>port}},
    document:{getElementById:element,querySelectorAll:()=>jogs,addEventListener(){}},
    window:{addEventListener(){}}
  })){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key])
  }
  const until=async condition=>{
    const deadline=Date.now()+5000
    while(!condition()){
      assert.ok(Date.now()<deadline,'Timed out waiting for the simulated Uno')
      await wait(5)
    }
  }
  const config={...defaults,side:1,speed:20}
  const job=plan([[[0,0],[1,0]]],config)
  const cal=Array.from({length:4},()=>({minus:-18,plus:18,span:200}))
  const expected=[...frames(job,config,cal)]
  const accepted=[], pencil=[]
  let started=false, finished=false
  wireControls(()=>({job,config}),{
    start(){started=true},move(frame){accepted.push(frame)},
    pencil(down){pencil.push(down)},finish(){finished=true}
  })

  element('connect').onclick()
  element('verified').checked=true
  const run=element('run').onclick()
  await until(()=>element('next').textContent==='Enable four')
  assert.deepEqual(commands,['SD?'])
  element('next').onclick()
  await until(()=>started && element('next').textContent==='Move to start')
  assert.equal(element('hardware').open,false)
  assert.equal(element('plotControls').parent,element('liveControls'))
  assert.deepEqual(accepted,[])
  element('next').onclick()

  let count=0
  for(const frame of expected){
    if(frame.action){
      assert.equal(frame.action,'lower')
      await until(()=>element('next').textContent==='Draw stroke')
      assert.deepEqual(pencil,[])
      assert.ok(accepted.every(move=>!move.down))
      element('next').onclick()
      continue
    }
    await until(()=>pendingMove)
    assert.equal(pendingMove,'M '+frame.values.join(' '))
    assert.equal(accepted.length,count)
    if(frame.down && accepted.at(-1)?.down){
      reply('ERR')
      await run
      assert.equal(accepted.length,count)
      break
    }
    pendingMove=null
    reply('OK')
    await until(()=>accepted.length>count)
    count++
    assert.deepEqual(accepted.at(-1),frame)
  }
  assert.deepEqual(pencil,[true])
  assert.equal(finished,true)
  assert.match(element('message').textContent,/Uno rejected command/)
  assert.equal(commands.at(-1),'STOP')
})
