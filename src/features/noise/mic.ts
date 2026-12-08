import { rmsToDbfs } from './meter';

export type MicErrorKind = 'denied' | 'nomic' | 'unsupported';
export class MicError extends Error {
  constructor(public kind: MicErrorKind) { super(kind); }
}
export interface MicHandle { readDbfs(): number; stop(): void; onEnd?(cb: () => void): void }

// 소리는 이 함수 안에서만 분석한다. 녹음·저장·전송하지 않는다.
export async function startMic(): Promise<MicHandle> {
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
  ac.createMediaStreamSource(stream).connect(analyser);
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
