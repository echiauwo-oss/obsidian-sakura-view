# Sakura view

An Obsidian plugin that shows your vault as a cherry tree at night. Every note is a blossom, each subject grows its own branch, and the moon is your `Home.md`.

Designed and directed by Elliot Chia, built with [Claude Code](https://claude.com/claude-code).

![Sakura view in the Obsidian sidebar](screenshot.png)

## What it does
- One blossom per note. Click a blossom to open the note; click the moon to open `Home.md`.
- The open note's blossom pulses.
- New notes bloom on their own, and the tree shrinks to fit as the vault grows.
- Petals drift down. The tree is painted once and cached, so each frame only draws the petals (about 1 ms at 30 fps, paused when the panel is hidden).

## Install
1. Copy `main.js`, `manifest.json`, `styles.css` and `logo.png` into `<your vault>/.obsidian/plugins/sakura-view/`.
2. In Obsidian, turn on community plugins and enable **Sakura view**.
3. It opens in the right sidebar. If you close it, run **Open sakura view** from the command palette.

## Make it yours
Branches are set by the `BRANCHES` list at the top of `main.js`. A note goes on the first branch it matches:
- `tags`: any of the note's frontmatter tags (`tags: [physics, lab]`)
- `folders`: the note's top-level folder
- `topics`: note names inside a `Topics/` folder

The first six branches grow on the main limb, the rest on the small top-left limb, and anything unmatched goes to **Other**.

## Check
```
node check.js                 # sample notes
node check.js path/to/vault   # your vault
```
Checks that every note gets exactly one blossom and nothing leaves the frame, including with 150 extra notes.

## License
Code: MIT, see [LICENSE](LICENSE). The Studio Xie name, logo (`logo.png`) and signature text are not covered by the license and may not be reused.
