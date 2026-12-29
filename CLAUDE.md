# job-application-assistant

The web page for the API of `cover-letter-agent`: a Nuxt app that shows jobs for my profile and the cover letters for my review. The API is in Python and in its own repo. `uvx` loads it from GitHub, so nobody needs a clone.

Status: Home shows the found jobs and my letters in four columns, and I start letters there. If my files are missing, it shows the first start page. I review, change, send back and approve a letter on its own page, and Letters lists all of them. Jobs and My data have only their heading.

## Commands

| Command | What it does | Page | API |
|---|---|---|---|
| `pnpm demo` | builds the page and shows a fictional person | 3001 | 8001 |
| `pnpm dev` | the demo again, and the page reloads while I change the code | 3001 | 8001 |
| `pnpm start` | builds the page and uses my own files and my key | 3000 | 8000 |

- `pnpm lint`, `pnpm typecheck`: the checks without a browser.
- `pnpm test:unit`: the tests of the functions in `app/utils/`, with Vitest.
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
- After every change run `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` and `pnpm test`. All must pass.

## How the parts talk to each other

- The browser asks only the server of this app. `server/routes/api/[...path].ts` passes the requests on. So the browser needs one address, and the API needs no CORS.
- `ssr: false`: only I use this app, on my own PC. Nothing has to be rendered on a server for search engines, and there is no second place where a page can fail. The Nuxt server still runs, for the requests to the API.
- The default address of the API is the demo (8001). Only `scripts/serve.mjs` sets my own API (8000), and only if `.env.demo` hasn't set an address. So a missing setting never shows my real letters.
- Without an address, the finished build and `nuxt dev` listen in the whole network, and the build takes every host name. `pnpm dev` has `--host 127.0.0.1`. For the build, `scripts/serve.mjs` sets it, and `server/middleware/host.ts` refuses other host names (DNS rebinding). The API can't check that, because all its requests come from this server.
- The page is ready before the API. `useSetup()` asks `GET /api/setup` every second until it answers, once for the whole app.
- `.env` holds the settings for the model. The API reads it from the folder where it starts, and that is this repo.

## Home and its data

- The data is there once for the whole app, in composables with `useState`. Only `useSetup()`, `useFoundJobs()` and `useLetters()` ask the API. A component never does, or the same question goes out several times and the answers can be different.
- `useWatchedLetters()` keeps the letters up to date, and only the layout calls it. It asks every 2 seconds, but only while a letter is written, and only for that one. The list loads again when the tab gets visible, because another tab or the terminal can change a letter.
- The API draws a page of a PDF and asks the job board for an ad only when it is asked. So load both only for what is on the screen.
- `utils/columns.ts` has the rules of the board: what lies in which column, in which order, and where the green circle is. `useBoard()` gives them the data.

| Column | What lies in it |
|---|---|
| Found | jobs without a letter that I haven't hidden. Those that ask for a language I don't speak well enough come last |
| Being written | first the one that is written now, then the queue in its order |
| Needs you | first the letters to review, then failed and stopped ones. If something lies here, it has the green circle, otherwise "Found" |
| Approved | exported letters |

- When Home opens, the first of these that isn't empty is wide: Needs you, Found, Being written, Approved. After that, only my click changes it, so nothing takes away what I am reading.
- The cards are a ring (`utils/ring.ts`): their order never changes, only the one in front. The top strip is the card before it. `useFrontCard()` remembers the front card, so the narrow column and the wide one always show the same.
- If a button doesn't work, a message at the top right gives the reason from the API (`problemOf()`), and the card stays where it was.

## The review of a letter

- `useReview(runId)` has all rules of the page: the fields, the check, "Undo" and my decision. `utils/review.ts` has the parts of it that need no page, with unit tests.
- **A text field with marks:** a `<textarea>` can't mark single words. So `review/TextField.vue` has the same text behind it, invisible, in the same font and width. This copy carries the wave and gives the field its height. If you change the font or the space of one, change both.
- **When a change is saved:** 1.5 seconds after the last key, when the cursor leaves the field, before each decision, and when I leave the page. The API checks it and answers with the marks. An empty line makes two paragraphs, and an empty field deletes its paragraph.
- Only what is different is sent, one change after the other (`inTurn()`). An answer changes the marks and the facts, but never a text that I have changed meanwhile.
- **Two windows:** each change names the letter that I have seen (`etag`). `letter` in `useReview()` is that one, and not simply the newest from `useLetters()`. If another window was faster, the API answers 409: the page shows the other text, and mine goes into a message that stays.
- If a save fails, my text stays in its field, and no decision goes out. If I have left the page already, my text is in a message too.
- **"Undo"** goes back one step at a time. A send back is a step too, because the new letter can be worse. The steps count only for the letter after my last change. Otherwise "Undo" would delete what another window has done.
- **An approval stops once** if its own save finds a problem that the page hasn't shown me for at least half a second. It compares the problems and not how many there are. The check never blocks an approval for good.
- The API doesn't say which paragraphs are the invitation and the greeting. They are the last two, so "Put it back" adds a sentence above them.
- Below `desk` there are three tabs, and "Approve" stands where the menu is on other pages. A page without the menu sets `hasNoBar` in `definePageMeta()`.

## Browser tests

- `tests/demo.spec.ts` is the only file that changes the demo. It runs once and not for each project, and it deletes all letters of the demo first.
- All other tests of the board, the review and the list give their own answers with `page.route()`, from `tests/answers.ts`. So they don't depend on what lies in the demo. The object that `answerLetters()` or `answerJobs()` returns can be changed during a test, as the API would do it.
- `tests/board.ts` finds the columns and cards, on the desktop and on a phone.
- If a test needs the time to pass, it moves the clock with `page.clock` and doesn't wait. Only the demo really needs its seconds for a letter.

## The look

- `app/assets/css/main.css` holds all colours and fonts, `app/app.config.ts` the form of the buttons. A page uses only their names, never a colour code. The one exception is `app/spa-loading-template.html`, which shows before the CSS has loaded.
- `desk` in `main.css` is the only width where the app changes: from there on the menu stands on the left, below it the app looks as on a phone. `useIsDesk()` has the same number for what CSS can't decide, so change both together. The menu itself is small below 1280 px, until I choose something else.
- The green pencil (`components/pencil/`) marks what matters: the open page, and where it is my turn.
- Nothing bounces at the edges: `overscroll-behavior: none` in `main.css` counts for the page and for every area that scrolls. Later, a swipe to the side will change the column on Home, and without this line Chrome would go back a page instead.
- Fonts and icons come from npm packages, so the page asks no other server. No dark mode, because the design has none.
- Before you say that a page matches the design, take a picture of it in the same size and compare the two.

## Traps

- `uvx` takes Python 3.15 without `--python 3.14`.
- TypeScript stays at `~6.0.3`: `vue-tsc` and `typescript-eslint` don't run with TypeScript 7 yet.
- `nuxt dev` sometimes reads the port before `.env.demo` and then takes 3000. So the port stands in the command too, with `--strictPort`.
- After Ctrl+C the API prints a long traceback, because it gets the signal twice. That is harmless.
- `fetch()` throws if nothing answers, for example after Ctrl+C in the terminal, and then a loop stops forever. So `onError` in `utils/api.ts` turns it into a normal answer with an error.
- `\b` in a regular expression doesn't work for "C++", "Node.js" or next to an "ü". `markWords()` checks for letters and digits itself.
- A job title can be one word that is wider than its column. It needs `job-title` and `lang="de"`.
- A small page needs `inert`, or the Tab key goes into a page that nobody can read.
- When a card leaves the stack, it is still in the page for a moment. So look for the front card by its ID (`data-card`), not for the first `article`.
- A disabled button loses the focus, also while it loads. `CardStack.vue` handles that, so the keyboard goes on in the next card.
- Pressing the mouse on a button leaves the text field first. If the letter gets shorter then, the button moves away before the release, and the click hits nothing. So whatever moves the letter goes through `useAfterPress()`.
- An iPhone gives a tapped button no focus. So nothing on a phone may open through the focus alone.
- With less than 16 px, a phone zooms into the page as soon as I tap a text field.
- The spell check of the browser takes the language of the device and underlines every German word. So the fields of a letter have `spellcheck="false"`.
- After the approval, the picture of a page has the signature, although the letter and its `etag` are the same. So the state is a part of its `version` in `RightSide.vue`.
- Without the old picture until the new one is there, the finished page flashes with each change. `review/Page.vue` keeps it and frees it afterwards (`URL.revokeObjectURL()`).
- On a screen with 150 % scaling, thin green lines show between the white strips of the letter. The shadow of 1 px in `review/Sheet.vue` closes them.
- A mark of the pencil needs a column of its own (`review/Note.vue`). On the edge of the text, it is in the wrong place in a smaller window.
- `[data-problem]` marks the reasons, and they stand in the page in the order of `problemsOf()`. The approval that stops finds the new one by its place, so don't change only one of the two.
