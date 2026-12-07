/**
 * Cinema Web Audio Engine for CineFlow AI Studio.
 * Uses warm mid-range piano arpeggios + soft harmonic pad (220Hz–660Hz)
 * so audio is clearly audible on both mobile phone speakers and desktop.
 */

// Warm cinematic chord progression: Am9 -> Fmaj7 -> Cmaj9 -> G6
const CHORD_PROGRESSION: number[][] = [
  [220.0, 261.63, 329.63, 493.88], // Am9
  [174.61, 261.63, 329.63, 440.0], // Fmaj7
  [261.63, 329.63, 392.0, 587.33], // Cmaj9
  [196.0, 293.66, 392.0, 493.88],  // G6
];

export function createAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  return new Ctx();
}

function schedulePianoPluck(
  ctx: AudioContext,
  destination: AudioNode,
  freq: number,
  startTime: number,
  duration: number,
  peakGain: number
) {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc1.type = "triangle";
  osc1.frequency.setValueAtTime(freq, startTime);

  osc2.type = "sine";
  osc2.frequency.setValueAtTime(freq * 2, startTime);

  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(0.22, startTime);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2200, startTime);
  filter.frequency.exponentialRampToValueAtTime(650, startTime + duration);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

  osc1.connect(filter);
  osc2.connect(harmGain);
  harmGain.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration + 0.05);
  osc2.stop(startTime + duration + 0.05);
}

/**
 * Schedules a warm, audible cinema score into any AudioNode destination
 * for `durationSec` seconds starting at `startOffset`.
 */
export function scheduleCinemaScore(
  ctx: AudioContext,
  destination: AudioNode,
  durationSec: number,
  volume = 0.28
): void {
  const now = ctx.currentTime + 0.05;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(volume, now + 0.6);
  const fadeStart = Math.max(now + 0.8, now + durationSec - 1.0);
  master.gain.setValueAtTime(volume, fadeStart);
  master.gain.linearRampToValueAtTime(0.0001, now + durationSec + 0.15);
  master.connect(destination);

  // Schedule chord pads + gentle melodic piano arpeggio
  const chordLen = 4.0;
  const totalChords = Math.ceil(durationSec / chordLen);

  for (let c = 0; c < totalChords; c++) {
    const chord = CHORD_PROGRESSION[c % CHORD_PROGRESSION.length];
    const chordStart = now + c * chordLen;
    const chordEnd = Math.min(now + durationSec, chordStart + chordLen);
    const actualLen = chordEnd - chordStart;
    if (actualLen <= 0.2) break;

    // Warm mid-range pad (audible on phone speakers)
    chord.slice(0, 3).forEach((freq) => {
      const osc = ctx.createOscillator();
      const padGain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, chordStart);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1100, chordStart);

      padGain.gain.setValueAtTime(0.0001, chordStart);
      padGain.gain.linearRampToValueAtTime(0.16, chordStart + 0.5);
      padGain.gain.setValueAtTime(0.16, Math.max(chordStart + 0.5, chordEnd - 0.5));
      padGain.gain.linearRampToValueAtTime(0.0001, chordEnd);

      osc.connect(lp);
      lp.connect(padGain);
      padGain.connect(master);

      osc.start(chordStart);
      osc.stop(chordEnd + 0.05);
    });

    // Gentle piano arpeggio notes every 0.85s
    const arpStep = 0.85;
    for (let step = 0; step * arpStep < actualLen - 0.2; step++) {
      const noteFreq = chord[step % chord.length];
      schedulePianoPluck(
        ctx,
        master,
        noteFreq,
        chordStart + step * arpStep,
        Math.min(1.8, actualLen),
        0.24
      );
    }
  }
}

/**
 * Starts a looping live cinema soundtrack for Animatic Preview.
 * Returns a cleanup/stop function.
 */
export function startLiveSoundtrack(
  existingCtx?: AudioContext | null,
  volume = 0.26
): { stop: () => void; setMuted: (muted: boolean) => void } | null {
  const ctx = existingCtx ?? createAudioContext();
  if (!ctx) return null;

  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  const outGain = ctx.createGain();
  outGain.gain.setValueAtTime(1, ctx.currentTime);
  outGain.connect(ctx.destination);

  let stopped = false;
  const loopLen = 16; // 4 chords x 4s

  const triggerLoop = () => {
    if (stopped) return;
    scheduleCinemaScore(ctx, outGain, loopLen, volume);
  };

  triggerLoop();
  const timer = window.setInterval(triggerLoop, (loopLen - 0.3) * 1000);

  return {
    stop: () => {
      stopped = true;
      window.clearInterval(timer);
      try {
        outGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      } catch {
        // ignore
      }
      if (!existingCtx) {
        setTimeout(() => {
          ctx.close().catch(() => {});
        }, 250);
      }
    },
    setMuted: (muted: boolean) => {
      try {
        outGain.gain.setTargetAtTime(muted ? 0.0001 : 1, ctx.currentTime, 0.05);
      } catch {
        // ignore
      }
    },
  };
}

/**
 * Cleans screenplay character headers (like "MEI\n(whisper)\n...") into spoken text.
 */
export function extractSpokenLine(dialogue: string): string {
  const lines = dialogue
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return "";
  // Drop pure character cue header if there are multiple lines
  const filtered = lines.filter((line, idx) => {
    if (idx === 0 && lines.length > 1) {
      if (/^[A-Z0-9\s().\-]{2,28}$/.test(line)) return false;
      if (/^(ผู้บรรยาย|ตัวเอก|NARRATOR|PROTAGONIST|VO)/i.test(line) && line.length < 24) {
        return false;
      }
    }
    if (/^\(.+\)$/.test(line)) return false;
    return true;
  });
  return filtered.join(" ").trim();
}

/**
 * Speaks a Thai/English line aloud using Web Speech API (for live Preview).
 */
export function speakLineInBrowser(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clean = extractSpokenLine(text);
  if (!clean) return;

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    const hasThai = /[\u0E00-\u0E7F]/.test(clean);
    utter.lang = hasThai ? "th-TH" : "en-US";
    utter.rate = 0.96;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore browser speech synthesis restrictions
  }
}

export function stopBrowserSpeech(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

/**
 * Wraps raw 16-bit mono PCM (24kHz) into a standard WAV ArrayBuffer
 * if a TTS model returns raw audio/L16 instead of audio/wav.
 */
export function pcm16ToWavBuffer(pcmBytes: Uint8Array, sampleRate = 24000): ArrayBuffer {
  const headerSize = 44;
  const buffer = new ArrayBuffer(headerSize + pcmBytes.length);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcmBytes.length, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, 1, true); // Channels = Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeStr(36, "data");
  view.setUint32(40, pcmBytes.length, true);

  new Uint8Array(buffer, headerSize).set(pcmBytes);
  return buffer;
}
