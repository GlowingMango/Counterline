# Counterline

Counterline is an offline MIDI workbench for arranging a second melody against a fixed lead. You audition short alternatives, retain useful bars, and export editable notes to a DAW. The included four-bar example pairs *Hark! The Herald Angels Sing* with *Gloria* in D.

## Run it

Use Node.js 20 or newer. The build and tests use only Node's standard library.

```sh
npm test
```

Open `dist/Counterline.html` in a modern browser. The single file also works on another machine without Node. To rebuild without testing, run `npm run build`.

## Try the demo

1. Play A and B. The upper green line stays fixed. Solo the orange line if needed.
2. On take A, lock bars 1 and 4. Listen for the cello's approach to bar 4. The middle bars can still change.
3. Choose a take, skip both, or select a different cell in the grid. Only explicit A/B preferences update the model. Use **Save** to keep a take within this tab.
4. Use **Export study** to download a JSON file. **Open study** restores a version 0.2 session with its excerpts, selections, saved takes, constraints and active votes. Undo starts from the restored state.

## Bring a revision back from FL Studio

Use **Line MIDI** on A. Edit that line on its own in the piano roll. Export a one-track MIDI phrase beginning at the same bar, with the same meter. Preserve any opening silence. Choose **Compare my edit** to hear your revision in B against the same lead. The app reapplies the current locked bars. If you want to change a locked passage, unlock it before comparing. A vote records a musical preference. Simply importing an edit records its origin.

## Operating limits

- The app takes two monophonic phrases, 2, 4 or 8 bars, at one meter and tempo. It reads standard MIDI types 0 and 1 with a ticks-per-quarter timebase. Choose the same transposed key and pickup alignment for both parts.
- The source importer retains the highest simultaneous attack and trims overlapping notes. The correction importer expects one monophonic, non-drum track. Playback uses a small synthesizer. MIDI exports contain notes and velocity, without pedal, pitch bend or program changes.
- The app treats note onset, duration and pitch as identity. Audition dynamics changes in your DAW. Bar locks can rearticulate notes at their edges.
- Timing gets rounded to 480 ticks per quarter. Tempo and meter changes are ignored. Check imported phrases against your source before making decisions.
- The preference model is `laplace-duet-2`: 15 absolute features plus 4 relational ones (hang, follow, late, fast; see the model notes). Studies from `laplace-duet-1` still open; their votes are refitted.
- The project context labels the session. Each study trains its own preferences. There is no cross-project learning, server, telemetry or automatic saving. Version 0.1 exports lack the data needed to restore this search.
- **Open study**, **Apply sources** and **Reset demo** replace the current study. Export first. Study files include note data, filenames, revisions and prior decisions, including undone actions. Keep personal material outside Git.

See [the model and experiment notes](docs/model.md) for the assumptions behind the search. [AGENTS.md](AGENTS.md) describes the development workflow.
