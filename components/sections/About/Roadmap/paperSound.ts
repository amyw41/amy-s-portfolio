import { ROADMAP_IN_PAPER_SOUND_FADE_S, ROADMAP_IN_PAPER_SOUND_S } from "@/lib/motion";
import { decode, makeSound, trimLeadingSilence, type Sound } from "@/lib/sound";

// The paper sound (floraphonic "paper collect", Amy's pick, 2026-12-03).
// Decoded once per visit and shared by:
// - the photo turning over and back (Postcard.tsx): the whole clip;
// - each paper landing as the About page loads in (index.tsx): a short cut
//   of it (ROADMAP_IN_PAPER_SOUND_S, its tail faded), so three in a row
//   are a soft patter rather than three full rustles.
// The file opens with about 0.12s of near-silence (Amy, 2026-12-03: it
// sounded late), cut off so it lands with what it's for.
const SRC = "/sounds/paper-collect.mp3";

let buffer: Promise<AudioBuffer | null> | null = null;
const loadBuffer = () => (buffer ??= decode(SRC).then((b) => (b ? trimLeadingSilence(b) : null)));

/** The first `seconds` of the clip, mono, its last `fadeS` faded out. */
function cut(source: AudioBuffer, seconds: number, fadeS: number): AudioBuffer {
  const count = Math.max(1, Math.min(Math.round(seconds * source.sampleRate), source.length));
  const fade = Math.round(fadeS * source.sampleRate);
  const out = new AudioBuffer({ length: count, sampleRate: source.sampleRate, numberOfChannels: 1 });
  const data = out.getChannelData(0);
  const channels = Array.from({ length: source.numberOfChannels }, (_, c) => source.getChannelData(c));
  for (let i = 0; i < count; i++) {
    let v = 0;
    for (const ch of channels) v += ch[i];
    v /= channels.length;
    const left = count - i;
    data[i] = left < fade ? (v * left) / fade : v;
  }
  return out;
}

let flip: Promise<Sound | null> | null = null;
/** The photo turning over: the whole clip. */
export const loadFlipSound = () => (flip ??= loadBuffer().then((b) => (b ? makeSound(b, 3) : null)));

let landing: Promise<Sound | null> | null = null;
/** A paper landing on the load-in: a short cut, one voice per paper. */
export const loadLandingSound = () =>
  (landing ??= loadBuffer().then((b) =>
    b ? makeSound(cut(b, ROADMAP_IN_PAPER_SOUND_S, ROADMAP_IN_PAPER_SOUND_FADE_S), 3) : null,
  ));

// Start decoding as soon as the About page's code arrives (often while
// home is still showing, as the link is prefetched), so the first paper
// doesn't land before its sound is ready.
if (typeof window !== "undefined") loadLandingSound();
