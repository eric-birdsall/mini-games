"""Record Circuit City's voice: every line of voicePhrases() in
shared/circuitCity.js, packed into src/assets/circuit-city/voice.mp3 and .json.
Uses the recorder in make_pizza_voice.py (see there for what it needs).
  ~/.cache/kokoro/venv/bin/python tools/make_circuit_voice.py [voice]
"""
import json, os, subprocess

import make_pizza_voice as recorder


def phrases():
    script = "import('./shared/circuitCity.js').then(m => console.log(JSON.stringify(m.voicePhrases())))"
    return json.loads(subprocess.run(["node", "-e", script], cwd=recorder.ROOT, check=True,
                                     capture_output=True, text=True).stdout)


if __name__ == "__main__":
    recorder.phrases = phrases
    recorder.OUT = os.path.join(recorder.ROOT, "src", "assets", "circuit-city")
    os.makedirs(recorder.OUT, exist_ok=True)
    recorder.main()
