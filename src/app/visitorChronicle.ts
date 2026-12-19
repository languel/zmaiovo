import { EVERYONE_ID, type ChatMessage, type Conversation } from '../engine/types';

/** One authored opening, shared by the entry card, Scribe’s voice, and the Loom. */
export const VISITOR_PROLOGUE = [
  'Traveler, welcome to Zmaiovo. The well has run dry.',
  'A lamia lies coiled around the stones. She’ll let no water rise until the village brings her a sacrifice. No one here agrees on what to give.',
  'Ask someone what they’ve heard, or follow a villager and listen for yourself. I’m the Scribe. Talk to me if you lose your way.',
].join('\n\n');

export interface ChronicleLine {
  key: string;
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
    key, senderId, senderName, text, timestamp,
    kind: message.kind === 'narration' || senderId === 'narrator' ? 'narration' : 'speech',
    addresseeId: senderId === visitorId ? (visitorGroup ? EVERYONE_ID : participants.find((id) => id !== visitorId)) : undefined,
  };
}
