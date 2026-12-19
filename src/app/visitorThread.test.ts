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
    const names = new Set(['stoyan', 'lamia']);
    expect(visitorThread(input, 'traveler', names)).toEqual([
      { ...question, villagerId: 'stoyan' }, { ...reply, villagerId: 'stoyan' },
    ]);
    expect(visitorThread(input, 'another visitor', names)).toEqual([]);
  });
  it('keeps replies and their addressees in order across different villagers', () => {
    const a = msg('a', 'traveler', 10, 'Is the well dry?');
    const b = msg('b', 'lamia', 20, 'Come see.');
    const c = msg('c', 'traveler', 30, 'Did you hear?');
    const input = [
      conversation(['traveler', 'stoyan'], [c]),
      conversation(['traveler', 'narrator'], [msg('n', 'narrator', 15, 'A tale.')]),
      conversation(['traveler', 'lamia'], [a, b]),
    ];
    expect(visitorThread(input, 'traveler', new Set(['stoyan', 'lamia']))).toEqual([
      { ...a, villagerId: 'lamia' }, { ...b, villagerId: 'lamia' }, { ...c, villagerId: 'stoyan' },
    ]);
  });
  it('includes direct Scribe answers while leaving unprompted narration in the full chronicle', () => {
    const question = msg('q', 'traveler', 2, 'How do I listen?');
    const answer = { ...msg('a', 'narrator', 3, 'Hold a villager.', 'narration'), scribeReply: true };
    const input = [conversation(['traveler', 'narrator'], [
      msg('intro', 'narrator', 1, 'Welcome.', 'narration'), question, answer,
    ])];
    expect(visitorThread(input, 'traveler', new Set(['narrator']))).toEqual([
      { ...question, villagerId: 'narrator' }, { ...answer, villagerId: 'narrator' },
    ]);
  });

});
