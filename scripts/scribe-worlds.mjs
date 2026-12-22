/* global window */
// Long-running WebGPU integration check. JSONL is flushed per turn, including discarded takes.
import { createRequire } from 'node:module';
import { appendFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const {chromium}=createRequire(import.meta.url)('playwright');
const base = new URL(process.env.VILLAGE_URL || 'http://127.0.0.1:5174/');
assert(['localhost','127.0.0.1'].includes(base.hostname));
const path=process.argv[2] || '/tmp/worlds-'+Date.now()+'.jsonl';
const seeds=(process.env.SEEDS || '27,43,71').split(',').map(Number);
const turns=Number(process.env.TURNS||45);
assert(seeds.every(n=>Number.isSafeInteger(n)&&n>0)&&Number.isInteger(turns)&&turns>0&&turns<=1000);
writeFileSync(path,'',{flag:'wx'});
const ctx=await chromium.launchPersistentContext(process.env.SCRIBE_PROFILE || '/tmp/zmaiovo-webgpu-comparison',
  {channel:'chrome',headless:false,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
try{
  const p=await ctx.newPage();
  await p.goto(base.href);
  await p.exposeFunction('recordBeat',row=>{
    appendFileSync(path,JSON.stringify(row)+'\n');
    if(row.turn%10===0||row.turn===turns)console.log(new Date().toISOString(),row.seed,row.turn);
  });
  await p.evaluate(async ({seeds,turns})=>{
    const {SocialVillage}=await import('/src/app/social/simulation.ts');
    const {perform,rolePrompt}=await import('/src/app/social/brain.ts');
    const {omniEngine}=await import('/src/ai/omniEngine.ts');
    const {brainRouter}=await import('/src/ai/brainRouter.ts');
    const {DEFAULT_MODEL_SETTINGS}=await import('/src/data/defaultData.ts');
    const {OMNI_MODEL,replyBrainSettings}=await import('/src/app/visitorBrain.ts');
    const {scribeIntent}=await import('/src/app/scribeDirector.ts');
    await omniEngine.load(OMNI_MODEL,undefined,{remember:false});
    const settings=replyBrainSettings(DEFAULT_MODEL_SETTINGS,{id:'omni'});
    const requests={
      9:['tsveta','reason'],12:['stoyan','reason'],15:['kuker-marin','hope'],20:['samodiva-raina','hope'],
      25:['stoyan','bargain'],30:['tsveta','hope'],35:['kuker-marin','reason'],40:['stoyan','hope'],
    };
    const questions=[
      'What is at stake if we refuse tribute?',
      'I set a chipped cup on the stone. What can I do?',
      'Is river water safe to drink yet?',
      'Tell a fable about the sound of an empty mill.',
      'If I take the first jar, what might it cost me?',
      'Did the village actually refuse tribute?',
      'What does the blue thread mean to you?',
      'Who needs convincing at the well?',
      'What might happen if the bells fall silent?',
    ];
    for(const seed of seeds){
      const v=new SocialVillage(seed),history=[];
      for(let t=0;t<turns;t++){
        const start=v.lines.length,calls=[];
        const think=async(system,task)=>{
          const answer=await brainRouter.socialText(system,task,settings);
          if(!answer||answer.source!=='lfm3-omni')throw Error('WebGPU unavailable');
          calls.push({text:answer.text,ms:Math.round(answer.durationMs)});
          return answer.text;
        };
        let move;
        const appeal=requests[t%45];
        if(appeal&&v.talk({type:'appeal',target:appeal[0],proposal:'revolt',mode:appeal[1]}))move={appeal};
        else await v.step(async(person,options)=>{
          const reply=await think(rolePrompt(v,person),'Choose your next move and whom to seek out. A distant listener costs walking time. Reply with one number only.\n'+options.map((s,i)=>i+1+'. '+s).join('\n'));
          const i=Number(reply.trim().match(/^([1-5])(?:[.)]|$)/)?.[1])-1;
          move={person,chosen:options[i],valid:!!options[i],i};
          return i;
        });
        if(v.turn!==t+1)throw Error('Village failed to advance');
        const canonical=v.lines.slice(start).map(line=>line.text);
        const before=JSON.stringify(v.publicPlans);
        await perform(v,start,think,'Omni',()=> 'lfm3-omni',true);
        if(JSON.stringify(v.publicPlans)!==before)throw Error('Dialogue changed an outcome');
        let scribe;
        if(v.turn%5===0){
          const prompt=questions[(v.turn/5-1)%questions.length];
          const guidance=scribeIntent(prompt)==='record'?v.answer(prompt):undefined;
          const result=await brainRouter.generateNarratorReply({prompt,history,plans:v.scribePlans,
            social:v.describe(),guidance,sceneContext:guidance||v.describe(),settings});
          history.push({source:'human-text',text:prompt},{scribeReply:true,text:result.text});
          scribe={prompt,text:result.text,source:result.source};
        }
        await window.recordBeat({seed,turn:v.turn,canonical,move,calls,scribe,plans:v.publicPlans,
          lines:v.lines.slice(start).map(({brain,speaker,text})=>({brain,speaker,text}))});
      }
    }
  },{seeds,turns});
}finally{await ctx.close()}
