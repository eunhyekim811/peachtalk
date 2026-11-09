// Only known empty trailing artifacts are removed; meaningful JSON and quoted examples remain.
export function stripOutputArtifactTail(text: string): string {
  return text.replace(/(?:\s*\{\s*"(?:text|oops|opps)"\s*:\s*""\s*\})+\s*$/i, '');
}

// 과거 DB에 대사와 JSON 포장이 함께 저장된 메시지도 표정 메타데이터를 노출하지 않는다.
// 사용자 메시지에는 적용하지 않는다.
export function assistantText(raw: string): { text: string; emotion?: string } {
  raw = stripOutputArtifactTail(raw);
  if (!raw.trim()) return { text: '답변을 표시하지 못했어요. 다시 대화해 주세요.' };
  const source = raw.trim();
  const matches = source.matchAll(/\{\s*"(?:text|emotion)"\s*:/g);
  for (const match of matches) {
    const start = match.index!;
    let value: unknown;
    try { value = JSON.parse(source.slice(start).replace(/\s*```\s*$/, '')); }
    catch {
      if (/"emotion"\s*:/.test(source.slice(start))) {
        return { text: source.slice(0, start).replace(/```(?:json)?\s*$/, '').trim() || '답변을 표시하지 못했어요. 다시 대화해 주세요.' };
      }
      continue;
    }
    const envelope = value as { text?: unknown; emotion?: unknown };
    if (!envelope || typeof envelope.text !== 'string' || typeof envelope.emotion !== 'string') continue;
    const text = stripOutputArtifactTail(envelope.text) || '답변을 표시하지 못했어요. 다시 대화해 주세요.';
    if (/\{\s*"(?:text|emotion)"\s*:/.test(text)) return { text: '답변을 표시하지 못했어요. 다시 대화해 주세요.' };
    const prefix = source.slice(0, start).replace(/```(?:json)?\s*$/, '').trim();
    if (!prefix || prefix.replace(/\s+/g, ' ') === text.trim().replace(/\s+/g, ' ')) {
      return { text, emotion: envelope.emotion };
    }
    return { text: prefix };
  }
  return { text: raw };
}
