import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PATH_CHAT, PATH_TTS, MODEL, routePayload } from './protocol.mjs';

test('chat accepts bounded text only and strips arbitrary request parameters', () => {
  const messages = [{ role: 'user', content: 'Is the well dry?' }];
  const input = { model: MODEL, messages, stream: true, tools: [{ type: 'function' }], max_tokens: 99999 };
  assert.deepEqual(routePayload(PATH_CHAT, input), { path: PATH_CHAT, data: {
    model: MODEL, messages, max_tokens: 96, temperature: .45, stream: false,
  } });
  assert.equal(routePayload(PATH_CHAT, { ...input, model: 'other' }), null);
  assert.equal(routePayload(PATH_CHAT, { ...input, messages: [{ role: 'user', content: [] }] }), null);
  assert.equal(routePayload(PATH_CHAT, { ...input, messages: [{ role: 'user', content: 'x'.repeat(2000) }] }), null);
});

test('voice returns WAV, maps only stock voices, and never accepts speaker references', () => {
  const input = { model: MODEL, input: 'Traveler, the well has run dry.', voice: 'onyx', speaker_ref_b64: 'forbidden' };
  assert.deepEqual(routePayload(PATH_TTS, input), { path: '/tts', data: {
    input: input.input, voice: 'male', lang: 'en', response_format: 'wav', stream: false, n_predict: 144,
  } });
  assert.equal(routePayload(PATH_TTS, { ...input, input: 'x'.repeat(261) }), null);
  assert.equal(routePayload('/admin', input), null);
});
