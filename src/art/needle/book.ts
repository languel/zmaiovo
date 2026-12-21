import { balkanVariant, balkanLooks, lamiaLooks, visitorLooks } from './balkan';
import { assign, ensemble, performerFor, readCasting, writeCasting } from './casting';
import { sampler } from './sampler';
import type { FigureView } from '../figures';
import { assembled, costume, wardrobe, type Character } from './costumes';
import { makePattern, patterns } from './patterns';
import { swatch, type Work } from './work';

type Sample = {
  id: string;
  name: string;
  group: string;
  refs: readonly number[];
  width: number;
  height: number;
  person?: Character;
  variant?: number;
  night?: boolean;
  make: (seed: number, view: FigureView) => Work;
};
const cast: Sample[] = wardrobe.flatMap((person) =>
  person.looks.map((name, variant) => ({
    id: person.id + '-' + variant,
    name,
    group: person.name,
    refs: person.refs,
    width: 224,
    height: 222,
    person,
    variant,
    make: (_seed: number, view: FigureView) => assembled(costume(person, variant, view)),
  })),
);
function sampleFor(id: string, offset = 0, labels?: readonly [string, string]): Sample {
  const person = wardrobe.find((p) => p.id === id)!;
  const variant = balkanVariant + offset;
  return {
    id: id + '-balkan-' + offset,
    name: labels?.[1] ?? balkanLooks[person.id],
    group: labels?.[0] ?? person.name,
    refs: person.refs,
    width: 224,
    height: 222,
    person,
    variant,
    make: (_seed, view) => assembled(costume(person, variant, view)),
  };
}
const balkan = ['baba-rada', 'stoyan', 'kuker-marin', 'lamia', 'samodiva-raina', 'tsveta', 'human-visitor'].map((id) =>
  sampleFor(id),
);
const serpents = lamiaLooks.map((labels, i) => sampleFor('lamia', i, labels));
const visitors = visitorLooks.map((labels, i) => sampleFor('human-visitor', i, labels));
const needle: Sample[] = patterns.map(([id, name, group, refs, night]) => ({
  id,
  name,
  group,
  refs,
  night,
  width: group === 'Borders' ? 360 : 210,
  height: group === 'Borders' ? 128 : 210,
  make: (seed) => makePattern(id, seed),
}));
const el = (id: string) => document.getElementById(id)!;
const select = (id: string) => el(id) as HTMLSelectElement;
const book = el('collection'),
  dialog = document.querySelector('dialog')!,
  filter = select('filter');
const seed = el('seed') as HTMLInputElement;
const ground = select('ground'),
  view = select('view');
let chosen = readCasting(new URLSearchParams(location.search));
const visit = el('visit') as HTMLAnchorElement;
let collection = location.hash === '#needlework' ? needle
  : location.hash === '#cast' || (!location.hash && new URLSearchParams(location.search).get('cast') === 'classic') ? cast : balkan;
let current: Sample, work: Work;

function outfit() {
  const url = new URL('./', location.href);
  writeCasting(url.searchParams, chosen);
  for (const { id } of wardrobe) {
    const choice = chosen[id];
    for (const b of document.querySelectorAll<HTMLButtonElement>(`button[data-person="${id}"]`)) {
      const wearing = choice.design === id && Number(b.dataset.variant) === choice.variant;
      b.ariaPressed = String(wearing);
      b.textContent = wearing ? '✓ Worn' : 'Wear';
    }
  }
  visit.href = url.href;
  history.replaceState(
    null,
    '',
    location.pathname + url.search + (collection === needle ? '#needlework' : collection === balkan ? '#balkan' : '#cast'),
  );
}
function wear(sample: Sample) {
  if (!sample.person) return;
  chosen = assign(chosen, sample.person.id, performerFor(sample.person.id, sample.variant!));
  outfit();
}
function sampleSeed() {
  return Math.max(0, Math.min(99999, Math.floor(seed.valueAsNumber || 0)));
}
function preview() {
  const { person, width, height, refs, group, name } = current;
  el('name').textContent = person ? performerFor(person.id, current.variant!).name : name;
  el('detail').textContent = (person ? name + ' · ' : '') + group + '   ·   Ref. ' + refs.join(', ');
  el('preview').dataset.ground = ground.value;
  work = current.make(sampleSeed(), view.value.toLowerCase() as FigureView);
  el('preview').replaceChildren(swatch(work, width, height, 4));
  el('count').textContent = work.strands.length.toLocaleString() + ' stitches';
  el('direction').hidden = el('wear').hidden = !person;
  el('variation').hidden = !!person;
}
function inspect(sample: Sample) {
  current = sample;
  view.selectedIndex = 0;
  ground.value = sample.night ? 'Night' : 'Linen';
  seed.value = '7';
  preview();
  dialog.showModal();
}
function render() {
  book.replaceChildren();
  if (collection === balkan) {
    for (const [title, items, key] of [
      ['Balkan cast', balkan, 'sheet'],
      ['Lamia variations', serpents, 'lamia'],
      ['Travelers & villagers', visitors, 'visitors'],
    ] as const) {
      const tools = document.createElement('div');
      tools.className = 'sheet-tools';
      tools.innerHTML =
        '<h2>' +
        title +
        '</h2><button id="' +
        key +
        'PNG">↓ Sheet PNG</button>' +
        (items === balkan ? '<button class="primary" id="allBalkan">Try all in village ↗</button>' : '');
      const scroller = document.createElement('div');
      scroller.className = 'scroll-sheet';
      const sheet = sampler(items, (i) => inspect(items[i]));
      scroller.append(sheet);
      book.append(tools, scroller);
      scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
      el(key + 'PNG').onclick = () =>
        sheet.querySelector('canvas')!.toBlob((blob) => {
          if (blob) save(blob, 'Zmaiovo-' + key + '.png');
        });
    }
    el('allBalkan').onclick = () => {
      chosen = ensemble();
      outfit();
      location.href = visit.href;
    };
    outfit();
    return;
  }
  for (const group of new Set(collection.map((s) => s.group))) {
    if (filter.value && filter.value !== group) continue;
    const section = document.createElement('section');
    const items = collection.filter((s) => s.group === group);
    section.innerHTML =
      '<div><h2>' +
      group +
      '</h2><span class="small">' +
      (collection === cast ? 'Ref. ' + items[0].refs.join(', ') : items.length + ' motifs') +
      '</span></div><div class="rack"></div>';
    book.append(section);
    for (const sample of items) {
      const fig = document.createElement('figure');
      const { name, person, variant, width, height } = sample;
      fig.innerHTML =
        '<button class="cloth" aria-label="Inspect ' +
        name +
        '"></button><figcaption class="caption"><button>' +
        (person ? performerFor(person.id, variant!).name + ' · ' : '') + name +
        '</button></figcaption>';
      const plate = fig.querySelector('button')!;
      plate.dataset.ground = sample.night ? 'Night' : 'Linen';
      plate.append(swatch(sample.make(7, 'front'), width, height, 2));
      fig.querySelectorAll('button').forEach((b) => (b.onclick = () => inspect(sample)));
      const label = document.createElement(person ? 'button' : 'span');
      if (person) {
        label.className = 'pick';
        label.dataset.person = person.id;
        label.dataset.variant = String(variant);
        label.onclick = () => wear(sample);
      } else {
        label.className = 'small';
        label.textContent = 'Ref. ' + sample.refs.join(', ');
      }
      fig.querySelector('figcaption')!.append(label);
      section.querySelector('.rack')!.append(fig);
    }
  }
  outfit();
}
function switchTo(next: Sample[]) {
  collection = next;
  filter.hidden = next === balkan;
  el('balkan').ariaPressed = String(next === balkan);
  el('cast').ariaPressed = String(next === cast);
  el('stitches').ariaPressed = String(next === needle);
  filter.replaceChildren(new Option(next === cast ? 'All cast' : 'All motifs', ''));
  for (const name of new Set(next.map((s) => s.group))) filter.add(new Option(name, name));
  render();
}
el('balkan').onclick = () => switchTo(balkan);
el('cast').onclick = () => switchTo(cast);
el('stitches').onclick = () => switchTo(needle);
filter.onchange = render;
ground.onchange = view.onchange = seed.oninput = preview;
el('close').onclick = () => dialog.close();
el('wear').onclick = () => {
  wear(current);
  dialog.close();
  location.href = visit.href;
};
function download(blob: Blob, suffix: string) {
  save(blob, current.id + '-' + (current.person ? view.value.toLowerCase() : sampleSeed()) + '.' + suffix);
}
function save(blob: Blob, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
el('png').onclick = () =>
  el('preview')
    .querySelector('canvas')!
    .toBlob((b) => {
      if (b) download(b, 'png');
    });
el('json').onclick = () =>
  download(
    new Blob(
      [
        JSON.stringify({
          id: current.id,
          refs: current.refs,
          seed: current.person ? 7 : sampleSeed(),
          view: view.value,
          width: current.width,
          height: current.height,
          strands: work.strands,
        }),
      ],
      { type: 'application/json' },
    ),
    'json',
  );
el('svg').onclick = () => {
  const { width: w, height: h } = current;
  const paths = work.strands
    .map(
      ([x, y, u, v, c, r]) =>
        `<path d="M${x.toFixed(2)} ${y.toFixed(2)}L${u.toFixed(2)} ${v.toFixed(2)}" stroke="#${c}" stroke-width="${r.toFixed(2)}"/>`,
    )
    .join('\n');
  download(
    new Blob(
      [`<svg xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" viewBox="${-w / 2} ${-h / 2} ${w} ${h}">${paths}</svg>`],
      { type: 'image/svg+xml' },
    ),
    'svg',
  );
};
el('needleCount').textContent = String(needle.length);
el('castCount').textContent = String(cast.length);
switchTo(collection);
