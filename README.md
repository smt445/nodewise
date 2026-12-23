# Nodewise

**Practice C++ data structures in the browser: write the code, run the tests, see the pointers.**

### ▶ [Try it live: smt445.github.io/nodewise](https://smt445.github.io/nodewise/)

Nodewise is a free, open-source practice site for linked lists, stacks, queues, binary trees, search trees, AVL trees, hashing and graphs. Everything runs in your browser. There is no sign-up and no server: your code and progress are saved in your own browser only.

<!-- demo.gif goes here once recorded -->

## What you get

- **339 questions** in three sets: *Lists & ADTs*, *Trees*, *Hashing & Graphs*.
  - pointer micro-drills, full class implementations, algorithms on a given class, Stack/Queue client problems, small multi-file projects
  - 114 *Find the bug* programs: each one has exactly one bug to locate and fix
- **Auto-graded tests** with partial credit, shown like an online judge: what was expected, what your code printed, and where they differ.
- **A memory visualizer** that draws your nodes and pointers step by step, so you can see a broken `next` link instead of guessing.
- **Memory checks**: leaks, double deletes and use-after-free are reported after each run.
- **Diagnosis hints** that turn a crash or a wrong answer into a plain-English next step.
- **Short lessons** on hashing and graphs, and a *Tactics* page on how to plan before you code.
- **Exam mode**: a timer and grade-only feedback, for practising under time pressure.

## How it works

Nodewise does not compile real C++. It ships its own small interpreter, written in JavaScript, for the subset of C++ these exercises need: classes, templates, pointers, `new`/`delete`, references, recursion, `std::stack`, `std::queue`, `std::vector`, `std::string` and friends. Because the interpreter owns the heap, it can draw every object and catch every leak.

```
js/engine/parser.js     tokenizer + parser -> AST
js/engine/typecheck.js  static checks with compiler-style messages
js/engine/interp.js     tree-walking interpreter, heap model, step trace, leak report
js/engine/grader.js     runs the tests, compares output, computes the grade
js/content/bank.js      the questions: statement, files, reference solution, tests
js/content/expected.js  expected outputs (generated, see below)
js/viz.js               the pointer / tree visualizer (SVG)
js/doctor.js            turns failures into hints
js/app.js               the editor page
js/learn.js             lessons
js/progress-io.js       progress export / import (in progress)
js/counter.js           optional privacy-friendly page-view counter (off by default)
js/sync.js              optional cloud sync of progress (GitHub sign-in via Supabase, off by default)
supabase/schema.sql     the table and its row level security rules
```

The scripts are plain classic scripts with no build step, so the site is just static files.

## Run it locally

Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

then visit http://localhost:8000.

## Tests

Requires Node 18 or newer. No dependencies to install.

```
npm test
```

The suite checks the interpreter, runs every reference solution against its tests, checks that every *Find the bug* program fails before its fix and passes after it, and scans the shipped files so nothing unwanted (third-party requests, personal data) slips in.

## Adding a question

1. Add a `Q({ ... })` entry to `js/content/bank.js` with a statement, the files, a reference solution and tests.
2. Regenerate the expected outputs from the reference solutions:
   ```
   npm run gen
   ```
3. Run `npm test`.

## Privacy

- No account needed. Cloud sync is optional; without it there are no cookies and nothing about you is stored anywhere but your browser.
- Code and progress live in your browser's `localStorage` under keys that start with `nodewise:`.
- Fonts and the editor are served from this repository, not from a CDN.
- **If you sign in to sync**, the site's Supabase project stores your GitHub username and email (for sign-in, kept by Supabase Auth) and one copy of your saved progress. The database only lets each account read and write its own row (row level security, see `supabase/schema.sql`). Signing out leaves your progress in the browser. **Delete cloud copy** removes your progress from the cloud; to remove the sign-in record as well, open an issue.
- If the optional counter in `js/counter.js` is turned on, each page load sends one request with the page path only. Visitors with Do Not Track or Global Privacy Control turned on are not counted.

## Cloud sync (optional)

Signed-in users can continue on another device. Sync is off until `SUPABASE_URL` and `SUPABASE_KEY` are set in `js/sync.js`. To run your own copy:

1. Create a Supabase project and run `supabase/schema.sql` in its SQL editor.
2. Create a GitHub OAuth app whose callback URL is the one Supabase shows under Authentication → Providers → GitHub, and enable that provider.
3. Add your site's address to Authentication → URL Configuration.
4. Put the project URL and the **anon / publishable** key in `js/sync.js`. Never the secret / service_role key: `npm test` fails if one appears.

Sync copies the `nodewise:` keys of localStorage as one snapshot. When both this browser and the cloud changed since the last sync, the user is asked which copy to keep.

## Feedback

Found a wrong test, a confusing statement or a crash? Use the **Feedback** button on the site, or [open an issue](https://github.com/smt445/nodewise/issues/new/choose).

## Credits

Built with help from [Claude](https://claude.ai), Anthropic's AI assistant.

- [Ace](https://ace.c9.io/) code editor (BSD licence), in `vendor/ace/`
- [supabase-js](https://github.com/supabase/supabase-js) (MIT licence), in `vendor/supabase/`
- [Inter](https://rsms.me/inter/), [Space Grotesk](https://github.com/floriankarsten/space-grotesk) and [IBM Plex Mono](https://github.com/IBM/plex) fonts (SIL Open Font License), in `vendor/fonts/`

## License

MIT. See [LICENSE](LICENSE).
