import { describe, expect, it } from 'vitest';
import type { ChatMessage, Conversation } from '../engine/types';
import { visitorThread } from './visitorThread';

function msg(id: string, senderId: string, timestamp: number, text: string, kind?: ChatMessage['kind']): ChatMessage {
  return { id, senderId, senderName: senderId, timestamp, text, kind, source: 'story-sim' };
}

function conversation(participantIds: string[], messages: ChatMessage[]): Conversation {
  return { id: participantIds.join(':'), participantIds, messages, startedAt: 0, updatedAt: 0, active: false };
}

describe('the visitor Loom', () => {
  it('keeps the exact visitor exchange without mixing the Scribe or other village talk into it', () => {
    const question = msg('q', 'traveler', 24, 'What do we do with the water?');
    const reply = msg('r', 'stoyan', 42, 'First, we share what is left.');
    const input = [
      conversation(['stoyan', 'lamia'], [msg('noise', 'stoyan', 7, 'You guard the well.')]),
      conversation(['traveler', 'stoyan'], [
        reply, msg('scribe', 'narrator', 25, 'He spoke.'), question,
        msg('thinking', 'stoyan', 27, 'I wonder', 'thought'), msg('empty', 'stoyan', 28, ' '),
      ]),
    ];
    expect(visitorThread(input, 'traveler')).toEqual([question, reply]);
    expect(visitorThread(input, 'another visitor')).toEqual([]);
  });
});
