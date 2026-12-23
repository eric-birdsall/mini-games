// Turns a microphone take into a small MP3 that plays on every device. See
// PLAN.md. Browsers record in different formats (Safari MP4, Chrome WebM),
// so each take is decoded, tidied and encoded again here.
export const RATE = 24000;
const LOUDEST = 0.89;

// Opens the microphone and starts recording. stop() turns the microphone off
// (iPads play sound differently while it's on) and gives the take as a Blob.
export async function startTake() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: true },
  });
  const off = () => stream.getTracks().forEach((track) => track.stop());
  try {
    const recorder = new MediaRecorder(stream);
    const parts = [];
    recorder.ondataavailable = (event) => parts.push(event.data);
    const done = new Promise((resolve, reject) => {
      recorder.onstop = () =>
        resolve(new Blob(parts, { type: recorder.mimeType }));
      recorder.onerror = (event) => reject(event.error || event);
    });
    done.catch(() => {});
    recorder.start();
    return {
      stop() {
        if (recorder.state !== "inactive") recorder.stop();
        return done.finally(off);
      },
    };
  } catch (error) {
    off();
    throw error;
  }
}

// Any recording the browser can read, as one channel of samples at RATE.
export async function toSamples(blob, audio) {
  const heard = await audio.decodeAudioData(await blob.arrayBuffer());
  const offline = new OfflineAudioContext(
    1,
    Math.max(1, Math.ceil(heard.duration * RATE)),
    RATE,
  );
  const source = offline.createBufferSource();
  source.buffer = heard;
  source.connect(offline.destination);
  source.start();
  return (await offline.startRendering()).getChannelData(0);
}

export function peakOf(samples) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  return peak;
}

// Cuts the quiet from both ends, keeping `pad` seconds so no word is clipped.
export function trim(samples, rate = RATE, pad = 0.12) {
  const floor = Math.max(0.01, peakOf(samples) * 0.06);
  let from = 0;
  let to = samples.length - 1;
  while (from < to && Math.abs(samples[from]) < floor) from++;
  while (to > from && Math.abs(samples[to]) < floor) to--;
  const room = Math.round(pad * rate);
  return samples.slice(Math.max(0, from - room), to + room + 1);
}

// Brings a take to the same loudness as the built-in voices.
export function level(samples) {
  const peak = peakOf(samples);
  if (peak < 0.001) return samples;
  return samples.map((s) => (s * LOUDEST) / peak);
}

// What was wrong with a take, or null when it's fine.
export function problemWith(samples) {
  const peak = peakOf(samples);
  if (peak < 0.01) return "silent";
  if (peak < 0.06) return "quiet";
  let clipped = 0;
  for (const s of samples) if (Math.abs(s) > 0.995) clipped++;
  return clipped > samples.length * 0.002 ? "loud" : null;
}

// The encoder is only downloaded when something is recorded.
export async function toMp3(samples, rate = RATE) {
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const encoder = new Mp3Encoder(1, rate, 64);
  const pcm = Int16Array.from(
    samples,
    (s) => Math.max(-1, Math.min(1, s)) * 32767,
  );
  const parts = [];
  for (let i = 0; i < pcm.length; i += 1152)
    parts.push(encoder.encodeBuffer(pcm.subarray(i, i + 1152)));
  parts.push(encoder.flush());
  const bytes = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}
