// 브라우저 읽어 주기. 그 언어 목소리가 없는 컴퓨터에서는 아무것도 하지 않는다
export type Synth = SpeechSynthesis | undefined;
export const browserSynth = (): Synth => (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
export const voiceFor = (synth: Synth, lang: string) => synth?.getVoices().find(v => v.lang.toLowerCase().replace('_', '-').split('-')[0] === lang);

export function speak(synth: Synth, text: string, lang: string, o: { rate?: number; queue?: boolean; onstart?: () => void; onend?: () => void } = {}): void {
  const voice = voiceFor(synth, lang);
  if (!synth || !voice) return;
  if (!o.queue) synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = voice.lang; u.rate = o.rate ?? 0.8;
  if (o.onstart) u.onstart = o.onstart;
  if (o.onend) u.onend = o.onend;
  synth.speak(u);
}
