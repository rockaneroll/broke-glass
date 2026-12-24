# Contributing to broke-glass

The lab is small and opinionated, and it is open. There are three ways in, from an afternoon to a month.

## 1. Tell us what you see

The lab is drawn on canvases and runs on whatever is in your hand. Reports from real devices are worth as much as code: a phone it stutters on, a browser that draws a plate wrong, a control too small for a finger, a tool a screen reader cannot follow.

Open the [live lab](https://rockaneroll.github.io/broke-glass/), break it, and [open an issue](https://github.com/rockaneroll/broke-glass/issues/new/choose) with the device, the browser and the plate. A screenshot or a short recording helps more than a description.

## 2. Fix or improve something

Issues marked [`good first issue`](https://github.com/rockaneroll/broke-glass/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) are scoped to one sitting and say where to start. For anything larger, say what you intend in the issue or in [Discussions](https://github.com/rockaneroll/broke-glass/discussions) before you write it, so the work is not wasted.

```sh
git clone https://github.com/rockaneroll/broke-glass.git
cd broke-glass
npm install                       # Node ^22.13, ^24 or 26 and later
npx playwright install chromium   # once, for the browser suite
npm run dev                       # the lab at http://localhost:5173/
```

Before you open a pull request:

```sh
npm run typecheck && npm run build && npm test
npm run check:bundle
```

`npm test` runs the linter, the import boundaries, the unit suite and the browser suite, and takes a few minutes. If your change could cost frames, run `npm run test:perf` after the build as well: CI does not measure the performance budgets on a pull request. Every command is described under **Gates** in the [README](README.md#lab-controls).

A pull request runs the same gates on GitHub in about four minutes. Nothing is deployed from a pull request.

## 3. Add a paradigm

Slot 09 is open. A paradigm is one folder, two registry entries and its rows in the README; the showcase around it is not edited. The file contract, the rules and the silhouette rule are in the README under [**Contribute Paradigm #09**](README.md#lab-controls). Read the silhouette rule first: if your home screen reads as a plate that is already there under the blur, it is not a new paradigm yet.

Propose it in [Discussions](https://github.com/rockaneroll/broke-glass/discussions) with a sketch or a reference before you build it. Subjective taste decides here, and it is cheaper to find that out early.

## House style

- TypeScript, single quotes, no semicolons, two-space indentation. `npm run lint` checks it; nothing reformats your code.
- Comments say why, in plain sentences.
- Commit subjects name the area and the change, as the history does: `fix(devices): …`, `feat(media): …`, `docs(readme): …`.
- One change per pull request, with what you checked and what you could not.

## Licence

broke-glass is [MIT](LICENSE). By contributing you agree that your contribution is released under it.
