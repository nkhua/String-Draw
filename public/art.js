const tau=2*Math.PI
const curve=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
const oval=(x,y,w,h)=>curve(96,t=>[x+w*Math.cos(t*tau),y+h*Math.sin(t*tau)])

export const examples = {
  Bloom: [curve(960,t=>{
    const a=t*tau*8, b=t*tau*13
    return [1.1*Math.cos(a)+.62*Math.cos(b),1.1*Math.sin(a)-.62*Math.sin(b)]
  })],
  Alpine: [
    [[0,61],[23,33],[30,40],[51,10],[76,44],[84,36],[105,61],[0,61]],
    [[37,30],[45,27],[48,31],[53,24],[57,29],[59,26],[66,30]],
    [[12,46],[20,43],[23,46],[26,40],[31,42]],
    [[77,44],[83,42],[84,45],[87,42],[94,48]],
    oval(74,16,9,9),[[12,65],[96,65]],[[25,70],[57,70]],[[66,70],[78,70]],
    [[42,75],[63,75]], [[8,17],[13,19],[15,22],[18,18],[23,17]],
    [[20,10],[24,12],[26,14],[28,11],[32,10]]
  ],
  Heart: [curve(500,t=>{
    const a=t*tau
    return [16*Math.sin(a)**3, -13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a)]
  })],
  Orbit: [curve(1300,t=>[Math.sin(t*tau*7+Math.PI/4)*1.45, Math.sin(t*tau*10)])]
}

const icons={
  sailboat:['L 4 74 96 74 79 93 21 93 4 74','L 48 74 48 4 8 66 48 66','L 54 18 88 66 54 66 54 18'],
  mountain:['L 0 90 33 30 45 49 65 10 100 90 0 90','L 52 36 62 31 68 42 73 33 79 42'],
  star:['L 50 2 62 36 98 36 69 58 80 94 50 72 20 94 31 58 2 36 38 36 50 2'],
  house:['L 10 50 50 10 90 50 90 90 10 90 10 50 90 50','L 40 90 40 62 60 62 60 90'],
  tree:['L 50 2 26 35 38 35 15 62 30 62 7 85 45 85 45 98 55 98 55 85 93 85 70 62 85 62 62 35 74 35 50 2'],
  cat:['L 10 47 9 5 34 26 66 26 91 5 90 47','Q 10 47 5 96 50 96','Q 50 96 95 96 90 47','C 33 53 4','C 67 53 4','L 44 64 56 64 50 70 44 64','L 1 62 30 66','L 1 76 30 71','L 99 62 70 66','L 99 76 70 71'],
  smiley:['C 50 50 46','C 34 40 4','C 66 40 4','Q 25 60 50 89 75 60'],
  waves:['Q 0 50 12 34 25 50','Q 25 50 37 66 50 50','Q 50 50 62 34 75 50','Q 75 50 87 66 100 50'],
  sun:['C 50 50 29', ...Array.from({length:12},(_,i)=>{
    const xy=r=>[50+Math.round(r*Math.cos(i*tau/12)),50+Math.round(r*Math.sin(i*tau/12))]
    return 'L '+[...xy(37),...xy(48)].join(' ')
  })],
  bird:['Q 3 40 33 34 50 65','Q 50 65 67 34 97 40'],
  flower:Array.from({length:6},(_,i)=>'C '+Math.round(50+29*Math.cos(i*tau/6))+' '+Math.round(50+29*Math.sin(i*tau/6))+' 14').concat('C 50 50 14')
}
export const library=Object.keys(icons).concat(['heart','bloom','orbit'])

// The model can specify only geometry. No code, SVG, settings or device commands.
export function decodeArt(commands) {
  if (!Array.isArray(commands) || commands.length>100) throw Error('Expected a short list of drawing commands.')
  return commands.flatMap(command=>{
    if (typeof command!=='string' || command.length>1500) throw Error('Invalid drawing command.')
    const [op,...args]=command.trim().toUpperCase().split(/[ ,]+/)
    if (!args.every(v=>/^-?(?:\d+\.?\d*|\.\d+)$/.test(v) && Math.abs(Number(v))<=1000))
      throw Error('Invalid drawing coordinates.')
    const n=args.map(Number),[x,y,w,h]=n
    const name=op.toLowerCase()
    if (library.includes(name) && (n.length===3 || (n.length===4 && h>0)) && w>0) {
      const shape=icons[name]?decodeArt(icons[name]):examples[op[0]+name.slice(1)]
      const pts=shape.flat(), xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1])
      const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2
      const k=Math.min(w,h??w)/Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))
      return shape.map(path=>path.map(([a,b])=>[x+(a-cx)*k,y+(b-cy)*k]))
    }
    if (op==='L' && n.length>=4 && n.length%2===0)
      return [Array.from({length:n.length/2},(_,i)=>n.slice(2*i,2*i+2))]
    if (op==='C' && n.length===3 && w>0) return [oval(x,y,w,w)]
    if (op==='E' && n.length===4 && w>0 && h>0) return [oval(x,y,w,h)]
    if (op==='Q' && n.length===6) return [curve(48,t=>[0,1].map(i=>
      (1-t)**2*n[i]+2*t*(1-t)*n[i+2]+t*t*n[i+4]))]
    throw Error('Unrecognized geometry. Try a simpler prompt.')
  })
}
