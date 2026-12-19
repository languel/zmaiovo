import { describe, expect, it } from 'vitest';
import type { ChatMessage, Conversation } from '../engine/types';
import { loomDialogueText, VisitorChronicle, VISITOR_PROLOGUE } from './visitorChronicle';

const message = (id: string, senderId: string, text: string, timestamp: number, kind?: ChatMessage['kind']): ChatMessage =>
  ({ id, senderId, senderName: senderId, text, timestamp, kind, source: 'story-sim', reasoning: 'not part of the story' });
const conversation = (id: string, participantIds: string[], messages: ChatMessage[]): Conversation =>
  ({ id, participantIds, messages, startedAt: 0, updatedAt: 0, active: true });

describe('visitor chronicle', () => {
  it('interleaves the Scribe, village encounters, and visitor turns in story order', () => {
    const ledger = new VisitorChronicle();
    const story = [
      conversation('visitor', ['traveler', 'rada'], [
        message('question', 'traveler', 'What did you hear?', 3),
        message('answer', 'rada', 'The well is dry.', 5, 'speech'),
      ]),
      conversation('well', ['stoyan', 'tsveta'], [
        message('a', 'stoyan', 'The bucket came up empty.', 2, 'speech'),
        message('private', 'stoyan', 'Should I tell her?', 3, 'thought'),
        message('b', 'tsveta', 'Let us look together.', 4, 'speech'),
        { ...message('future', 'stoyan', 'I might say this', 6, 'speech'), composing: true },
      ]),
      conversation('intro', ['traveler', 'narrator'], [
        message('intro', 'narrator', VISITOR_PROLOGUE, 1, 'narration'),
      ]),
    ];
    const output = ledger.capture(story, 'traveler');
    expect(output.map(({ senderId }) => senderId)).toEqual(['narrator', 'stoyan', 'traveler', 'tsveta', 'rada']);
    expect(output[0]).toMatchObject({ text: VISITOR_PROLOGUE, kind: 'narration' });
    expect(output[2]).toMatchObject({ addresseeId: 'rada' });
    expect(output[4]).not.toHaveProperty('reasoning');
    expect(ledger.capture(story, 'traveler')).toBe(output);
  });

  it('updates a streaming line in place and keeps finished encounters after the sim trims its history', () => {
    const ledger = new VisitorChronicle();
    const a = message('1', 'stoyan', 'Come see', 1, 'speech');
    const talk = conversation('a', ['stoyan', 'lamia'], [a]);
    ledger.capture([talk], 'traveler');
    a.text = 'Come see the well.';
    ledger.capture([talk], 'traveler');
    const later = conversation('b', ['traveler', 'lamia'], [message('1', 'lamia', 'It will be dry at dawn.', 2)]);
    expect(ledger.capture([later], 'traveler').map(({ text }) => text))
      .toEqual(['Come see the well.', 'It will be dry at dawn.']);
  });

  it('converts scene tags in villager and Scribe lines without rewriting the traveler or paragraph breaks', () => {
    const request = 'Meet me at #SamodivaSpring.';
    const text = 'Near the #SamodivaSpring.\n\nThen follow `#old-mill`. Read https://example.com/#note.';
    const labels = new Map([['samodivaspring', 'Samodiva Pure Spring']]);
    expect(loomDialogueText({ senderId: 'traveler', text: request }, 'traveler', labels)).toBe(request);
    for (const senderId of ['narrator', 'samodiva']) {
      expect(loomDialogueText({ senderId, text }, 'traveler', labels))
        .toBe('Near the Samodiva Pure Spring.\n\nThen follow old mill. Read https://example.com/#note.');
    }
  });

  it('uses the actual place label and keeps possessives in the Baba Rada line', () => {
    const labels = new Map([['babaherbhouse', 'Znaharka Herb House'], ['lamiawell', 'Well']]);
    const text = "Every gourd along #BabaHerbhouse stays parched, Lamia, until someone sets an honest offering on #LamiaWell's threshold.";
    expect(loomDialogueText({ senderId: 'baba-rada', text }, 'traveler', labels)).toBe(
      "Every gourd along the Znaharka Herb House stays parched, Lamia, until someone sets an honest offering on the well's threshold.",
    );
    expect(loomDialogueText({ senderId: 'narrator', text: '#LamiaWell’s stones are dry.' }, 'traveler', labels))
      .toBe('The well’s stones are dry.');
  });

  it('discards the archived visit on reset, then records one fresh opening', () => {
    const ledger = new VisitorChronicle();
    const older = conversation('visit', ['traveler', 'lamia'], [message('old', 'traveler', 'Old exchange', 1)]);
    ledger.capture([older], 'traveler');
    ledger.capture([], 'traveler');
    ledger.reset();
    expect(ledger.capture([], 'traveler')).toEqual([]);
    const fresh = conversation('opening', ['traveler', 'narrator'], [message('new', 'narrator', VISITOR_PROLOGUE, 2, 'narration')]);
    expect(ledger.capture([fresh], 'traveler').map(({ text }) => text)).toEqual([VISITOR_PROLOGUE]);
    expect(ledger.capture([fresh], 'traveler')).toHaveLength(1);
  });
});
