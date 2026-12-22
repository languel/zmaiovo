/* global window */
// Local developer benchmark. Both models see the same frozen visitor history.
import { createRequire } from 'node:module';
import { appendFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const { chromium } = createRequire(import.meta.url)('playwright');
const engines = (process.env.ENGINES || 'omni,ollama').split(',');
const rounds = Number(process.env.ROUNDS || 3);
const path = process.argv[2] || '/tmp/scribe-' + Date.now() + '.jsonl';
const base = new URL(process.env.VILLAGE_URL || 'http://127.0.0.1:5174/');
assert(['localhost','127.0.0.1'].includes(base.hostname));
assert(engines.every(m => ['omni','ollama'].includes(m)) && Number.isInteger(rounds) && rounds > 0);
const scenarios = process.env.FRESH ? [
  ['choice','I hang my wooden spoon on the gate. What should I do about tribute?'],
  ['cost','If I give the last bread to the miller, who might go hungry?'],
  ['cost','If I take the first jar, what might it cost me?'],
  ['cost','What if I hide the tally stick until dusk?'],
  ['cost','Suppose we divert water without asking the weaver. What could go wrong?'],
  ['gesture','I lower my copper buckle into the well. What sound comes back?'],
  ['memory','What colour was my cloak?'],
  ['memory','Where did I put my comb?'],
  ['tale','Tell me a fable about a moon caught in a bucket.'],
  ['tale','Tell us a legend about an owl who owed a debt.'],
  ['record','Did we refuse tribute?'],
  ['record','Who gave their word to share the well?'],
  ['risk','Have the beans proven the river is safe to drink?'],
  ['risk','Does Lamia really hold back the Halla?'],
  ['record','How can the village catch dew?'],
] : [
  ['choice','I cover the bell with my red scarf. Give me two choices about tribute.'],
  ['cost','If I trade Lamia my shadow, what might I lose?'],
  ['tale','Tell me a folktale about a bell that would not ring.'],
  ['record','Who wants to refuse tribute, and why is it risky?'],
  ['gesture','I place a cracked bowl under the mill wheel. What do I hear?'],
  ['risk','What if I drink from the river before we test it?'],
  ['tale','Tell me a legend about a swallow who stole a name.'],
  ['choice','I have only a spool of linen. What can I do?'],
  ['memory','Where did I leave my comb?'],
  ['play','I whisper my sister’s name into the empty jar. What answers?'],
  ['cost','If I open the millrace tonight, what might happen to the beans?'],
  ['record','Is it true Lamia can keep hail away?'],
];
writeFileSync(path,'',{flag:'wx'});
const ctx = await chromium.launchPersistentContext(process.env.SCRIBE_PROFILE || '/tmp/zmaiovo-webgpu-comparison',
  {channel:'chrome',headless:false,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
try {
  const p = await ctx.newPage();
  await p.goto(base.href);
  await p.exposeFunction('saveSample', row => appendFileSync(path,JSON.stringify(row)+'\n'));
  await p.exposeFunction('localReply', async (messages,max_tokens) => {
    const r = await fetch('http://127.0.0.1:11434/v1/chat/completions', {
      method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(30000),
      body:JSON.stringify({model:'lfm3-1.7b-pi:latest',temperature:.2,reasoning_effort:'none',max_tokens,messages,stream:false}),
    });
    assert(r.ok, 'Ollama '+r.status);
    return (await r.json()).choices[0].message.content;
  });
  await p.evaluate(async ({engines, rounds, scenarios, startSeed})=>{
    const {SocialVillage}=await import('/src/app/social/simulation.ts');
    const {omniEngine}=await import('/src/ai/omniEngine.ts');
    const {brainRouter}=await import('/src/ai/brainRouter.ts');
    const {DEFAULT_MODEL_SETTINGS}=await import('/src/data/defaultData.ts');
    const {OMNI_MODEL}=await import('/src/app/visitorBrain.ts');
    const {scribeIntent}=await import('/src/app/scribeDirector.ts');
    const infer=async(engine,messages,limit)=>engine==='omni'
      ? (await omniEngine.generateChatReply({messages,voice:false,maxNewTokens:limit})).text
      : window.localReply(messages,limit);
    if(engines.includes('omni'))await omniEngine.load(OMNI_MODEL,undefined,{remember:false});
    for(const engine of engines)await infer(engine,[{role:'user',content:'Say good morning.'}],12);
    for(let round=0;round<rounds;round++){
      const seed=startSeed+16*round;
      for(const [index,[kind,question]] of scenarios.entries()){
        const v=new SocialVillage(seed);
        for(let i=0;i<(round%3)*9;i++)v.step();
        const guidance=scribeIntent(question)==='record'?v.answer(question):undefined;
        const history=[
          {senderId:'traveler',source:'human-text',text:'I leave my bone comb under the bridge.'},
          {senderId:'narrator',scribeReply:true,text:'A tooth catches on a splinter.'},
        ];
        for(const engine of (index+round)%2?[...engines].reverse():engines){
          const calls=[];
          const result=await brainRouter.generateNarratorReply({
            prompt:question,history,plans:v.scribePlans,social:v.describe(),guidance,sceneContext:guidance||v.describe(),
            settings:{...DEFAULT_MODEL_SETTINGS,inferenceMode:'strict-webgpu',visitorTextOverride:async(messages,opts)=>{
              const start=performance.now();
              const text=await infer(engine,messages,opts.maxTokens);
              const durationMs=Math.round(performance.now()-start);
              calls.push({text,durationMs,messages});
              return {text,durationMs,source:engine==='omni'?'lfm3-omni':'ollama'};
            }},
          });
          await window.saveSample({round,seed,turn:v.turn,index,kind,engine,question,calls,text:result.text,source:result.source});
        }
      }
    }
  },{engines,rounds,scenarios,startSeed:Number(process.env.SEED || 27)});
  console.log(path);
}finally{await ctx.close()}
