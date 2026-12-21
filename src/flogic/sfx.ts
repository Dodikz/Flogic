export type SfxKind =
  | 'start'
  | 'step'
  | 'output'
  | 'input'
  | 'breakpoint'
  | 'done'
  | 'error'
  | 'stop';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.08,
  endFreq?: number
) {
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peakGain, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.01);
}

export function playSfx(kind: SfxKind, enabled = true) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  switch (kind) {
    case 'start':
      tone(ctx, 523.25, 0, 0.09, 'triangle', 0.08);
      tone(ctx, 659.25, 0.06, 0.12, 'triangle', 0.08);
      break;
    case 'step':
      tone(ctx, 640, 0, 0.032, 'sine', 0.035, 720);
      break;
    case 'output':
      tone(ctx, 783.99, 0, 0.08, 'sine', 0.065);
      break;
    case 'input':
      tone(ctx, 587.33, 0, 0.07, 'sine', 0.07);
      tone(ctx, 880, 0.06, 0.11, 'sine', 0.07);
      break;
    case 'breakpoint':
      tone(ctx, 659.25, 0, 0.08, 'triangle', 0.07);
      tone(ctx, 523.25, 0.07, 0.1, 'triangle', 0.07);
      break;
    case 'done':
      tone(ctx, 523.25, 0, 0.09, 'triangle', 0.075);
      tone(ctx, 659.25, 0.065, 0.09, 'triangle', 0.075);
      tone(ctx, 783.99, 0.13, 0.18, 'triangle', 0.085);
      break;
    case 'error':
      tone(ctx, 220, 0, 0.14, 'sawtooth', 0.055, 140);
      tone(ctx, 165, 0.1, 0.18, 'sawtooth', 0.055, 110);
      break;
    case 'stop':
      tone(ctx, 392, 0, 0.08, 'triangle', 0.06, 260);
      break;
  }
}
