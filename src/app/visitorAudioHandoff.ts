type SessionMode = 'auto' | 'playback' | 'play-and-record' | 'ambient' | 'transient' | 'transient-solo';

/** Select the village playback route on entry and restore it after interruptions. */
export function createVisitorAudioHandoff(options: {
  session: () => { type: SessionMode } | undefined;
  visible: () => boolean;
  resume: () => void;
}) {
  let sound = false;
  let capturing = false;
  let usedMic = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function select(type: SessionMode) {
    try {
      const session = options.session();
      if (session) session.type = type;
    } catch {
      // Audio Session is optional, and some embedded browsers reject its setter.
    }
  }

  function recover() {
    if (capturing || !options.visible()) return;
    if (sound) {
      select('playback');
      options.resume();
    } else if (usedMic) {
      // Ask Safari to leave its capture route, without enabling village audio.
      select('playback');
      select('auto');
    }
  }

  return {
    playback(on: boolean) {
      sound = on;
      clearTimeout(retry);
      if (capturing) return;
      // Run synchronously in the sound button's tap, before creating the
      // AudioContext. An active Web Audio clock alone does not select media output.
      if (on) select('playback');
      else select('auto');
    },
    capture() {
      clearTimeout(retry);
      usedMic = true;
      capturing = true;
      // The browser owns SpeechRecognition capture. Don't force play-and-record:
      // recent Safari versions can lose recognition results in that mode.
      select('auto');
    },
    release() {
      if (!capturing) return;
      capturing = false;
      recover();
      // SpeechRecognition can report end before iOS finishes tearing down its mic.
      // A fresh capture or manual sound toggle cancels this retry.
      retry = setTimeout(recover, 320);
    },
    foreground: recover,
    dispose() {
      clearTimeout(retry);
      if (sound || usedMic) select('auto');
      capturing = false;
    },
  };
}

export function visitorBrowserAudioSession(browser: Navigator) {
  return (browser as Navigator & { audioSession?: { type: SessionMode } }).audioSession;
}
