import { describe, expect, it } from 'vitest';
import { answerVisitorScribe, routeVisitorQuestion } from './visitorScribe';

describe('the visitor Scribe', () => {
  it('answers from the real Zmaiovo controls in the Scribe’s voice', () => {
    expect(answerVisitorScribe('How do I eavesdrop?')).toMatch(/whole village.*one conversation.*follow/i);
    expect(answerVisitorScribe('Where is the conversation history?')).toMatch(/Open the Loom with the stitched cross.*Traveler/i);
    expect(answerVisitorScribe("I can't hear anyone")).toMatch(/speaker/i);
    expect(answerVisitorScribe('How do I talk to a villager?')).toMatch(/speech bubble/i);
    expect(answerVisitorScribe('How do I pinch zoom?')).toMatch(/pinch with two/i);
    expect(answerVisitorScribe('How do I use voice input?')).toMatch(/microphone.*pause to send.*Stop.*draft/i);
    expect(answerVisitorScribe('Who are you?')).toMatch(/I’m the Scribe/i);
  });
  it('leaves lore questions to the story and routes both names to the same speaker', () => {
    expect(answerVisitorScribe('Why is the well dry?')).toBeUndefined();
    expect(routeVisitorQuestion('tsveta', '@scribe, where is the Loom?')).toEqual({ targetId: 'narrator', question: 'where is the Loom?' });
    expect(routeVisitorQuestion('tsveta', '@spinner how do I follow?')).toEqual({ targetId: 'narrator', question: 'how do I follow?' });
    expect(routeVisitorQuestion('tsveta', 'I heard of a spinner.')).toEqual({ targetId: 'tsveta', question: 'I heard of a spinner.' });
  });
});
