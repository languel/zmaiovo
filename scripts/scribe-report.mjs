// Inspect JSONL from scribe-lab and scribe-worlds. Model latency excludes authored replies.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

function timings(samples) {
  if (!samples.length) return {};
  const times = samples.map(s => s.ms ?? s.durationMs).sort((a,b)=>a-b);
  const n = times.length;
  return {
    calls:n, medianMs:(times[Math.floor((n-1)/2)]+times[Math.floor(n/2)])/2,
    p95Ms:times[Math.ceil(.95*n)-1],
    meanWords:Math.round(samples.reduce((n,s)=>n+s.text.trim().split(/\s+/).length,0)/n),
  };
}

function lab(rows) {
  for (const engine of new Set(rows.map(r=>r.engine))) {
    const trials = rows.filter(r=>r.engine===engine);
    const authored = trials.filter(r=>!r.calls.length);
    const generated = trials.filter(r=>r.calls.length);
    console.log({engine, trials:trials.length, authored:authored.length,
      generatedKept:generated.filter(r=>r.source!=='story-sim').length,
      ...timings(generated.flatMap(r=>r.calls))});
  }
}

function world(rows) {
  for (const seed of new Set(rows.map(r=>r.seed))) {
    const turns=rows.filter(r=>r.seed===seed);
    assert(turns.every((r,i)=>r.turn===i+1),'Missing or duplicate turn');
    const decisions=turns.filter(r=>r.move?.person);
    const lines=turns.flatMap(r=>r.lines).filter(l=>l.brain);
    const scribes=turns.filter(r=>r.scribe);
    console.log({seed, turns:turns.length,
      firstRefusal:turns.find(r=>r.plans.revolt.enacted)?.turn ?? null,
      invalidMoves:decisions.filter(r=>!r.move.valid).length, decisions:decisions.length,
      generatedLines:lines.filter(l=>l.brain==='Omni').length, attemptedLines:lines.length,
      scribeSources:scribes.map(r=>r.scribe.source),
      village:timings(turns.flatMap(r=>r.calls))});
    if (process.env.READ_SCENES) for (const r of scribes) console.log(r.turn,r.scribe.prompt,r.scribe.text);
  }
}
assert(process.argv.length>2,'Supply paths to scribe-lab or scribe-worlds JSONL logs');
for (const file of process.argv.slice(2)) {
  const rows=readFileSync(file,'utf8').trim().split('\n').map(l=>JSON.parse(l));
  console.log(file);
  if (rows[0].engine) lab(rows);
  else world(rows);
}
