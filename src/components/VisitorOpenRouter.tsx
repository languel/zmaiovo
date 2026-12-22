import { useEffect, useState, type RefObject } from 'react';
import { ChevronDown, Star } from 'lucide-react';
import { fetchTextCatalog, isOpenRouterModelId, readOpenRouterFavorites, saveOpenRouterFavorites, toggleOpenRouterFavorite, type OpenRouterModel } from '../app/openRouterModels';
import { openRouterProblemMessage, type createTemporaryKeySession } from '../app/visitorTemporaryKey';

const MANUAL = '__manual__';

export default function VisitorOpenRouter({ model, allowed, waiting, input, session, selected, choose }: {
  model: string | null;
  allowed: boolean;
  waiting: boolean;
  input: RefObject<HTMLInputElement>;
  session: ReturnType<typeof createTemporaryKeySession>;
  selected: string;
  choose: (id: string) => void;
}) {
  const [catalog, setCatalog] = useState<OpenRouterModel[]>([]);
  const [paid, setPaid] = useState<OpenRouterModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [favorites, setFavorites] = useState(readOpenRouterFavorites);
  const [manual, setManual] = useState(false);
  const [note, setNote] = useState('');
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;
    const timer = setTimeout(() => controller.abort(), 10_000);
    setLoading(true);
    setFailed(false);
    void fetchTextCatalog(controller.signal).then((models) => {
      if (!ignore) { setCatalog(models.free); setPaid(models.paid); }
    }).catch(() => { if (!ignore) setFailed(true); }).finally(() => {
      clearTimeout(timer);
      if (!ignore) setLoading(false);
    });
    return () => { ignore = true; clearTimeout(timer); controller.abort(); };
  }, [refresh]);

  const valid = isOpenRouterModelId(selected.trim());
  const favorite = favorites.includes(selected.trim());
  const premium = paid.some(m => m.id === selected);
  const isListed = premium || catalog.some(({ id }) => id === selected);
  // Keep a manual ID visible when returning to Settings, even outside the free catalog.
  const choosingManually = manual || (!!selected && !isListed && !favorite);
  const names = new Map([...catalog, ...paid].map(({ id, label }) => [id, label]));
  function apply() {
    const id = selected.trim();
    const key = input.current;
    const ok = model ? session.selectModel(id) : session.use(key?.value.trim() ?? '', id);
    if (key) key.value = '';
    setNote(ok ? '' : model ? 'Select a model ID.' : 'Enter an OpenRouter key and choose a model.');
  }

  async function testModel() {
    if (!model || selected.trim() !== model || testing || waiting) return;
    setTesting(true);
    setNote('');
    try {
      const result = await session.test();
      setNote(`Test passed · ${(result.durationMs / 1000).toFixed(1)}s`);
    } catch (error) {
      setNote(openRouterProblemMessage(error) ?? 'Test failed. Try again.');
    } finally {
      setTesting(false);
    }
  }

  return <>
    <label className="z-temp-field" htmlFor="z-router-model">Model</label>
    <div className="z-router-row">
      <div className="z-speaker-picker">
        <select id="z-router-model" value={choosingManually ? MANUAL : selected} disabled={waiting || testing} onChange={(event) => {
          const value = event.target.value;
          setManual(value === MANUAL);
          choose(value === MANUAL ? '' : value);
          setNote('');
        }}>
          <option value="">{loading ? 'Loading models…' : 'Choose a model'}</option>
          {favorites.length ? <optgroup label="Favorites">
            {favorites.map((id) => <option key={id} value={id}>{paid.some(m => m.id === id) ? names.get(id) + ' · Paid' : names.get(id) ?? id}</option>)}
          </optgroup> : null}
          {paid.length ? <optgroup label="OpenAI · Paid via OpenRouter">
            {paid.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </optgroup> : null}
          {catalog.length ? <optgroup label="Free text models">
            {catalog.filter(({ id }) => !favorites.includes(id)).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </optgroup> : null}
          <option value={MANUAL}>Enter model ID…</option>
        </select>
        <ChevronDown aria-hidden="true" />
      </div>
      <button type="button" className="z-router-star" aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
        title={favorite ? 'Remove from favorites' : 'Add to favorites'} aria-pressed={favorite} disabled={!valid}
        onClick={() => {
          const next = toggleOpenRouterFavorite(favorites, selected.trim());
          setFavorites(next);
          saveOpenRouterFavorites(next);
          if (!favorite) setManual(false);
        }}><Star aria-hidden="true" /></button>
    </div>
    {choosingManually ? <label className="z-temp-field" htmlFor="z-temporary-model">
      Model ID
      <input id="z-temporary-model" type="text" value={selected} placeholder="provider/model" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={165} disabled={waiting || testing} onChange={(event) => choose(event.target.value)} />
    </label> : null}
    {failed ? <p className="z-notice" role="status">Model list unavailable. <button type="button" className="underline" onClick={() => setRefresh((previous) => previous + 1)}>Retry</button></p> : null}
    {!failed && !loading && !catalog.length ? <p className="z-notice" role="status">No free text models listed.</p> : null}
    {premium && <p className="z-notice">Paid model. Use an OpenRouter key. Tests and village turns cost credits.</p>}
    {valid && !isListed ? <p className="z-notice">Not on the current free list. Check pricing before use.</p> : null}
    {!allowed ? <p className="z-notice" role="status">Use a normal browser tab to enter a key.</p> :
      model ? <div className="z-router-active">
        <p className="z-notice">Selected: {model}</p>
        {selected.trim() !== model ? <button type="button" className="z-brain-action" disabled={!valid || waiting || testing} onClick={apply}>Use model</button> :
          <button type="button" className="z-brain-action" disabled={waiting || testing} title="Send one test request, without story text" onClick={testModel}>{testing ? 'Testing…' : 'Test'}</button>}
        <button type="button" className="z-brain-action" disabled={testing} onClick={() => { session.clear(); setNote('Key cleared.'); }}>Forget key</button>
      </div> : <>
        <label className="z-temp-field" htmlFor="z-temporary-key">API key · this tab only
          <input id="z-temporary-key" ref={input} type="password" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={170} />
        </label>
        <button type="button" className="z-brain-action" disabled={!valid || waiting || testing} onClick={apply}>Use key for this visit</button>
      </>}
    {note ? <p className="z-notice" role="status">{note}</p> : null}
  </>;
}
