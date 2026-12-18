import { test, expect, vi, afterEach } from 'vitest';
import { startMic } from '../src/features/noise/mic';

// 마이크 → (말소리 대역 필터) → 분석기 연결 순서만 확인하는 가짜 오디오
function fakeAudio() {
  const nodes: any[] = [];
  const node = (kind: string, extra: object = {}) => {
    const n: any = { kind, connect: vi.fn((to: any) => to), ...extra }; nodes.push(n); return n;
  };
  class FakeContext {
    createAnalyser() { return node('analyser', { fftSize: 0, getFloatTimeDomainData() {} }); }
    createMediaStreamSource() { return node('source'); }
    createBiquadFilter() { return node('biquad', { type: '', frequency: { value: 0 }, Q: { value: 0 } }); }
    resume() { return Promise.resolve(); }
    close() {}
  }
  vi.stubGlobal('AudioContext', FakeContext);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [], getAudioTracks: () => [] }) } });
  return nodes;
}
afterEach(() => vi.unstubAllGlobals());

test('말소리 대역 필터를 켜면 300Hz 이상·3400Hz 이하만 분석기로 간다', async () => {
  const nodes = fakeAudio();
  await startMic({ bandFilter: true });
  const filters = nodes.filter(n => n.kind === 'biquad');
  expect(filters.map(f => [f.type, f.frequency.value])).toEqual([['highpass', 300], ['lowpass', 3400]]);
  const source = nodes.find(n => n.kind === 'source'); const analyser = nodes.find(n => n.kind === 'analyser');
  expect(source.connect).toHaveBeenCalledWith(filters[0]);
  expect(filters[0].connect).toHaveBeenCalledWith(filters[1]);
  expect(filters[1].connect).toHaveBeenCalledWith(analyser);
});

test('필터를 끄면 마이크가 분석기에 바로 연결된다', async () => {
  const nodes = fakeAudio();
  await startMic({ bandFilter: false });
  expect(nodes.filter(n => n.kind === 'biquad')).toHaveLength(0);
  expect(nodes.find(n => n.kind === 'source').connect).toHaveBeenCalledWith(nodes.find(n => n.kind === 'analyser'));
});
