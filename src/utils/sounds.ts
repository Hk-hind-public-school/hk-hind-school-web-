// Pure Web Audio API synthesizer for authentic school audio feedback (zero external files).

let audioCtx: AudioContext | null = null;
let soundEnabledFlag = true;

export function setSoundEnabled(enabled: boolean): void {
  soundEnabledFlag = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabledFlag;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || !soundEnabledFlag) return null;
  if (!audioCtx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Classic metallic school bell chime (double ring with harmonic shimmer).
 */
export function playSchoolBell(): void {
  const ctx = getCtx();
  if (!ctx) return;

  const strikeBell = (startOffset: number, volume = 0.2) => {
    const now = ctx.currentTime + startOffset;
    const harmonics = [
      { freq: 880, gain: 0.45, decay: 1.8 },
      { freq: 1760, gain: 0.24, decay: 1.3 },
      { freq: 2430, gain: 0.16, decay: 0.9 },
      { freq: 3180, gain: 0.1, decay: 0.6 },
    ];
    harmonics.forEach((h) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(h.freq, now);
      osc.frequency.exponentialRampToValueAtTime(h.freq * 0.996, now + h.decay);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(h.gain * volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + h.decay);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + h.decay + 0.05);
    });
  };

  strikeBell(0, 0.26);
  strikeBell(0.28, 0.2);
}

/**
 * Soft chalk-on-slate scratch + subtle wooden tap while typing on the Principal blackboard.
 */
export function playChalkTap(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Filtered noise burst for chalk scratch texture
  const duration = 0.048;
  const sampleCount = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    const env = Math.sin((i / sampleCount) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env * 0.35;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2200 + Math.random() * 1400, now);
  filter.Q.setValueAtTime(2.6, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + duration + 0.01);
}

/**
 * Warm wooden chime when walking through a classroom door.
 */
export function playDoorChime(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const start = now + idx * 0.065;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.09, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.45);
  });
}

/**
 * Short cheerful tap chime for thumbs-up kid easter egg or attendance marked.
 */
export function playSuccessChime(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [587.33, 880];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const t = now + i * 0.09;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.35);
  });
}
