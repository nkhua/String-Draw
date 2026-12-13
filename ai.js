import { decodeArt, library } from './public/art.js'
import { validate } from './public/motion.js'

const base = 'http://127.0.0.1:11434/api/'
const model = process.env.STRING_DRAW_MODEL || 'qwen2.5vl:3b'
export async function status() {
  try {
    const r=await fetch(base+'tags',{signal:AbortSignal.timeout(2000)})
    const installed=(await r.json()).models.some(m=>m.name===model)
    return {model,installed}
  } catch {return {model,installed:false}}
}

const format={type:'object',properties:{lines:{type:'array',minItems:1,maxItems:10,items:{
  type:'object',properties:{shape:{type:'string',enum:[...library,'L','C','E','Q']},
    coords:{type:'string'}},
  required:['shape','coords']
}}},required:['lines']}
const instructions = `Compose a plotter drawing. Return JSON containing an array of drawing commands.
Use these pre-drawn icons wherever possible: ${library.join(', ')}.
Each icon has coords "centerX centerY size". A fourth number optionally limits height. Canvas 100 x 100, x right and y DOWN. Use one command per object. Pick the matching icons and arrange them.
Example: a house with a pine tree on its left and sunshine above -> {"lines":[{"shape":"house","coords":"65 65 56"},{"shape":"tree","coords":"21 66 49"},{"shape":"sun","coords":"28 16 24"}]}.
Example: a cat -> {"lines":[{"shape":"cat","coords":"50 50 90"}]}.
For subjects missing from the icon list only, draw with these commands:
L x1 y1 x2 y2 ... draws one connected polyline. Repeat first point to close a polygon.
C x y radius draws a circle. E x y radiusX radiusY draws an ellipse.
Q startX startY controlX controlY endX endY draws one quadratic curve.
Use 1-8 commands. Draw only the requested subject.`

export async function generate(prompt,request=fetch,signal) {
  if (typeof prompt!=='string' || !prompt.trim() || prompt.length>400) throw Error('Describe a drawing in 1–400 characters.')
  const messages=[{role:'system',content:instructions},{role:'user',content:prompt}]
  for (let attempt=0;attempt<2;attempt++) {
    const r=await request(base+'chat',{method:'POST',headers:{'Content-Type':'application/json'},
      signal:AbortSignal.any([AbortSignal.timeout(90000),...(signal?[signal]:[])]),
      body:JSON.stringify({model,stream:false,format,messages,options:{temperature:.15,repeat_penalty:1.12,seed:42,num_predict:600,num_ctx:4096}})})
    if (!r.ok) throw Error('Open Ollama and check that '+model+' is available.')
    const {message}=await r.json()
    try {
      const commands=JSON.parse(message.content).lines.map(({shape,coords})=>shape+' '+coords)
      return validate(decodeArt([...new Set(commands)]))
    } catch {
      messages.push({role:'user',content:'Simplify. Only L polylines with pairs of numbers and C circles with three numbers. Return the lines array.'})
    }
  }
  throw Error('The model returned invalid geometry twice. Try a simpler subject.')
}
