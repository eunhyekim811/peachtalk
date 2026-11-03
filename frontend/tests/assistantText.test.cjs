const assert = require('node:assert/strict');
const test = require('node:test');
const { createServices } = require('./helpers/loadServices.cjs');
const { parseMessage } = createServices().load('src/services/chatApi.ts');
const message = (text, sender = 'ai') => ({ id: '10', characterId: '1', sender, text,
  createdAt: '2026-11-03T13:35:00+09:00', status: 'sent', voiceState: 'none', emotion: 'happy' });

test('stored duplicate dialogue and emotion JSON renders only dialogue, preserving expression metadata', () => {
  const text = '따끈한 밥 한 공기 차려주고 싶네.';
  const result = parseMessage(message(text + '\n\n' + JSON.stringify({ text, emotion: 'neutral' })));
  assert.equal(result.text, text);
  assert.equal(result.emotion, 'happy'); // 서버의 실제 메타데이터가 우선
});

test('plain, fenced, malformed and nested legacy envelopes never expose emotion metadata', () => {
  for (const raw of ['{"text":"반가워","emotion":"happy"}', '```json\n{"text":"반가워","emotion":"happy"}\n```',
    '반가워\n{"text":"반가워","emotion":', '{"text":"{\\"text\\":\\"반가워\\",\\"emotion\\":\\"happy\\"}","emotion":"happy"}']) {
    assert.doesNotMatch(parseMessage(message(raw)).text, /"emotion"/);
  }
});

test('ordinary assistant text and user JSON are preserved', () => {
  assert.equal(parseMessage(message('오늘 뭐 먹었어?')).text, '오늘 뭐 먹었어?');
  const raw = '{"text":"내가 보낸 예시","emotion":"happy"}';
  assert.equal(parseMessage(message(raw, 'user')).text, raw);
});
