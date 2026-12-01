# How we used Kiro: REANIMAMP

> Devpost "how you used Kiro" section. Live app: https://reanimamp.vercel.app. Source (MIT): https://github.com/mrvonkalus/winamp-ai-visualizer

**REANIMAMP** is a browser-based, Winamp-classic-style music player and WebGL2 visualizer with an AI skin + preset "summoner", brought back from the MilkDrop era for Kiroween 2026 (**Resurrection** category). It was built with the [Kiro](https://kiro.dev) CLI 3.5 (model: Claude Sonnet 4.5), driven headless from specs, with human review between runs.

## Specs
The work starts from a spec in `.kiro/specs/visualizer/`: EARS-style requirements, a design doc (audio graph, preset runtime, schema rules), and a checkbox task list. Kiro refined the acceptance criteria and schema rules before implementing, then ticked tasks as it finished them. Every later pass (milestone 2, the Dec 1 polish pass, the demo package) was added to `tasks.md` as a new milestone, so the spec is a running log of what Kiro built.

## Steering
Three steering files in `.kiro/steering/` stay in Kiro's context on every run:
- **product.md**: what we're building, for whom, and the hackathon must-haves
- **structure.md**: folder layout (`src/audio`, `src/player`, `src/viz`, `src/summoner`, `api/summon.ts`, `tests/`)
- **tech.md**: vanilla TypeScript + Vite (no framework), Web Audio, WebGL2 fragment shaders with feedback buffers, Vitest + fast-check, MIT, `.kiro/` committed and never gitignored

## Agent hooks
Four hooks live in `.kiro/hooks/` using the documented v1 JSON schema (`version: "v1"`, PascalCase triggers):
1. `typecheck-and-test-on-save.json` (`PostFileSave`, `src|tests|api/*.ts`): `tsc --noEmit` + Vitest
2. `schema-docs-sync.json` (`PostFileSave`, `schemas.ts`): agent prompt to keep design.md, README and property tests in sync with the validators
3. `shader-safety-review.json` (`PostFileSave`, `presets.ts`): agent prompt to review every preset for reserved GLSL words, unbounded loops, and black or blown-out output
4. `spec-task-verify.json` (`PostTaskExec`): `npm run build` after a spec task completes

Early drafts used the older `.kiro.hook` format; we moved to the v1 schema. On Dec 1, Kiro's hook loader (4 hooks read, 4 registered) warned that our `PostTaskExec` hook had a matcher, which does nothing for that trigger, so we removed it.

## The property-based testing story
fast-check properties earned their keep here, and the story includes a time they were weakened.

**Milestone 1 (Nov 21)** was built by Kiro CLI headless from the specs: Vite + TS app, Web Audio (file / mic / test tone), classic player UI, six WebGL2 presets with feedback buffers, an offline summoner plus a serverless `api/summon.ts` scaffold, and 37 tests including fast-check properties.

A later independent rerun of the properties failed: whitespace-only names, tiny floats and very short GLSL got past the validators. A follow-up pass tightened the validators but *also* relaxed generators, which left several tests tautological. They returned a boolean and never called `expect()` or `fc.assert()`, so they could not fail. Mutation testing proved it: a validator that allowed `min == max`, or GLSL under 10 characters, still passed. We rewrote those tests against the real validators, added negative properties (invalid ranges, NaN/Infinity, dangerous keys, blank names, short GLSL), and added `tests/meta.test.ts`, which fails the suite if any `it()` body has neither `expect(` nor `fc.assert(`.

**Dec 1 polish pass (Kiro):** a hue-preserving tone-map module with properties (output in [0,1], channel order kept, idempotent, never pure white for coloured input), draggable title bars clamped to the viewport (with clamp properties), Undo on summon, a playlist empty state, original bevel/LED CSS, and the hook fix. Headless-Chrome screenshots then showed "ice cathedral" was *still* a white disc. The tone-map sat in the final blit, but the RGBA8 feedback framebuffer had already clamped each channel, and the new additive feedback saturated everything to white. The follow-up moved the tone-map into every preset's `main()` before the framebuffer write and replaced additive feedback with a decaying `max()` trail. Two new properties lock that in: no summoned shader uses additive `uPrev` feedback, and `GLSL_MAIN` always tone-maps. White pixels in the centre went from 100% to 0%.

**Demo package (Kiro):** a `/?demo` mode driven by a pure, tested `demoTimeline()` (test tone, every built-in preset, two summons, under 90 s), plus README updates and this write-up draft.

The suite is now **95 tests in 10 files**. Every test asserts something.

## Headless Kiro CLI workflow
Each milestone was one bounded `kiro-cli chat --no-interactive --model claude-sonnet-4.5` run from a prompt file: ordered tasks, explicit "don't weaken tests" and "no deploy / no push" rules, and "run build + tests once at the end". Between runs a reviewer read the full diff, reran build and tests several times to check for flakiness, took headless-Chrome screenshots, and fixed or reverted what didn't hold up before committing. Kiro did the bulk of the implementation; review caught the cases where green tests didn't mean correct pixels.

## Shipping it (Vercel)
The app deploys to Vercel from this repo (Vite static build plus a serverless `api/summon.ts`). The first production deploy caught a bug that local tests could not: in an ES-module project the serverless function imported `../src/net/clientIp` without an extension, which Node refuses at runtime, and the bare `(Request) => Response` export did not match Vercel's Node runtime. We fixed the import extension, exported a web-standard `fetch` handler, and made the server answer `501` when no AI key is configured so the browser uses its richer offline summoner. The app never depends on a key.

## Kiro features we used, and ones we did not
Used: Kiro CLI 3.5 (headless, Claude Sonnet 4.5), specs, steering, agent hooks, and property-based testing (fast-check). Not used: Kiro IDE, Kiro Crew, custom agents, MCP servers or Kiro powers. We would rather say so than pad the list.

## What we'd do next
- Connect the serverless summoner to a hosted model so it can write new GLSL (today's offline summoner maps keywords and moods to shader templates deterministically)
- More built-in presets and a shareable preset gallery (export/import JSON already exists)
- An in-app skin editor
- Keyboard-only navigation and better accessibility for the windows

**Category:** Resurrection. **Entrant:** Ars Goetia Productions LLC. All CSS, shaders and UI are original (no assets from the player that inspired it), an homage rather than a fork. Demo audio is a generated test tone.
