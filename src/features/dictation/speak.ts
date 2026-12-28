// 컴퓨터 목소리로 읽어 주기. 한국어 목소리가 없으면 false를 돌려주고 선생님이 읽는다.
// 컴퓨터 안에 있는 목소리를 먼저 쓴다(인터넷 목소리는 글이 밖으로 나간다)
const synth = () => (typeof speechSynthesis === 'undefined' ? null : speechSynthesis);

export function koreanVoice(list: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  return list.find(v => /^ko\b/i.test(v.lang) && v.localService) ?? null;
}

export const canSpeak = () => !!koreanVoice(synth()?.getVoices() ?? []);
export function onVoices(cb: () => void): () => void {
  const s = synth();
  s?.addEventListener?.('voiceschanged', cb);
  return () => s?.removeEventListener?.('voiceschanged', cb);
}
export const stopSpeaking = () => synth()?.cancel();

export function speak(text: string, o: { times: number; slow: boolean; onend?: () => void }): boolean {
  const s = synth();
  const voice = koreanVoice(s?.getVoices() ?? []);
  if (!s || !voice) return false;
  s.cancel();
  for (let i = 0; i < o.times; i++) {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = o.slow ? 0.65 : 0.9;
    if (i === o.times - 1) { u.onend = () => o.onend?.(); u.onerror = () => o.onend?.(); }
    s.speak(u);
  }
  return true;
}
