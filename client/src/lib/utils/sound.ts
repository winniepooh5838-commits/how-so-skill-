export type SoundType = 'move' | 'capture' | 'check' | 'castle' | 'gameover' | 'illegal';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx?.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'triangle', gainVal = 0.15, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(gainVal, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration);
}

export function playChessSound(type: SoundType, enabled = true): void {
  if (!enabled) return;
  switch (type) {
    case 'move':
      playTone(220, 0.06, 'sine', 0.14);
      break;
    case 'capture':
      playTone(150, 0.08, 'triangle', 0.2);
      playTone(320, 0.04, 'square', 0.08);
      break;
    case 'castle':
      playTone(220, 0.05, 'sine', 0.14, 0);
      playTone(290, 0.06, 'sine', 0.14, 0.06);
      break;
    case 'check':
      playTone(520, 0.12, 'sawtooth', 0.12);
      playTone(680, 0.12, 'sine', 0.1, 0.04);
      break;
    case 'gameover':
      playTone(330, 0.12, 'triangle', 0.14, 0);
      playTone(440, 0.12, 'triangle', 0.14, 0.1);
      playTone(554, 0.22, 'triangle', 0.16, 0.2);
      break;
    case 'illegal':
      playTone(120, 0.1, 'sawtooth', 0.1);
      break;
  }
}
