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

test('screenshot empty JSON tail is hidden on AI messages while emotion is preserved', () => {
  const text = '오늘은 감자랑 반숙 취향이 같다는 걸 알았네.';
  for (const tail of ['\n{"oops":""}', '\n{ "opps" : "" }', '\n{"oops":""}\n{"oops":""}']) {
    const result = parseMessage(message(text + tail));
    assert.equal(result.text, text);
    assert.equal(result.emotion, 'happy');
  }
  const wrapped = JSON.stringify({text: text + '\n{"oops":""}', emotion:'shy'});
  assert.equal(parseMessage(message(wrapped)).text,text);
});

test('empty text JSON tails are hidden on new and stored AI messages', () => {
  const text = '떡볶이 국물에 김밥을 살짝 찍어 먹고 싶어.';
  for (const tail of ['{"text":""}', '\n{ "text" : "" }', '\n{"text":""}\n{"oops":""}\n{"text":""}']) {
    const result = parseMessage(message(text + tail));
    assert.equal(result.text, text);
    assert.equal(result.emotion, 'happy');
    assert.equal(parseMessage(message(text + tail, 'user')).text, text + tail);
  }
  const wrapped = JSON.stringify({ text: text + '{"text":""}', emotion: 'happy' });
  assert.equal(parseMessage(message(wrapped)).text, text);
  assert.equal(parseMessage(message('{"text":""}')).text, '답변을 표시하지 못했어요. 다시 대화해 주세요.');
});

test('meaningful JSON, quoted examples, English words and user messages are preserved', () => {
  for (const text of ['오류 내용은 {"oops":"확인 필요"}', '예시는 \'{"oops":""}\'야.',
    '내가 잘못 봤네. ("oops!")', '주말(토요일)에 보자.', '{"another":""}',
    '{"oops":""}\n그건 예시야.', '{"text":""}\n그건 예시야.',
    '예시는 \'{"text":""}\'야.', '데이터는 {"text":"예시 내용"}']) {
    assert.equal(parseMessage(message(text)).text,text);
  }
  const text='오늘은 반숙이 좋아.\n{"oops":""}';
  assert.equal(parseMessage(message(text,'user')).text,text);
  assert.equal(parseMessage(message('{"oops":""}')).text,'답변을 표시하지 못했어요. 다시 대화해 주세요.');
});
