# job-application-assistant

The web page for the API of `cover-letter-agent`: a Nuxt app that shows jobs for my profile and the cover letters for my review. The API is in Python and in its own repo. `uvx` loads it from GitHub, so nobody needs a clone.

Status: Home shows the found jobs and my letters in four columns, and I start letters there. If my files are missing, it shows the first start page. On Jobs, I search with my own words and see all found jobs, with one ad beside them. I review, change, send back and approve a letter on its own page, and Letters lists all of them. On My data, I sort my skills and change my search, my address and my CV. The interview asks me about my career and makes facts of my answers, and on My facts I change them. Each step of the first start leads to its page.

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
- Tests, texts and pictures use only fictional data. That counts for a CV too: never open mine.
- No message and no console output holds a text from a CV.
- After every change run `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` and `pnpm test`. All must pass.

## How the parts talk to each other

- The browser asks only the server of this app. `server/routes/api/[...path].ts` passes the requests on. So the browser needs one address, and the API needs no CORS.
- `ssr: false`: only I use this app, on my own PC. Nothing has to be rendered on a server for search engines, and there is no second place where a page can fail. The Nuxt server still runs, for the requests to the API.
- The default address of the API is the demo (8001). Only `scripts/serve.mjs` sets my own API (8000), and only if `.env.demo` hasn't set an address. So a missing setting never shows my real letters.
- Without an address, the finished build and `nuxt dev` listen in the whole network, and the build takes every host name. `pnpm dev` has `--host 127.0.0.1`. For the build, `scripts/serve.mjs` sets it, and `server/middleware/host.ts` refuses other host names (DNS rebinding). The API can't check that, because all its requests come from this server.
- To open my app on my iPad through a private network (Tailscale Serve), I start it with `NUXT_EXTRA_HOST=my-pc.example.ts.net pnpm start`. Then `server/middleware/host.ts` lets exactly this name through too, and by default none. The app still listens only on 127.0.0.1. The name does nothing in `.env`, because only the API reads that file, and the server of the page must not know my key.
- The page is ready before the API. `useSetup()` asks `GET /api/setup` every second until it answers, once for the whole app.
- `.env` holds the settings for the model. The API reads it from the folder where it starts, and that is this repo.

## Home and its data

- The data is there once for the whole app, in composables with `useState`. Only composables ask the API: `useSetup()`, `useFoundJobs()`, `useLetters()`, `useMyData()`, `useCv()`, `useFacts()` and `useInterview()`. A component never does, or the same question goes out several times and the answers can be different. The one exception is the form in `data/contact.vue`, because nobody else needs what is typed there.
- `useWatchedLetters()` keeps the letters up to date, and only the layout calls it. It asks every 2 seconds, but only while a letter is written, and only for that one. The list loads again when the tab gets visible, because another tab or the terminal can change a letter.
- The API draws a page of a PDF and asks the job board for an ad only when it is asked. So load both only for what is on the screen.
- `utils/columns.ts` has the rules of the board: what lies in which column, in which order, and where the green circle is. `useBoard()` gives them the data.

| Column | What lies in it |
|---|---|
| Found | jobs without a letter that I haven't hidden. Those that ask for a language I don't speak well enough come last, or the switch on Jobs hides them |
| Being written | first the one that is written now, then the queue in its order |
| Needs you | first the letters to review, then failed and stopped ones. If something lies here, it has the green circle, otherwise "Found" |
| Approved | exported letters |

- When Home opens, the first of these that isn't empty is wide: Needs you, Found, Being written, Approved. After that, only my click changes it, so nothing takes away what I am reading. The one exception: if I come back from a letter that I have opened here, the column from before is open again (`isBackFromLetter()`), unless it is empty now.
- The cards are a ring (`utils/ring.ts`): their order never changes, only the one in front. The top strip is the card before it. `useFrontCard()` remembers the front card, so the narrow column and the wide one always show the same.
- If a button doesn't work, a message at the top right gives the reason from the API (`problemOf()`), and the card stays where it was.

## The page Jobs

- `utils/job.ts` decides which jobs I see and in which order (`wantedJobs()`). `useJobList()` gives this list to Home and to Jobs, or their numbers wouldn't fit together. Jobs shows more than "Found", because it also has the jobs with a letter.
- `jobs/Card.vue` is the card of a job on both pages, with the right button for each state of its letter.
- **My own search changes Home too.** The API remembers only one search, the last one. "Search again", and the search that runs by itself after 12 hours, repeat it with my words. If the last search came from my profile, the app sends no words, so the API takes what my profile says today. "Search with my profile" goes back to that.
- Nothing is searched before I click "Search", because each search sends many requests to the job board. If it fails, my words stay in the fields and the old jobs in the list.
- **The switch** for jobs that ask for a better language counts for both pages, and a cookie remembers it for a year. If it hides the last jobs, both pages say so. Otherwise an empty Home would have no reason.
- The app can be wrong about a language, so a wave marks the sentence in the ad. The API joins lines and cuts long sentences, so `markSentences()` searches in the whole text and not line by line.
- **Which ad is open** stands in the URL (`?job=`). Without it, a desktop opens the best job without a letter. This one has to stay when I start its letter. Otherwise the next job takes its place just when I want to see the clock. It is also there again when I come back from its letter.
- After "Not for me", a desktop opens the next job. A phone goes back to the list, or an ad that I haven't chosen would cover it.

## My data, my address and my CV

- `/data` has the skills, the search and the languages, `/data/contact` the address, and `/data/cv` reads a CV in three steps: choose the file, check what the AI may see, choose what to take. `/data/interview` and `/data/facts` have their own part below.
- **"Save" and no saving by itself** on My data, because a half typed city would change the search. My changes stay while I look at another page. A reload of the tab drops them.
- `useMyData()` has the saved profile and my changes on top of it. `save()` loads the profile first and sends only my changed fields with it, so what another window has saved stays. If both have changed the same field, mine wins.
- **The order of the skills** is the order of the badges on Home and Jobs. The API sorts `skill_hits` only during a search, so `sortSkills()` does it again here, and a removed skill is gone at once. Without a profile, the order of the API stays.
- **"Search again"** comes after a save if the found jobs don't fit any more (`whySearchAgain()`): the last search came from my profile and would be another one now, or there is a new skill or another language level. The API compares those two only during a search.
- The API searches only for the first four job titles. So they can be sorted too, with the same `data/Sortable.vue`.

### The CV

- **The CV is never stored.** Its text is only in the memory of the tab (`useCv()`): never in a cookie, in `localStorage`, in the URL or in a log. A reload drops it, and that is on purpose. Another page doesn't, because the AI has only some requests a day.
- The API reads the file on this PC and marks what is private. Only `visibleText()` goes to the AI, with one space for each hidden part. What I overlook goes to the AI: there is no second check, and the page has to make that clear.
- Without my address, the API can't hide it in the CV. So the page asks for that first.
- The choices go into the files as they are at "Save", and not as they were when the AI answered. So an entry that I have added meanwhile stays and doesn't come in twice, and the limits count for all of it (`chosen()`).
- New entries have a tick, and those that only my old data has too. So "Save" without a look loses no entry. The exception is a new entry that takes the place of an old one: the page shows which lines are lost.
- Under "For the interview", one line names the saved jobs and projects that haven't changed (`unchangedStations()`). Otherwise it looks as if the interview asks only about the new ones.
- A save here drops my unsaved changes on My data, or they would overwrite the new CV. The page says so above "Save".
- The profile and the career are two files and two requests. If the second one fails, "Save" again is safe, because the same choices twice change nothing.

## The interview and my facts

- A letter says only what is a fact. The interview makes facts of my answers, and on My facts I correct, delete or add one by hand. Both write into `me.toml`, where my address is too.
- **The way of a topic:** I answer the questions, the AI makes sentences of the answers, I check them, and those with a tick become facts. The topic after it opens by itself, but only if I am still there (`goOn()`).
- **The AI is asked only when I click**, because a free key allows only about 20 requests a day. "Prepare my questions", "Make sentences" and "Write them again" are at most one request each. I can go on with another topic meanwhile.

| What | Where it is saved |
|---|---|
| My answers | in the API, 1.5 seconds after the last key, when the cursor leaves the field, and when I leave the topic, the page or the tab. They are deleted when the topic is done |
| The sentences of the AI | in the API, until I change an answer that they come from |
| My ticks and my changes in the sentences | only in the memory of the tab. Another page keeps them, a reload drops them |
| My facts | in `me.toml`, after "Save" |

- **A sentence with a mark has no tick.** Something that I have never said must not become a fact by a quick click. If I change the marked words, the mark goes, but I set the tick myself.
- **"Finish without a fact" is never green**, because my answers are deleted after it.
- Everything can be skipped without a reason, also a gap in my CV. A topic that is skipped or done can come back.
- The AI can ask back once for each topic. I can ignore that question.
- **Two windows:** the API compares only how many answers come, and not to which questions. So `save()` loads first, and `mergeAnswers()` puts each answer to its question by the text of the question. If both windows have changed the same answer, the saved one stays, and mine goes into a message that I can copy (`useLostText()`). That message is the only one that holds an answer or a fact.
- `inTurn()` in `useInterview()` lets only one request that changes the interview run at a time. The two that wait for the AI run outside of it, or nothing would be saved for so long.
- If an approval gets an error, the topic can be done all the same: the first of two clicks has worked, or its answer got lost. So `approve()` looks for my sentences in my facts before it shows a problem.
- `useFacts()` puts the answer of a change into the list and doesn't load it again. If another window has deleted a fact, a new list would take away the field that I am typing in.
- Without a fact, "That's all" has no way to Home. Home would show the first start, and that leads back to the interview.

## The review of a letter

- `useReview(runId)` has all rules of the page: the fields, the check, "Undo" and my decision. `utils/review.ts` has the parts of it that need no page, with unit tests.
- **A text field with marks:** a `<textarea>` can't mark single words. So `review/TextField.vue` has the same text behind it, invisible, in the same font and width. This copy carries the wave and gives the field its height. If you change the font or the space of one, change both.
- **What stands behind a paragraph:** the reason of a problem is always there, but the facts only while I look at the paragraph. On a desktop they lie over the notes below, so the letter doesn't move. On a phone, a tap opens them.
- **When a change is saved:** 1.5 seconds after the last key, when the cursor leaves the field, before each decision, and when I leave the page. The API checks it and answers with the marks. An empty line makes two paragraphs, and an empty field deletes its paragraph.
- Only what is different is sent, one change after the other (`inTurn()`). An answer changes the marks and the facts, but never a text that I have changed meanwhile.
- **Two windows:** each change names the letter that I have seen (`etag`). `letter` in `useReview()` is that one, and not simply the newest from `useLetters()`. If another window was faster, the API answers 409: the page shows the other text, and mine goes into a message that stays.
- If a save fails, my text stays in its field, and no decision goes out. If I have left the page already, my text is in a message too.
- **"Undo"** goes back one step at a time. A send back is a step too, because the new letter can be worse. The steps count only for the letter after my last change. Otherwise "Undo" would delete what another window has done.
- **An approval stops once** if its own save finds a problem that the page hasn't shown me for at least half a second. It compares the problems and not how many there are. The check never blocks an approval for good.
- The API doesn't say which paragraphs are the invitation and the greeting. They are the last two, so "Put it back" adds a sentence above them.
- On a desktop, "Approve" has a row with a fixed height. So a long comment takes its room only from the letter, and the finished page stays as big as it is.
- **The way back** (`useWayBack()`) leads to the page that I have opened the letter from, and shows its name. The next letter from here doesn't change it. If the page isn't known, for example after a reload in the second letter, it is Home. The browser history alone isn't enough: after "Next letter", the page before is a letter too.
- Below `desk` there are three tabs, and "Approve" stands where the menu is on other pages. A page without the menu sets `hasNoBar` in `definePageMeta()`.

## Browser tests

- `tests/demo.spec.ts` is the only file that changes the demo. It runs once and not for each project. Before each test, it deletes all letters of the demo, puts the contact, the profile and the career back, searches with the profile and shows all hidden jobs again. It doesn't reset the facts and the interview, so a test sets what it needs there itself, and deletes its new facts at the end.
- All other tests of the board, the jobs, the review and the list give their own answers with `page.route()`, from `tests/answers.ts`. So they don't depend on what lies in the demo. The object that `answerLetters()` or `answerJobs()` returns can be changed during a test, as the API would do it.
- `tests/data.ts` has the fictional person, and `answerData()` answers for the profile and the career, `answerFacts()` for the facts and the career, and `answerInterview()` for the interview, with the same rules as the API. `answerJobs()` answers that there is no profile, so a test that needs one calls `answerData()` after it: the last route wins.
- `dragTo()` lets go at once, and then SortableJS puts the word in the wrong place. So the tests use `drag()`. For a finger, `mydata.spec.ts` sends touch events, and that works only in Chromium.
- `tests/board.ts` finds the columns and cards, on the desktop and on a phone.
- If a test needs the time to pass, it moves the clock with `page.clock` and doesn't wait. After `clock.install()`, the clock still runs on. So a test that checks that something has not happened yet stops it first with `stopClock()`. Only the demo really needs its seconds for a letter.

## The look

- `app/assets/css/main.css` holds all colours and fonts, `app/app.config.ts` the form of the buttons. A page uses only their names, never a colour code. The one exception is `app/spa-loading-template.html`, which shows before the CSS has loaded.
- `desk` in `main.css` is the only width where the app changes: from there on the menu stands on the left, below it the app looks as on a phone. `useIsDesk()` has the same number for what CSS can't decide, so change both together. The menu itself is small below 1280 px, until I choose something else.
- The green pencil (`components/pencil/`) marks what matters: the open page, and where it is my turn.
- Nothing bounces at the edges: `overscroll-behavior: none` in `main.css` counts for the page and for every area that scrolls. Later, a swipe to the side will change the column on Home, and without this line Chrome would go back a page instead. A `textarea` is the exception, or the mouse wheel would stop over it.
- `hover:` has its own variant in `main.css`, with `any-hover`. The one of Tailwind asks only for the main input, and an iPad says no there, also with a mouse. So never write `@media (hover: hover)`.
- Fonts and icons come from npm packages, so the page asks no other server. No dark mode, because the design has none.
- Before you say that a page matches the design, take a picture of it in the same size and compare the two.

## The README

`README.md` and `docs/` are what a recruiter sees first. The texts in the diagram, its `aria-label` and the descriptions of both pictures in the README belong to it. If one of these changes, check what stands next to it:

| Change | What it touches |
|---|---|
| a page, a column on Home or an entry in the menu | "The pages" |
| what the check of the API compares, or how the facts of a paragraph open | the first paragraph, "A letter" in "The pages" |
| `useWatchedLetters()`, `stepText()`, or how the API queues, checks and corrects a letter | `docs/click.svg`, and "Asking every two seconds" |
| the types, the `etag`, the server of the app, `ssr` | its paragraph in "Key decisions and trade-offs" |
| the look or the way of Jobs or of the review | `docs/demo.gif`. Only I record it |
| a new version of Nuxt | the versions of Node.js in "Try it" and in `engines`. They are those in `engines` of Nuxt |
| the browsers or sizes of the tests, a big library | "Tech stack" |

- Promise only what the code guarantees. Never write that the check finds every false sentence: it compares only numbers, times, technologies, employers and degrees. And only the changes to a letter are safe with two windows, not My data.
- "Try it" keeps its name, because the README of `cover-letter-agent` links to `#try-it`.
- With a wrong version of Node.js, `pnpm install` only warns because of `engines`. It doesn't stop.
- The film and the diagram must be readable at 850 px, in the light and in the dark mode of GitHub. No line of the diagram goes through a text.
- The film shows only the fictional person.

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
- `UInputTags` inside a plain `<label>`: a click on the label deletes the first word, because a label belongs to the first button in it. With `UFormField` it belongs to the input.
- The last word in `UInputTags` isn't in the list before I press Enter. So the field has `add-on-blur`. "Search" is never disabled because something is missing: a disabled button swallows the click that adds the word. It says what is missing instead.
- That last word can need another line, and then "Search" moves away before the release of the mouse. So its row has `@mousedown.prevent`, and `submit()` leaves the field itself.
- The job board corrects a typing mistake in a place. For a place that it doesn't know, it finds nothing and gives no error. So the page says "Check the place" when there are no jobs.
- A text for screen readers (`sr-only`) in a column that scrolls: without `position: relative` on the column, the whole window gets longer and scrolls into empty space. So a column has `scroll-column` from `main.css` and never only `overflow-y-auto`. `tests/layout.spec.ts` checks it on every page.
- A hidden list loses its scroll position, and on a phone the ad takes the place of the list. So `pages/jobs.vue` remembers it.
- "All jobs" on a phone goes back in the history if I have come from the list. A normal link would add a step, and the Back button would open the ad again.
- SortableJS misses `pointercancel` after a swipe over a word, and then the next hold does nothing. So `data/Sortable.vue` has `supportPointer: false`.
- Safari on an iPad says that it is a Mac. Then SortableJS leaves the dragging to the browser, and a finger can't sort. So `data/Sortable.vue` has `forceFallback: true`. The tests run only in Chromium, so they check only that no word gets `draggable`.
- The bar with "Save" on My data comes with the first letter and would cover the field on a phone. So the page scrolls the field up, and `scroll-mb-32` is the space for the bar.
- A word that I have typed but not added is missing after "Save". So `data/Sortable.vue` adds it when the cursor leaves the field.
- In the text of the CV, a line break between two tags would be one in the text, and all places after it would be wrong. So the template in `data/CvText.vue` has none.
- "Hide it from the AI" needs `@mousedown.prevent`, or the press takes the mark away before the click. On a phone the button stands above the lower bar, because the phone puts its own menu next to the mark.
- A file that is dropped beside the field: the browser opens it and leaves the page, and the text is lost. So `data/cv.vue` stops that for the whole page.
- 409 from `/api/profile` or `/api/career` means that there is no good file. Any other error must not look like that, or a save would replace my data with only the new entries.
- Vue drops an event of a component that isn't on the page any more. A fact that is deleted or gets another place is gone before its answer comes. So `done` in `data/Fact.vue` is a function and no event.
- The open topic is always in the URL (`?topic=`). Without it, the page would jump to the next topic as soon as this one is done.
- The text of a message is on the page twice for a moment, once for screen readers. So the tests look for it in the region "Notifications".
- The tick of a sentence is a pencil in front of an invisible checkbox. So the tests click its label, and `check()` would wait forever.
