import { rmsToDbfs } from './meter';

export type MicErrorKind = 'denied' | 'nomic' | 'unsupported';
export class MicError extends Error {
  constructor(public kind: MicErrorKind) { super(kind); }
}
export interface MicHandle { readDbfs(): number; stop(): void; onEnd?(cb: () => void): void }
export interface MicOptions { bandFilter: boolean }

// 말소리 대역(300~3400Hz)만 통과: 에어컨·복도 저음과 고음 잡음에 단계가 흔들리지 않게. Q는 dB 단위이고 -3.01dB가 평평한(버터워스) 모양이다.
const SPEECH_BAND = { low: 300, high: 3400, qDb: 20 * Math.log10(Math.SQRT1_2) };

// 소리는 이 함수 안에서만 분석한다. 녹음·저장·전송하지 않는다.
export async function startMic(opts: MicOptions = { bandFilter: true }): Promise<MicHandle> {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError('unsupported');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (e) {
    const name = (e as DOMException).name;
    throw new MicError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'nomic');
  }
  const ac = new AudioContext();
  const analyser = ac.createAnalyser();
  analyser.fftSize = 2048;
  let tail: AudioNode = ac.createMediaStreamSource(stream);
  if (opts.bandFilter) {
    for (const [type, hz] of [['highpass', SPEECH_BAND.low], ['lowpass', SPEECH_BAND.high]] as const) {
      const f = ac.createBiquadFilter();
      f.type = type; f.frequency.value = hz; f.Q.value = SPEECH_BAND.qDb;
      tail = tail.connect(f);
    }
  }
  tail.connect(analyser);
  // 사용자 조작 없이 열린 경우 오디오가 멈춰 있을 수 있어 첫 클릭 때 다시 깨운다
  ac.resume().catch(() => {});
  const wake = () => ac.resume();
  document.addEventListener('pointerdown', wake, { once: true });
  const buf = new Float32Array(analyser.fftSize);
  return {
    readDbfs() { analyser.getFloatTimeDomainData(buf); return rmsToDbfs(buf); },
    // 마이크가 빠지거나 권한이 취소되면 트랙이 끝난다
    onEnd(cb) { stream.getAudioTracks().forEach(t => t.addEventListener('ended', cb)); },
    stop() {
      document.removeEventListener('pointerdown', wake);
      stream.getTracks().forEach(t => t.stop());
      ac.close();
    },
  };
}
