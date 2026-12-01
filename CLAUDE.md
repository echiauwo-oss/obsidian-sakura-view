# obsidian-sakura-view

Obsidian plugin: the vault as a cherry tree, one blossom per note. Plain JavaScript, no build step. `main.js` holds everything; `check.js` is the self-test (`node check.js [vault]`).

- Branch rules live in `BRANCHES` at the top of `main.js`. This public copy uses generic example branches; the author's own vault copy has personal ones and must not be copied in here.
- After any layout or drawing change, run `node check.js` and look at the view before calling it done.
