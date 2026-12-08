# One agent turn, three fixes

**Live page: https://yashgix.github.io/actual-case-study/**

An interactive page about three contributions to [Actual AI](https://actual.ai)'s plugin and CLI. Each one is a small
demo that puts the original behavior next to the fix.

| Fix                                                                                        | Pull request                                                                                   | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New repository checks: check an agent's work before and during a repository's first commit | [actual-software/actual-cli#1075](https://github.com/actual-software/actual-cli/pull/1075)     | ![merged](https://img.shields.io/badge/merged-8250df) via [#1080](https://github.com/actual-software/actual-cli/pull/1080) as [`79cfef6`](https://github.com/actual-software/actual-cli/commit/79cfef6923c30d5b8361722e75f5704a66bac289) and [`ae4fd5c`](https://github.com/actual-software/actual-cli/commit/ae4fd5c148c7f659829c3f481aee0a50ffc6d8bc), followed by two follow-up fixes by Actual, released in [v0.21.0](https://github.com/actual-software/actual-cli/releases/tag/v0.21.0)                                                                             |
| Rule changes: check a cleared rule again when it changes, and keep the other passes        | [actual-software/actual-cli#1076](https://github.com/actual-software/actual-cli/pull/1076)     | ![merged](https://img.shields.io/badge/merged-8250df) via [#1078](https://github.com/actual-software/actual-cli/pull/1078) as [`e09c106`](https://github.com/actual-software/actual-cli/commit/e09c106677120819ee21ec4046e2f7265212f474), released in [v0.21.0](https://github.com/actual-software/actual-cli/releases/tag/v0.21.0)                                                                                                                                                                                                                                       |
| Permission handling: approve the agent's ADR report when the repository path needs quotes  | [actual-software/actual-plugin#119](https://github.com/actual-software/actual-plugin/pull/119) | ![merged](https://img.shields.io/badge/merged-8250df) via [#121](https://github.com/actual-software/actual-plugin/pull/121) as [`30e3d77`](https://github.com/actual-software/actual-plugin/commit/30e3d77c1317a922e199d0577bd322d9782ae50a), [`a66573a`](https://github.com/actual-software/actual-plugin/commit/a66573a83cbdc9001a0555657a44682a449b270a) and [`7fb0d53`](https://github.com/actual-software/actual-plugin/commit/7fb0d5386d8ffc89e08ff1b9aadfe6b4d89831ca), released in [v3.6.1](https://github.com/actual-software/actual-plugin/releases/tag/v3.6.1) |

The demos are simulations. Every state they show was checked against the real plugin hooks, builds of the CLI before
and after each fix, or recorded Claude Code sessions. `assets/model.js` holds those states and `test/model.test.js`
pins them.

## Run it

It is a static page with no build step and no runtime dependencies.

```bash
npm run serve   # then open http://localhost:8080
```

## Check it

```bash
npm install
npm run lint    # ESLint and Prettier
npm test        # node --test
npm run format
```

Not affiliated with Actual AI.
