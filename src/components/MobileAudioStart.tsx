import { useEffect, useRef } from 'react';
import { Volume2 } from 'lucide-react';

export function MobileAudioStart({ worldName, onChoose }: {
  worldName: string;
  onChoose: (sound: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="mobile-entry-title"
      onCancel={(event) => { event.preventDefault(); onChoose(false); }}
      style={{ position: 'fixed', width: 'calc(100% - 2rem)' }}
      className="rushnyk-card m-auto max-w-sm overflow-visible rounded-sm bg-card p-5 text-ink shadow-lg backdrop:bg-black/35"
    >
      <h1 id="mobile-entry-title" className="text-xl font-semibold">{worldName}</h1>
      <p className="mt-2 text-sm text-muted">Enter the village with spoken narration and live music. No voice download needed to begin.</p>
      <button
        type="button"
        onClick={() => onChoose(true)}
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded bg-crimson px-4 py-2 font-semibold text-white"
      >
        <Volume2 aria-hidden="true" className="h-5 w-5" /> Start with sound
      </button>
      <button
        type="button"
        onClick={() => onChoose(false)}
        className="mt-1 min-h-11 w-full rounded px-4 py-2 text-sm text-ink underline"
      >
        Continue quietly
      </button>
    </dialog>
  );
}
