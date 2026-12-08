export type SoundType = 'move' | 'capture' | 'check' | 'castle' | 'gameover' | 'illegal';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx?.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.06);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.25));
  }
  noiseBuffer = buffer;
  return buffer;
}

export function unlockChessAudio(): void {
  getCtx();
}

interface ThudOptions {
  pitchStart: number;
  pitchEnd: number;
  duration: number;
  noiseFreq: number;
  noiseQ?: number;
  bodyGain: number;
  noiseGain: number;
  delay?: number;
}

function playWoodThud(ctx: AudioContext, opts: ThudOptions) {
  const start = ctx.currentTime + (opts.delay ?? 0);

  // Resonant wooden body
  const osc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(opts.pitchStart, start);
  osc.frequency.exponentialRampToValueAtTime(opts.pitchEnd, start + opts.duration);

  bodyGain.gain.setValueAtTime(opts.bodyGain, start);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, start + opts.duration);

  osc.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + opts.duration + 0.005);

  // Crisp contact transient
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(opts.noiseFreq, start);
  filter.Q.setValueAtTime(opts.noiseQ ?? 1.6, start);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(opts.noiseGain, start);
  nGain.gain.exponentialRampToValueAtTime(0.001, start + 0.032);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(start);
  noise.stop(start + 0.04);
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainVal = 0.1,
  delay = 0
) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(gainVal, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.005);
}

export function playChessSound(type: SoundType, enabled = true): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  switch (type) {
    case 'move':
      playWoodThud(ctx, {
        pitchStart: 175,
        pitchEnd: 62,
        duration: 0.055,
        noiseFreq: 950,
        bodyGain: 0.24,
        noiseGain: 0.14
      });
      break;
    case 'capture':
      playWoodThud(ctx, {
        pitchStart: 245,
        pitchEnd: 72,
        duration: 0.065,
        noiseFreq: 1750,
        noiseQ: 1.2,
        bodyGain: 0.28,
        noiseGain: 0.26
      });
      break;
    case 'castle':
      playWoodThud(ctx, {
        pitchStart: 170,
        pitchEnd: 60,
        duration: 0.048,
        noiseFreq: 920,
        bodyGain: 0.2,
        noiseGain: 0.13,
        delay: 0
      });
      playWoodThud(ctx, {
        pitchStart: 205,
        pitchEnd: 70,
        duration: 0.052,
        noiseFreq: 1120,
        bodyGain: 0.22,
        noiseGain: 0.15,
        delay: 0.068
      });
      break;
    case 'check':
      playWoodThud(ctx, {
        pitchStart: 210,
        pitchEnd: 68,
        duration: 0.055,
        noiseFreq: 1300,
        bodyGain: 0.22,
        noiseGain: 0.16
      });
      playTone(ctx, 587.33, 0.14, 'sine', 0.09, 0.01);
      playTone(ctx, 880, 0.16, 'sine', 0.07, 0.025);
      break;
    case 'gameover':
      playTone(ctx, 392.0, 0.16, 'triangle', 0.1, 0);
      playTone(ctx, 493.88, 0.16, 'triangle', 0.1, 0.09);
      playTone(ctx, 587.33, 0.28, 'triangle', 0.12, 0.18);
      break;
    case 'illegal':
      playWoodThud(ctx, {
        pitchStart: 95,
        pitchEnd: 48,
        duration: 0.075,
        noiseFreq: 380,
        noiseQ: 2.2,
        bodyGain: 0.16,
        noiseGain: 0.07
      });
      break;
  }
}
