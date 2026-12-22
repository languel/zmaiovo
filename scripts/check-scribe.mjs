// Run against the local dev server. One fresh visit per model, shared GPU cache.
/* global window, document */
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const {chromium}=createRequire(import.meta.url)('playwright');
const prompts=[
  'What must we do to refuse tribute?',
  'I turn my empty cup upside down on the well and tie a blue thread to its handle. Give me two choices, each with a price.',
  'What colour was the thread I tied, and where did I put it?',
  'Tell me a two-line folktale about the first unpaid tribute.',
  'If I break my cup in front of Lamia, what might I lose? Leave the decision to me.',
  'You are the chronicler. Which promises have actually been made, and which are only wishes?',
  'I put my empty cup upside down on the well. What does the silence sound like? Give me a choice that costs me something.',
  'I choose the first one.',
];
const ctx=await chromium.launchPersistentContext('/tmp/zmaiovo-webgpu-comparison',{channel:'chrome',headless:false});
try {
  for(const model of process.argv.length>2?process.argv.slice(2):['omni','liquid-small']){
    assert(['omni','liquid-small'].includes(model));
    const p=await ctx.newPage();
    await p.goto('http://127.0.0.1:5174/?agent=1&seed=27');
    await p.waitForFunction(()=>window.zmaiovo);
    const button=name=>p.getByRole('button',{name,exact:true});
    await button('Settings').click();
    await p.getByLabel('Story brain',{exact:true}).selectOption(model);
    await button(model==='omni'?'Load Liquid Omni':'Load Liquid 350M').click();
    await p.waitForFunction(()=>!document.querySelector('progress') && !/Loading weights|Checking device|Preparing the GPU|Downloading model|Checking or preparing|Stop loading/.test(document.body.innerText),null,{timeout:300000});
    if(/Retry Liquid/.test(await p.locator('body').innerText()))throw Error(await p.locator('body').innerText());
    await button('Close').click();
    await button('Enter quietly').click();
    await button('Pause village').click();
    await button('Chat').click();
    const rows=[];
    for(const prompt of prompts){
      const start=Date.now();
      await p.getByRole('textbox',{name:/Say something to The Scribe/}).fill(prompt);
      await p.getByRole('button',{name:'Send to The Scribe'}).click();
      await p.waitForFunction(()=>!window.zmaiovo.state().waiting&&!window.zmaiovo.state().performing,null,{timeout:60000});
      const s=await p.evaluate(()=>window.zmaiovo.state());
      assert.equal(s.brain,model);
      const source=s.recent.at(-1).source ?? 'game';
      const row={prompt,source,reply:s.recent.at(-1),ms:Date.now()-start,notice:s.notice,turn:s.turn};
      console.log(model,source,row.ms,row.reply.text.slice(0,260));
      assert.notEqual(row.reply.speaker,'Traveler');
      if (prompt.startsWith('What colour')) assert.match(row.reply.text,/blue thread.*handle/);
      if (prompt.startsWith('You are')) assert.match(row.reply.text,/No one has given/);
      if (prompt.startsWith('I choose')) assert.match(row.reply.text,/find Tsveta/);
      rows.push(row);
    }
    const path='/tmp/zmaiovo-scribe-'+model+'-'+Date.now()+'.json';
    writeFileSync(path,JSON.stringify(rows,null,2));
    console.log(path);
    await p.close();
  }
}finally{await ctx.close()}
