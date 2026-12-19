type RecognitionEvent = { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> };

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type Browser = {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export const DRAFT_LIMIT = 280;
export type DictationStage = 'starting' | 'listening' | 'finishing' | 'idle';

export function dictationConstructor(browser: Browser) {
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export function appendDictation(draft: string, transcript: string) {
  const clean = transcript.trim().replace(/\s+/g, ' ');
  if (!clean) return draft;
  const gap = draft && !/\s$/.test(draft) ? ' ' : '';
  return (draft + gap + clean).slice(0, DRAFT_LIMIT);
}

function failureMessage(error: string) {
  if (error === 'not-allowed' || error === 'service-not-allowed') return 'Dictation isn’t available here. Check your mic permission or try Safari. You can still type.';
  if (error === 'audio-capture') return 'No microphone is available. You can still type.';
  if (error === 'no-speech') return 'I didn’t catch that. Tap the mic to try again.';
  return 'Dictation didn’t work this time. Try again or type your message.';
}

/** One short utterance, with no audio recorded or stored by Zmaiovo. */
export function createDictation(
  RecognitionClass: new () => Recognition,
  language: string,
  ui: { stage: (stage: DictationStage) => void; text: (text: string, autoSend: boolean) => void; note: (note: string) => void },
) {
  let active: Recognition | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let finalText = '';
  let stopping = false;

  function finish(rec: Recognition, abort = false, deliver = true) {
    if (active !== rec) return;
    active = null;
    clearTimeout(timer);
    rec.onstart = rec.onend = rec.onresult = rec.onerror = null;
    if (abort) {
      try { rec.abort(); } catch { /* browser already ended capture */ }
    }
    ui.stage('idle');
    if (deliver && finalText) ui.text(finalText, !abort && !stopping);
  }

  function stop() {
    const rec = active;
    if (!rec || stopping) return;
    stopping = true;
    ui.stage('finishing');
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!finalText) ui.note('I didn’t catch that. Tap the mic to try again.');
      finish(rec, true);
    }, 3000);
    try { rec.stop(); } catch {
      if (!finalText) ui.note(failureMessage('unknown'));
      finish(rec, true);
    }
  }

  return {
    start() {
      if (active) return;
      finalText = '';
      stopping = false;
      ui.note('');
      let rec: Recognition;
      try { rec = new RecognitionClass(); } catch {
        ui.note(failureMessage('unknown'));
        return;
      }
      active = rec;
      rec.lang = language || 'en';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onstart = () => { if (active === rec && !stopping) ui.stage('listening'); };
      rec.onresult = ({ results }) => {
        if (active !== rec || finalText) return;
        const transcript = Array.from(results).filter((r) => r.isFinal).map((r) => r[0].transcript).join(' ').trim();
        if (!transcript) return;
        finalText = transcript;
        // Keep a draft if the browser returns text but never ends capture.
        clearTimeout(timer);
        timer = setTimeout(() => finish(rec, true), 3000);
      };
      rec.onerror = ({ error }) => {
        if (active !== rec) return;
        if (!finalText) ui.note(failureMessage(error));
        finish(rec, true);
      };
      rec.onend = () => {
        if (active !== rec) return;
        if (!finalText) ui.note('I didn’t catch that. Try Safari or type your message.');
        finish(rec);
      };
      ui.stage('starting');
      timer = setTimeout(stop, 18_000);
      try { rec.start(); } catch {
        ui.note(failureMessage('unknown'));
        finish(rec, true);
      }
    },
    stop,
    cancel() { if (active) finish(active, true, false); },
  };
}
