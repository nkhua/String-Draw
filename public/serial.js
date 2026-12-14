import {frames,reach} from './motion.js'

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const $=id=>document.getElementById(id)
const setMessage=text=>$('message').textContent=text

class Link {
  async open(rotation=false){
    if(!navigator.serial) throw Error('Use Chrome or Edge on the computer connected to the Uno.')
    this.port=await navigator.serial.requestPort()
    if(this.stopped) throw Error('Stopped.')
    await this.port.open({baudRate:115200})
    this.reader=this.port.readable.getReader()
    this.writer=this.port.writable.getWriter()
    await wait(2100) // Uno bootloader after DTR reset
    if(rotation) await this.send('ROT?','ROT1')
    else await this.send('SD?','SD1')
  }
  async send(command,expected='OK'){
    if(this.stopped) throw Error('Stopped.')
    const exchange=async()=>{
      await this.writer.write(new TextEncoder().encode(command+'\n'))
      let buffer=''
      while(buffer.length<40){
        const {value,done}=await this.reader.read()
        if(done) throw Error('Serial connection closed.')
        buffer+=new TextDecoder().decode(value)
        if(buffer.includes('\n')){
          const reply=buffer.trim()
          if(command==='POLL' && reply==='DONE') return reply
          if(reply!==expected) throw Error(command==='ROT?' || command==='POLL' || command==='ROTATE'
            ? 'Test unavailable or interrupted. Check the USB RotationTest sketch.'
            : 'Uno rejected command. Check firmware, D2 jumper and timing.')
          return reply
        }
      }
      throw Error('Unexpected device response.')
    }
    let timer
    try {
      return await Promise.race([exchange(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Uno did not reply. Check the firmware and cable.')),600)
      })])
    } finally {clearTimeout(timer)}
  }
  async close(){
    this.stopped=true
    try{await this.writer?.write(new TextEncoder().encode('STOP\n'))} catch{}
    try{await this.reader?.cancel()} catch{}
    this.reader?.releaseLock()
    this.writer?.releaseLock()
    try{await this.port?.close()} catch{}
  }
}

export function wireControls(snapshot,preview){
  wireRotation(snapshot)
  const hardware=$('hardware'), controls=$('plotControls'), live=$('liveControls')
  let link,context,advance=false,target=1500
  const inputs=()=>Array.from($('measurements').querySelectorAll('input'))
  const span=()=>Number($('span').value)
  const jogs=[...document.querySelectorAll('.jog')]
  function measurements(){
    const a=1500-span(), b=1500+span()
    jogs[0].textContent=a
    jogs[2].textContent=b
    $('measurements').innerHTML=`<div><b></b><b>${a} µs · deg</b><b>${b} µs · deg</b></div>`+
      [...'ABCD'].map(ch=>`<div>${ch}<input type="number" step="any" aria-label="${ch} at ${a}"><input type="number" step="any" aria-label="${ch} at ${b}"></div>`).join('')
    $('verified').checked=false
  }
  $('span').onchange=measurements
  measurements()
  $('connect').onclick=()=>{
    context=snapshot()
    $('setupPlotControls').append(controls)
    live.hidden=true
    $('run').hidden=false
    $('verified').checked=false
    const fits=reach(context.config).fits
    $('run').disabled=!fits
    setMessage(fits?'Disconnected. No movement until you explicitly enable the Uno.':'Preview only. Use Fit to travel to allow a run. Bench calibration is available.')
    hardware.showModal()
  }
  function lock(busy,testing=false){
    for(const el of [...inputs(),$('span'),$('channel'),$('verified'),$('testServo'),$('run')]) el.disabled=busy
    $('stop').disabled=!busy
    if(context && !reach(context.config).fits) $('run').disabled=true
    jogs.forEach(el=>el.disabled=!testing)
    $('next').hidden=true
  }
  lock(false)
  function stop(){
    if(!link) return
    link.stopped=true
    setMessage('Stopping. Remove the enable jumper if motion continues.')
  }
  hardware.onclose=()=>{if(hardware.contains(controls)) stop()}
  hardware.oncancel=stop
  hardware.querySelector('.close').onclick=()=>{if(link) stop();else hardware.close()}
  $('stop').onclick=stop
  $('next').onclick=()=>{advance=true;$('next').hidden=true}
  jogs.forEach(el=>el.onclick=()=>{target=Number(el.textContent)})
  window.addEventListener('pagehide',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})

  async function hold(text,button){
    if(link.stopped) throw Error('Stopped.')
    advance=false
    setMessage(text)
    $('next').textContent=button
    $('next').hidden=false
    const start=Date.now()
    while(!advance){
      if(Date.now()-start>90000) throw Error('Manual step timed out.')
      await wait(120)
      await link.send('HOLD')
    }
  }

  async function operate(test){
    if(link) return
    const {config,job}=context
    const channel=$('channel').selectedIndex
    const cal=Array.from({length:4},(_,i)=>({minus:inputs()[2*i].valueAsNumber,
      plus:inputs()[2*i+1].valueAsNumber,span:span()}))
    let tracing=false
    try{
      if(!test){
        if(!$('verified').checked) throw Error('Verify the checklist before connecting.')
        // Complete preflight before the browser offers any device.
        for (const frame of frames(job,config,cal)) { void frame }
      }
      lock(true)
      link=new Link()
      setMessage('Choose the Uno. Waiting for String Draw firmware…')
      await link.open()
      const confirmed=await new Promise(resolve=>{
        $('next').textContent=test?'Enable selected':'Enable four'
        $('next').hidden=false
        setMessage(test?'Confirm selected string is detached from the carriage.':'Check the pencil is raised. Servos will centre.')
        const timer=setInterval(()=>{
          if(link.stopped || advance){ clearInterval(timer);resolve(!link.stopped) }
        },80)
      })
      if(!confirmed) throw Error('Stopped.')
      await link.send(test?'TEST '+'ABCD'[channel]:'ARM')
      if(test){
        lock(true,true)
        let pos=target=1500
        const start=Date.now()
        while(Date.now()-start<90000){
          setMessage('Bench · '+'ABCD'[channel]+' at '+pos+' µs. Stop before changing the setup.')
          await wait(25)
          if(pos===target){await link.send('HOLD');continue}
          pos+=Math.sign(target-pos)*5
          const values=[1500,1500,1500,1500]
          values[channel]=pos
          await link.send('M '+values.join(' '))
        }
        throw Error('Bench test timed out.')
      }
      live.append(controls)
      $('run').hidden=true
      live.hidden=false
      hardware.close()
      preview.start()
      tracing=true
      const ready=hold('Verify all four arms are at their mirrored neutral positions. Keep the pencil raised.','Move to start')
      $('next').focus()
      await ready
      setMessage('Travelling with pencil raised…')
      for (const frame of frames(job,config,cal)) {
        if(frame.action){
          await wait(200)
          const down=frame.action==='lower'
          await hold(`Stroke ${frame.index+1} of ${job.paths.length}. ${down?'Lower':'Raise'} the pencil, then keep hands clear.`,down?'Draw stroke':'Travel')
          preview.pencil(down)
          setMessage(down?'Drawing stroke '+(frame.index+1)+'…':'Travelling with pencil raised…')
        }else{
          await wait(22)
          await link.send('M '+frame.values.join(' '))
          preview.move(frame)
        }
      }
      await wait(250)
      if(link.stopped) throw Error('Stopped.')
      setMessage('All moves accepted. Check that the carriage returned to centre.')
    } catch(e){setMessage(link?.stopped?'Stopped. Re-centre and check tension before restarting.':e.message)}
    finally{
      if(link) await link.close()
      link=null;advance=false
      lock(false)
      $('verified').checked=false
      if(tracing) preview.finish()
    }
  }
  $('run').onclick=()=>operate(false)
  $('testServo').onclick=()=>operate(true)
}

function wireRotation(snapshot){
  const mode=$('rotationMode')
  mode.onchange=()=>{
    $('rotationHint').textContent=mode.value==='SWEEP'
      ? 'Ramps from neutral to 2000 µs, down to 1000 µs and back to neutral. This cannot guarantee 360°. Stop immediately if the servo strains or hits a limit.'
      : 'Watch the horn during each three-second hold. A positional servo settles at an angle. A continuous servo keeps turning and reverses on the second command.'
  }
  mode.onchange()
  const panel=$('rotationPanel'), start=$('rotationStart'), stop=$('rotationStop')
  const status=text=>$('rotationStatus').textContent=text
  let session=null, busy=false
  function reset(){
    mode.disabled=false
    start.textContent='Connect Uno'
    start.disabled=!navigator.serial
    stop.disabled=true
  }
  async function disconnect(s){
    if(!s || s.closing) return
    s.closing=true
    start.disabled=stop.disabled=true
    await s.close()
    session=null
    reset()
  }
  function cancel(){
    if(!session) return
    session.stopped=true
    status('Test cancelled. Cut servo power if the horn keeps moving.')
    stop.disabled=true
    if(!busy) void disconnect(session)
  }
  $('rotation').onclick=()=>{
    snapshot()
    if(!session){
      reset()
      status(navigator.serial?'Connecting alone will not start the motor.':'Open http://127.0.0.1:4178/ in Chrome or Edge for USB access.')
    }
    panel.showModal()
  }
  panel.onclose=cancel
  stop.onclick=cancel
  window.addEventListener('pagehide',cancel)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
  start.onclick=async()=>{
    if(busy) return
    busy=true
    start.disabled=true
    stop.disabled=false
    const connecting=!session
    const s=session??=new Link()
    try {
      if(connecting){
        status('Choose your Uno. Waiting for the USB test sketch…')
        await s.open(true)
        if(s.stopped) return
        status('Ready. Start test moves D3 for nine seconds.')
        start.textContent='Start test'
        start.disabled=false
        return
      }
      mode.disabled=true
      const sweeping=mode.value==='SWEEP'
      await s.send(mode.value)
      const t=performance.now()
      while(!s.stopped){
        const elapsed=performance.now()-t
        if(elapsed>11000) throw Error('Test timed out.')
        if(sweeping) status(elapsed<500?'Neutral':elapsed<2500?'Increasing toward 2000 µs':elapsed<6500?'Decreasing toward 1000 µs':'Returning to neutral')
        else status(elapsed<1000?'Neutral':elapsed<4000?'First direction · 1700 µs':elapsed<5000?'Neutral':elapsed<8000?'Opposite direction · 1300 µs':'Returning to neutral')
        await wait(100)
        if(await s.send('POLL')==='DONE'){
          status('Finished. Servo signal off. Did the horn keep spinning or stop at an angle?')
          break
        }
      }
    } catch(e){
      if(!s.stopped) status(e.message)
      s.stopped=true
    } finally {
      busy=false
      if(!connecting || s.stopped) await disconnect(s)
    }
  }
}
