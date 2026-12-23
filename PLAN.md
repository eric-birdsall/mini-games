# Record My Voice: plan

Let a parent record every line a game says. The game then plays in their voice.

**Is it possible?** Yes, all of it, in the browser, with no server. The least certain part is saving files and using the microphone inside an iPad Home Screen app, so that gets tested first (Phase 0).

## How it works for a parent

1. Open **Record My Voice** and pick a game.
2. Allow the microphone and do a quick sound check.
3. A phrase appears in big text. Tap **Record**, say it, tap **Stop**. It plays back. Tap **Next** or **Try again**.
4. Stop at any time. Progress is saved on the device, and unrecorded phrases keep the built-in voice.
5. At the end:
   - **Use it now** turns the voice on for this device.
   - **Save a copy** saves one `.zip` to the computer.
6. On another device, open Record My Voice, pick the game, tap **Add a voice** and choose the `.zip`.
7. The same screen switches between "My voice" and "Built-in voice", or removes the recording.

"Use it now" is an addition to the original idea. It means nobody has to save a zip and upload it again on the device they just recorded on. The zip is the backup, and the way to move a voice to another device.

## Where things stand today

| Game          | Phrases              | Voice now                                       | Work needed                                                  |
| ------------- | -------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| Perfect Pizza | 92, about 365 words  | Generated clips, each with a key                | Small. `voicePhrases()` already lists every key and its text |
| Look & Find   | About 540 as written | The browser's own speech, with no keys or clips | Medium. Needs keys and a shorter script (below)              |
| Other games   | None                 | They don't speak                                | None until they get spoken lines                             |

Both games have their own copy of the `speaker()` code, so that becomes one shared file.

Hungry Monster also talks, but it lives in its own project folder. It could use the same zip format later.

### Look & Find needs a shorter script

It has 179 objects, and each one appears in three sentences ("Can you find the…", "You found the…", "That's the…"). Nobody will record 540 lines. When a parent's voice is on, use:

- 179 × "Can you find the hedgehog?"
- 4 × praise without the object's name ("You found it!")
- 1 × "Hmm, not that one", followed by the question again
- 3 × the finishing line (5, 6 or 8 things found)

That is **187 lines**. They are grouped by picture (woodland, playroom, space), so a parent can finish one picture and use it straight away.

Joining a recorded "Can you find the" to a separate "hedgehog" would need fewer words, but it sounds choppy. Whole sentences sound like a person.

### How long recording takes

Allowing about 7 seconds a line, with playback and a few retakes:

- Perfect Pizza: about 10 to 15 minutes
- Look & Find: about 20 to 30 minutes, or under 15 for one picture

## Main decisions

| Question              | Choice                                                      | Why                                                                                              |
| --------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Audio format          | MP3, mono, made on the device                               | Browsers record in different formats, and some can't play each other's. MP3 plays on all of them |
| MP3 encoder           | `@breezystack/lamejs`, loaded only on the recording screen  | Kids' devices never download it. It is LGPL-3.0, so keep its license notice                      |
| If the encoder fails  | Save WAV instead                                            | Needs no library and plays everywhere, but the files are several times bigger                    |
| Zip                   | `fflate` (MIT, small)                                       | Reads and writes zips, including ones a computer has unzipped and zipped again                   |
| Where voices are kept | IndexedDB on the device                                     | `localStorage` is too small for audio. The menu's **Refresh** button doesn't clear IndexedDB     |
| Missing phrases       | A line uses the parent's voice only if every piece is there | Avoids switching voices halfway through a sentence                                               |
| Who can open it       | Grown-ups only, behind the existing code                    | It asks for the microphone, and kids shouldn't delete recordings                                 |

The **Record My Voice** tile goes on the grown-ups page (`play/?grown`) and on the full game menu, but not on the kids' menu.

## What's in the zip

```
perfectpizza-voice.zip
  voice.json
  clips/order.mp3
  clips/please.mp3
  clips/step_pick_dough.mp3
  ...
```

```json
{
  "format": "mini-games-voice",
  "version": 1,
  "game": "perfectpizza",
  "name": "My voice",
  "recorded": "2026-12-22",
  "clips": {
    "order": {
      "file": "clips/order.mp3",
      "seconds": 1.4,
      "text": "Can I have a pizza,"
    }
  }
}
```

Saving each phrase's `text` matters. If a line in the game changes later, that clip no longer matches, so the game falls back to the built-in voice for it and the recorder offers just that line again.

Expected size: around 1 MB for Perfect Pizza and 2 MB for Look & Find.

## Recording quality

After each take, on the device:

1. Trim the silence at both ends, keeping a little room so words aren't clipped.
2. Even out the loudness, so a quiet take matches a loud one.
3. Check for problems and say so kindly: "That was very quiet", "That was too loud", "I didn't hear anything".

Two more details:

- Some Perfect Pizza lines are pieces of a sentence ("with three pineapples, … please!"). Show the full sentence with the piece highlighted, and offer to play the built-in voice, so the parent knows how to say it.
- Turn the microphone off before playing anything back. iPads can change how sound plays while the microphone is on.

## Code layout

| File                            | Job                                                                              |
| ------------------------------- | -------------------------------------------------------------------------------- |
| `src/voice/speaker.js`          | One shared `speaker()`: parent's voice, then built-in clips, then browser speech |
| `src/voice/store.js`            | Save, load and remove voices and unfinished recordings (IndexedDB)               |
| `src/voice/pack.js`             | Make and read the zip, and check that it's valid                                 |
| `src/voice/capture.js`          | Microphone, trimming, loudness and MP3                                           |
| `src/voice/recorder.js`, `.css` | The full-screen recording screen                                                 |
| `shared/voiceGames.js`          | Which games can be recorded, and each one's phrases                              |
| `shared/lookAndFind.js`         | Gains `voicePhrases()` with keys and the shorter script                          |
| `tests/voice*.test.js`          | Zip round trip, bad zips, trimming, phrase keys and fallback                     |

`src/perfectPizza.js` and `src/foodFinder.js` switch to the shared speaker. Both have uncommitted edits right now, so commit or set those aside first.

A game becomes recordable by adding one entry to `shared/voiceGames.js`, so any future talking game gets this almost for free.

## Controls

Following the project rules, the recording screen works with touch, mouse, keyboard and an Xbox controller, and fills the screen.

| Action          | Touch / mouse | Keyboard   | Controller |
| --------------- | ------------- | ---------- | ---------- |
| Record / stop   | Big button    | Space      | A          |
| Hear it again   | Button        | P          | X          |
| Previous / next | Arrows        | Left/right | D-pad      |
| Leave (saves)   | Back          | Esc        | B          |

The zip step needs the device's own file picker, which a controller can't drive.

## Privacy

- Recordings never leave the device unless the parent shares the zip themselves. There is no upload to a server, and "Add a voice" only reads the file locally.
- The microphone is on only while recording, with a clear red light on screen.
- The recording screen says both of these in one plain sentence.

## Checking an added zip

Treat every zip as untrusted:

- The `format`, `version` and `game` must match. If it's for another game, say which one.
- Ignore any file that isn't listed in `voice.json`, and any key the game doesn't have.
- Limit the file count, the size of each clip and the total unzipped size.
- Skip clips that won't play, and report the result: "88 of 92 lines added".
- Keep the old voice until the new one is fully saved.

## Risks

| Risk                                                            | What to do                                                                                                                   |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Each iPad Home Screen icon keeps its own storage                | Add the voice from inside the icon the child uses. Say this on screen, as the grown-ups page already does for released games |
| Saving a zip from an iPad Home Screen app may not work normally | Offer the iPad's Share sheet as well as a download. Test in Phase 0                                                          |
| The browser may clear stored voices when space runs low         | Ask for persistent storage, and always encourage saving the zip                                                              |
| The microphone only works on secure pages                       | The live site (https) and `localhost` are fine. Another device opening the dev server over Wi-Fi is not                      |
| Parents give up partway                                         | Save after every take, put the most-heard lines first, and make a partly finished voice useful                               |
| Room noise or a poor microphone                                 | Sound check first, and a warning on bad takes                                                                                |

## Phases

**Phase 0: prove it on the iPad.** A throwaway page that records one phrase, makes an MP3, plays it, saves a zip and reads it back. Try it in Safari, in a Home Screen app and in Chrome on a computer. _Done when all three work, or we know which need another way._

The page is built: `play/voice-test/` on the site (`src/voice/testPage.js`). Its recording and zip code (`src/voice/capture.js`, `src/voice/pack.js`) is meant to be kept; the page itself is deleted once the results are in.

**Phase 1: play in a parent's voice.** The shared speaker, device storage and zip reading, for Perfect Pizza. Test with a hand-made zip. _Done when an added zip changes the voice, and removing it brings the built-in voice back._

**Phase 2: the recording screen.** The tile, sound check, record and review, autosave, "Use it now" and "Save a copy", for Perfect Pizza. _Done when a parent can record on a computer and hear it on the iPad._

**Phase 3: Look & Find.** Keys, the shorter script and recording by picture. _Done when one finished picture plays fully in the parent's voice._ This also makes it possible to replace that game's robotic built-in voice with generated clips.

**Later, if wanted:** more than one voice per game (Mum, Dad, Grandma), sharing a voice by link (this would need a server), and Hungry Monster.

## Not included

- Cloning a voice from a few samples. It would mean far less recording, but it needs an outside AI service, a parent's voice sent off the device, and an ongoing cost.
- Accounts, cloud storage or syncing between devices.
