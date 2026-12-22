/* global document, window */
import {createRequire} from 'node:module'
import {strict as assert} from 'node:assert'
const {chromium}=createRequire(import.meta.url)('playwright')
const b=await chromium.launch({channel:'chrome',args:['--enable-experimental-web-platform-features','--enable-blink-features=WebMCP,WebMCPTesting']})
try {
const p=await b.newPage()
p.on('pageerror',e=>console.log(e.message))
await p.goto('http://127.0.0.1:5174/?agent=1')
await p.waitForFunction(()=>window.zmaiovo)
const [names,role,answer,last]=await p.evaluate(async()=>{
const mc=document.modelContext
const tools=()=>mc.getTools()
const call=async(name,args={})=>{
const tool=(await tools()).find(t=>t.name==='zmaiovo_'+name)
const result=await mc.executeTool(tool,args)
const data=typeof result==='string'?JSON.parse(result):result
return JSON.parse(data.content[0].text)
}
const ctrl=async(name,value)=>{
 const c=(await call('state')).controls.find(c=>c.name?.startsWith(name))
 if(!c)throw Error('no '+name)
 return call('act',{action:value?'set':'press',id:c.id,...(value?{value}:{})})
}
await ctrl('Enter quietly');await ctrl('Pause village');await ctrl('Settings')
await ctrl('Story brain','browser-agent');await ctrl('Close');await ctrl('Chat');await ctrl('Say something','How is the well?');await ctrl('Send to')
const turn=await call('read_turn')
const text='Baba Rada can count each jar while Lamia lets the households draw water from the well.'
const reply=await call('answer_turn',{id:turn.id,text})
await new Promise(r=>setTimeout(r,300))
return [(await tools()).map(t=>t.name),turn.role,reply,(await call('state')).recent.at(-1)]
})
assert.equal(names.length,4)
assert.equal(role,'Scribe')
assert.equal(answer.accepted,true)
assert.match(last.text,/Baba Rada can count each jar/)
console.log(names,last)
}finally{await b.close()}
