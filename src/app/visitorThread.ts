import { EVERYONE_ID, type ChatMessage, type Conversation } from '../engine/types';

export type VisitorLine = ChatMessage & { villagerId: string };

/** Exact visitor exchanges, excluding ambient Scribe narration. */
export function visitorThread(conversations: Conversation[], visitorId: string, castIds: ReadonlySet<string>): VisitorLine[] {
  return conversations
    .flatMap(({ participantIds, messages, visitorGroup }) => {
      if ((!visitorGroup && participantIds.length !== 2) || !participantIds.includes(visitorId)) return [];
      const villagerId = visitorGroup ? EVERYONE_ID : participantIds.find((id) => id !== visitorId && castIds.has(id));
      if (!villagerId) return [];
      return messages
        .filter(({ senderId, text, kind, composing, scribeReply }) =>
          !composing && (senderId === visitorId || ((visitorGroup ? participantIds.includes(senderId) && castIds.has(senderId) : senderId === villagerId) && (senderId !== 'narrator' || scribeReply))) && kind !== 'thought' && Boolean(text.trim()),
        )
        .map((line) => ({ ...line, villagerId }));
    })
    .sort((a, b) => a.timestamp - b.timestamp);
}
