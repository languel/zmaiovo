import type { ChatMessage, Conversation } from '../engine/types';

export const WELL_SPEAKER = 'stoyan';

/** A visitor's actual lines and replies, never ambient dialogue or the Scribe's paraphrase. */
export function visitorThread(conversations: Conversation[], visitorId: string): ChatMessage[] {
  return conversations
    .filter(({ participantIds }) => participantIds.includes(visitorId) && participantIds.includes(WELL_SPEAKER))
    .flatMap(({ messages }) => messages.filter(({ senderId, text, kind }) =>
      (senderId === visitorId || senderId === WELL_SPEAKER) && kind !== 'thought' && Boolean(text.trim()),
    ))
    .sort((a, b) => a.timestamp - b.timestamp);
}
