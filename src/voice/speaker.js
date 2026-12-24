// Speaks a game's lines ({text, keys}) from its recorded voice sprite (an MP3
// and {key: [start, seconds]}); until that has loaded, or if it can't, the
// browser's own speech reads the text.
export function speaker(audio, url, map) {
  const synth = window.speechSynthesis;
  let clips = null;
  let playing = [];
  if (audio)
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((bytes) => audio.decodeAudioData(bytes))
      .then((buffer) => (clips = buffer))
      .catch(() => {});

  function hush() {
    for (const source of playing)
      try {
        source.stop();
      } catch {}
    playing = [];
    synth?.cancel();
  }
  return {
    hush,
    say({ text, keys }) {
      hush();
      if (clips && audio.state === "running" && keys.every((k) => map[k])) {
        let at = audio.currentTime + 0.05;
        for (const key of keys) {
          const [start, length] = map[key];
          const source = audio.createBufferSource();
          source.buffer = clips;
          source.connect(audio.destination);
          source.start(at, Math.max(0, start - 0.04), length + 0.1);
          playing.push(source);
          at += length + 0.14;
        }
        return;
      }
      if (!synth) return;
      const line = new SpeechSynthesisUtterance(text);
      line.voice =
        synth
          .getVoices()
          .find(
            (v) => /^en/i.test(v.lang) && /samantha|natural/i.test(v.name),
          ) || null;
      line.rate = 0.9;
      line.pitch = 1.1;
      synth.speak(line);
    },
  };
}
