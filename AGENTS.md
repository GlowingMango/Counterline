# Working on Counterline

Read README.md and docs/model.md. The app is an offline two-line MIDI arranger. Keep imported music and personal preference data local. Use synthetic examples and the four-bar built-in demo for fixtures.

- Edit src/ and tools/. The generated dist/Counterline.html comes from npm run build. The small build script concatenates scripts in order and removes named function exports. Keep this in mind when introducing modules.
- src/music.js owns MIDI encoding, motif transformations, deduplication, locked bars and features. src/preferences.js owns the posterior and suggestion rule. src/study.js owns the study format and DAW corrections. src/logic.js and src/audio.js handle interactions and playback.
- Run npm test from the repository root. The tests include a DOM stub and numerical checks. Verify sound, layout and downloads in a browser when available. Use a before-and-after MIDI comparison to evaluate musical changes.
- Keep the lead and locked bars fixed. Treat only explicit votes as preferences. Preserve the original session if an import fails. Document changes to feature semantics and the study version.
- For parallel work in Claude and Codex, give each change a branch and a small acceptance test. Merge shared schema changes before editing dependent components.
