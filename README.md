# One agent turn, three fixes

**Live page: https://yashgix.github.io/actual-case-study/**

An interactive page about three contributions to [Actual AI](https://actual.ai)'s plugin and CLI. Each one is a small
demo that puts the original behavior next to the fix.

| Fix                                                                                        | Pull request                                                                                   |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| New repository checks: check an agent's work before and during a repository's first commit | [actual-software/actual-cli#1075](https://github.com/actual-software/actual-cli/pull/1075)     |
| Rule changes: check a cleared rule again when it changes, and keep the other passes        | [actual-software/actual-cli#1076](https://github.com/actual-software/actual-cli/pull/1076)     |
| Permission handling: approve the agent's ADR report when the repository path needs quotes  | [actual-software/actual-plugin#119](https://github.com/actual-software/actual-plugin/pull/119) |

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
