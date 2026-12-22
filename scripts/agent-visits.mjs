// Run independently isolated visitor pages with the real renderer and input handlers.
/* global window */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const example = [27,43].map((seed,i) => ({
  seed, steps:[
    {press:'Enter quietly'}, {press:'Pause village'}, {action:'follow',value:i?'stoyan':'lamia'},
    {press:'Network'}, {press:'Sentiment'}, {press:'Trust'}, {press:'Chat'},
    {set:'Say something to',value:'How is the well?'}, {press:'Send to'}, {waitForReply:true},
    {press:'Settings'}, {set:'Villager thread trails',value:'true'}, {press:'Close'},
  ],
}));
const visits = process.argv[2] ? JSON.parse(await readFile(process.argv[2],'utf8')) : example;
const out = resolve(process.argv[3] || '/tmp/zmaiovo-visits-'+Date.now());
await mkdir(out);
const url = new URL(process.env.VILLAGE_URL || 'http://127.0.0.1:5174/');
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
const browser = await chromium.launch({channel:'chrome',headless:!process.env.SHOW_VILLAGE});
async function run({seed,steps},index) {
  const context = await browser.newContext({viewport:{width:1280,height:800}});
  const errors = [], log = [];
  let page;
  try {
    page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const address = new URL(url);
    address.searchParams.set('agent','1');
    address.searchParams.set('seed',String(seed));
    await page.goto(address.href);
    await page.waitForFunction(() => window.zmaiovo);
    const read = () => page.evaluate(() => window.zmaiovo.state());
    const initial = await read();
    assert.equal(initial.seed,seed);
    for (const step of steps) {
      if (step.waitForReply) await page.waitForFunction(() => !window.zmaiovo.state().waiting);
      else if (step.untilTurn !== undefined) await page.waitForFunction(n => window.zmaiovo.state().turn >= n, step.untilTurn);
      else if (step.waitMs !== undefined) await page.waitForTimeout(step.waitMs);
      else if (step.screenshot) await page.screenshot({path:resolve(out,index+'-'+log.length+'.png')});
      else await page.evaluate(async step => {
        const api = window.zmaiovo;
        const name = step.press ?? step.set;
        if (!name) return api.act(step);
        const controls = api.state().controls.filter(c => !c.disabled);
        const control = controls.find(c=>c.name===name) ?? controls.find(c=>c.name?.startsWith(name));
        if (!control) throw Error('Missing control '+name);
        return api.act({action:step.press?'press':'set',id:control.id,value:step.value});
      },step);
      const {turn,phase,camera,notice} = await read();
      log.push({step,turn,phase,camera,notice});
    }
    const final = await read();
    if (!process.argv[2]) {
      assert.equal(final.camera.following, index ? 'stoyan':'lamia');
      assert.equal(final.recent.at(-1).speaker,index ? 'Stoyan':'Lamia');
    }
    await page.screenshot({path:resolve(out,index+'.png')});
    await writeFile(resolve(out,index+'.json'),JSON.stringify({seed,log,final,errors},null,2));
    console.log(index, seed, final.phase, final.camera.following, out);
    assert.deepEqual(errors,[]);
  } catch (error) {
    await page?.screenshot({path:resolve(out,index+'-failed.png'),timeout:3000}).catch(() => {});
    await writeFile(resolve(out,index+'-failed.json'),JSON.stringify({
      seed,log,errors,step:steps[log.length],failure:String(error),
    },null,2));
    throw error;
  } finally { await context.close(); }
}
try {
  const results = await Promise.allSettled(visits.map(run));
  for (const result of results) if (result.status === 'rejected') { console.error(result.reason); process.exitCode = 1; }
} finally { await browser.close(); }
