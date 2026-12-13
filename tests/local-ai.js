import {generate} from '../ai.js'
import {plan,defaults} from '../public/motion.js'
for (const prompt of ['a simple sailboat with two triangular sails','a sailboat on waves with the sun above']) {
  const result=await generate(prompt,async (...args)=>{
    const r=await fetch(...args)
    if(r.ok) console.log(prompt,(await r.clone().json()).message.content)
    return r
  })
  console.log('Planned', plan(result,defaults).paths.length, 'strokes')
}
