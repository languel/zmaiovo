import type { ChatMessage, Conversation } from '../engine/types';

export const WELL_SPEAKER = 'stoyan';
export type VisitorLine = ChatMessage & { villagerId: string };

/** Exact one-to-one exchanges with the cast, without ambient lines or the Scribe. */
export function visitorThread(conversations: Conversation[], visitorId: string, castIds: ReadonlySet<string>): VisitorLine[] {
  return conversations
    .flatMap(({ participantIds, messages }) => {
      if (participantIds.length !== 2 || !participantIds.includes(visitorId)) return [];
      const villagerId = participantIds.find((id) => id !== visitorId && castIds.has(id));
      if (!villagerId) return [];
      return messages
        .filter(({ senderId, text, kind, composing }) =>
          !composing && (senderId === visitorId || senderId === villagerId) && kind !== 'thought' && Boolean(text.trim()),
        )
        .map((line) => ({ ...line, villagerId }));
    })
    .sort((a, b) => a.timestamp - b.timestamp);
}
