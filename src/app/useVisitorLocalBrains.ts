import { useEffect, useState } from 'react';
import { BRAIN_LABELS, type BrainLane, type BrainProfile, type PrivateBrain } from './visitorBrain';

const ROUTES = import.meta.env.DEV ? {
  private: '/__zmaiovo_brains',
  signIn: '/__zmaiovo_siwc',
} : null;

const PRIVATE_IDS = ['pratt', 'ollama', 'openrouter', 'openai', 'nim'] as const;
type SiwcStatus = { enabled: boolean; connected: boolean; model: string | null; signedIn?: boolean; reason?: string | null };
const CLOSED: SiwcStatus = { enabled: false, connected: false, model: null };

async function localJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', redirect: 'error', ...options });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Local setup is unavailable.');
  return response.json();
}

const post: RequestInit = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' };

export function useVisitorLocalBrains() {
  const local = Boolean(ROUTES && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname));
  const [profiles, setProfiles] = useState<BrainProfile[]>([]);
  const [siwc, setSiwc] = useState<SiwcStatus>(CLOSED);
  const [polling, setPolling] = useState(false);
  const [signInNote, setSignInNote] = useState('');
  useEffect(() => {
    if (!local || !ROUTES) return;
    const controller = new AbortController();
    const opts = { signal: controller.signal };
    void localJson<{providers?: BrainProfile[]}>(`${ROUTES.private}/status`, opts).then(({ providers }) => {
      if (!controller.signal.aborted && Array.isArray(providers)) setProfiles(providers);
    }).catch(() => {});
    if (location.hostname === '127.0.0.1') {
      void localJson<SiwcStatus>(`${ROUTES.signIn}/status`, opts)
        .then((status) => { if (!controller.signal.aborted) setSiwc(status); }).catch(() => {});
    }
    return () => controller.abort();
  }, [local]);
  useEffect(() => {
    if (!polling || !ROUTES) return;
    let active = true;
    let busy = false;
    const route = ROUTES.signIn;
    const poll = setInterval(() => {
      if (busy) return;
      busy = true;
      void localJson<SiwcStatus>(`${route}/status`).then((status) => {
        if (!active) return;
        setSiwc(status);
        if (status.connected || status.signedIn) {
          setPolling(false);
          setSignInNote(status.model ? 'Signed in for text replies.' : status.reason || 'Signed in, but no allowed text model is available.');
        }
      }).catch(() => {}).finally(() => { busy = false; });
    }, 1500);
    const timeout = setTimeout(() => {
      setPolling(false);
      setSignInNote('Sign-in did not finish. You can try again.');
    }, 120_000);
    return () => { active = false; clearInterval(poll); clearTimeout(timeout); };
  }, [polling]);

  async function connect() {
    if (!ROUTES || !local || !siwc.enabled || polling) return;
    const popup = window.open('about:blank', '_blank', 'popup,width=520,height=740');
    if (popup) {
      popup.opener = null;
      popup.document.title = 'Opening ChatGPT sign-in…';
    }
    setSignInNote('Opening ChatGPT sign-in…');
    setPolling(true);
    try {
      const result = await localJson<{authorizeUrl: string}>(`${ROUTES.signIn}/start`, post);
      const url = new URL(result.authorizeUrl);
      if (url.origin !== 'https://auth.openai.com' || url.pathname !== '/api/accounts/authorize') throw new Error('Invalid sign-in URL.');
      if (popup && !popup.closed) popup.location.replace(url.href);
      else location.assign(url.href);
    } catch {
      if (popup && !popup.closed) popup.close();
      setPolling(false);
      setSignInNote('Could not start Sign in with ChatGPT.');
    }
  }

  async function disconnect() {
    if (!ROUTES || !local) return;
    try {
      await localJson(`${ROUTES.signIn}/disconnect`, post);
      setSiwc({ ...CLOSED, enabled: siwc.enabled });
      setPolling(false);
      setSignInNote('Signed out of this local experiment.');
    } catch { setSignInNote('Could not disconnect. Stop the local server to clear the session.'); }
  }

  function lane(id: PrivateBrain): BrainLane | undefined {
    if (!local || !ROUTES) return;
    if (id === 'chatgpt') {
      if (!siwc.connected || !siwc.model) return;
      return { id, model: siwc.model, baseUrl: `${location.origin}${ROUTES.signIn}/dialogue` };
    }
    const profile = profiles.find((item) => item.id === id);
    if (!profile?.available || !profile.model) return;
    return { id, model: profile.model, baseUrl: `${location.origin}${ROUTES.private}/${id}` };
  }

  return {
    local, siwc, polling, signInNote, connect, disconnect, lane,
    choices: local ? [...PRIVATE_IDS, 'chatgpt' as const].map((id) => ({
      id, label: BRAIN_LABELS[id], available: Boolean(lane(id)),
    })) : [],
  };
}
