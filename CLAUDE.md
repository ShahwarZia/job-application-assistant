# job-application-assistant

The web page for the API of `cover-letter-agent`: a Nuxt app that shows jobs for my profile and the cover letters for my review. The API is in Python and in its own repo. `uvx` loads it from GitHub, so nobody needs a clone.

Status: the app starts with one command and has its look, its menu and four pages. If my files are missing, Home shows the first start page. Jobs, Letters and My data have only their heading.

## Commands

| Command | What it does | Page | API |
|---|---|---|---|
| `pnpm demo` | builds the page and shows a fictional person | 3001 | 8001 |
| `pnpm dev` | the demo again, and the page reloads while I change the code | 3001 | 8001 |
| `pnpm start` | builds the page and uses my own files and my key | 3000 | 8000 |

- `pnpm lint`, `pnpm typecheck`: the checks without a browser.
- `pnpm test`: the browser tests, for a desktop and a phone. They start `pnpm demo`, or use the demo that already runs. So stop an old demo first, or they test the old build.
- The browser of the tests comes with `pnpm exec playwright install --with-deps chromium`. That asks for my password.
- `pnpm types`: makes `app/types/api.d.ts` from the API's own description. CI makes it again and fails if it is different. Never change this file by hand.
- To take a new version of the API, change the tag in `from-api` in `package.json`, then run `pnpm types` and `pnpm typecheck`.

## Rules

- Never commit, push or open PRs. Leave changes uncommitted and suggest one commit message per logical change.
- Never put Claude session links in commit messages or PR descriptions.
- Do not add dependencies without asking.
- You only start the demo: `pnpm dev` or `pnpm demo`. Never run `pnpm start` or the API without `--demo`. They use my real profile, my letters and my key.
- Never open a page or a URL on port 3000 or 8000. That is my own app with my real letters.
- Never open `.env`, which holds my real API key, not with a shell command or a script either.
- Tests, texts and pictures use only fictional data.
- After every change run `pnpm lint`, `pnpm typecheck` and `pnpm test`. All must pass.

## How the parts talk to each other

- The browser asks only the server of this app. `server/routes/api/[...path].ts` passes the requests on. So the browser needs one address, and the API needs no CORS.
- `ssr: false`: only I use this app, on my own PC. Nothing has to be rendered on a server for search engines, and there is no second place where a page can fail. The Nuxt server still runs, for the requests to the API.
- The default address of the API is the demo (8001). Only `scripts/serve.mjs` sets my own API (8000), and only if `.env.demo` hasn't set an address. So a missing setting never shows my real letters.
- Without an address, the finished build and `nuxt dev` listen in the whole network, and the build takes every host name. `pnpm dev` has `--host 127.0.0.1`. For the build, `scripts/serve.mjs` sets it, and `server/middleware/host.ts` refuses other host names (DNS rebinding). The API can't check that, because all its requests come from this server.
- The page is ready before the API. `useSetup()` asks `GET /api/setup` every second until it answers, once for the whole app.
- `.env` holds the settings for the model. The API reads it from the folder where it starts, and that is this repo.

## The look

- `app/assets/css/main.css` holds all colours and fonts, `app/app.config.ts` the form of the buttons. A page uses only their names, never a colour code. The one exception is `app/spa-loading-template.html`, which shows before the CSS has loaded.
- `desk` in `main.css` is the only width where the app changes: from there on the menu stands on the left, below it the app looks as on a phone. The menu itself is small below 1280 px, until I choose something else.
- The green pencil (`components/pencil/`) marks what matters: the open page, and where it is my turn.
- Nothing bounces at the edges: `overscroll-behavior: none` in `main.css` counts for the page and for every area that scrolls. Later, a swipe to the side will change the column on Home, and without this line Chrome would go back a page instead.
- Fonts and icons come from npm packages, so the page asks no other server. No dark mode, because the design has none.
- Before you say that a page matches the design, take a picture of it in the same size and compare the two.

## Traps

- `uvx` takes Python 3.15 without `--python 3.14`.
- TypeScript stays at `~6.0.3`: `vue-tsc` and `typescript-eslint` don't run with TypeScript 7 yet.
- `nuxt dev` sometimes reads the port before `.env.demo` and then takes 3000. So the port stands in the command too, with `--strictPort`.
- After Ctrl+C the API prints a long traceback, because it gets the signal twice. That is harmless.
