// Lightweight Web Audio synth for scan feedback — no audio files to load,
// works offline, and is instantly recognizable at warehouse noise levels.

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioCtx;
}

function tone(freq: number, durationMs: number, startAt: number, type: OscillatorType = "sine", gain = 0.18) {
  const ctx = getCtx();
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gainNode.gain.value = gain;
  osc.connect(gainNode);
  gainNode.connect(ctx.destination);

  const t0 = ctx.currentTime + startAt;
  osc.start(t0);
  gainNode.gain.setValueAtTime(gain, t0);
  gainNode.gain.exponentialRampToValueAtTime(0.001, t0 + durationMs / 1000);
  osc.stop(t0 + durationMs / 1000 + 0.02);
}

/** Single clean upward chirp — confirms a successful "packed" scan. */
export function playPackedSound() {
  try {
    tone(880, 90, 0, "sine", 0.16);
    tone(1320, 110, 0.08, "sine", 0.14);
  } catch {
    // Audio may be blocked until user interacts with the page — fail silently.
  }
}

/** Low, urgent double-buzz — signals a duplicate scan that needs attention. */
export function playDuplicateSound() {
  try {
    tone(220, 160, 0, "sawtooth", 0.2);
    tone(220, 160, 0.22, "sawtooth", 0.2);
  } catch {
    // ignore
  }
}

/** Neutral low tone — code scanned but no matching order found. */
export function playNotFoundSound() {
  try {
    tone(300, 220, 0, "triangle", 0.15);
  } catch {
    // ignore
  }
}
