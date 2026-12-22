import { spokenPlaceName } from '../engine/dialogueText';
import { EVERYONE_ID, type ChatMessage, type Conversation } from '../engine/types';

/** One authored opening, shared by the entry card, Scribe’s voice, and the Loom. */
export const VISITOR_PROLOGUE = [
  'Traveler, welcome to Zmaiovo. The well is down to a trickle. By dawn it fills just one jar.',
  'Lamia asks for a sacrifice. She won’t say what counts. The river still turns the mill wheel. At the well, six neighbours argue over who gets the first pour.',
  'I’m the Scribe. I’ll keep their words in the Loom. Stay and listen, or speak to anyone you like.',
].join('\n\n');

export interface ChronicleLine {
  key: string;
  source?: ChatMessage['source'];
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  kind: 'speech' | 'narration';
  addresseeId?: string;
}

/** Keep a visit’s spoken story beyond the simulation’s bounded model-context history. */
export class VisitorChronicle {
  private readonly archive = new Map<string, ChronicleLine>();
  private lines: ChronicleLine[] = [];

  constructor(restored: ChronicleLine[] = []) {
    for (const line of restored) this.archive.set(line.key,line);
    this.lines = restored;
  }

  reset(): void {
    this.archive.clear();
    this.lines = [];
  }

  capture(conversations: readonly Conversation[], visitorId: string): ChronicleLine[] {
    let changed = false;
    // New conversations are stored first. Traverse in opening order to break timestamp ties.
    for (let index = conversations.length - 1; index >= 0; index--) {
      const { id, participantIds, messages, visitorGroup } = conversations[index];
      for (const message of messages) {
        if (message.composing || message.kind === 'thought' || !message.text.trim()) continue;
        const key = JSON.stringify([id, message.id, message.senderId]);
        const previous = this.archive.get(key);
        if (previous?.text === message.text && previous.timestamp === message.timestamp) continue;
        this.archive.set(key, toLine(key, message, participantIds, visitorId, visitorGroup));
        changed = true;
      }
    }
    if (changed) this.lines = [...this.archive.values()].sort((a, b) => a.timestamp - b.timestamp);
    return this.lines;
  }
}

function toLine(key: string, message: ChatMessage, participants: string[], visitorId: string, visitorGroup?: true): ChronicleLine {
  const { senderId, senderName, text, timestamp } = message;
  return {
    key, senderId, senderName, text, timestamp, source:message.source,
    kind: message.kind === 'narration' || senderId === 'narrator' ? 'narration' : 'speech',
    addresseeId: message.addresseeId ?? (senderId === visitorId ? (visitorGroup ? EVERYONE_ID : participants.find((id) => id !== visitorId)) : undefined),
  };
}


/** Place tags remain useful for directions inside the sim, but aren't part of the spoken story. */
export function loomDialogueText(
  line: Pick<ChronicleLine, 'senderId' | 'text'>,
  travelerId: string,
  placesByTag: ReadonlyMap<string, string>,
): string {
  if (line.senderId === travelerId) return line.text;
  return line.text.replace(
    /(^|[\s("'“‘\[—–])((?:the|a|an) +)?`?#([\p{L}][\p{L}\p{N}_-]*)`?/giu,
    (_match, prefix: string, article: string | undefined, tag: string, offset: number) => {
      const label = placesByTag.get(tag.toLowerCase());
      if (!label) {
        const words = tag.replace(/[-_]+/g, ' ').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2');
        return prefix + (article ?? '') + words;
      }
      const named = spokenPlaceName(label);
      const words = article ? article + named.replace(/^(the|a|an)\s+/i, '') : named;
      return prefix + (offset === 0 && !prefix ? words.charAt(0).toUpperCase() + words.slice(1) : words);
    },
  );
}
