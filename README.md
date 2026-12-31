# job-application-assistant

[![CI](https://github.com/ShahwarZia/job-application-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/ShahwarZia/job-application-assistant/actions/workflows/ci.yml)

Looking for a job means the same evening again and again: open thirty ads, find the three that fit, and write a letter for each that isn't copied from the last one. This app finds the jobs, drafts the letters from facts that you have confirmed, and shows you which facts stand behind each paragraph. You decide what goes out.

![Erika, the fictional person, lets the app write a letter for a job. She types a sentence about Kubernetes, and the app marks it, because no fact shows it. She takes it back, asks for a shorter version and approves it](docs/demo.gif)

It is the web part. The agent, the checks and the API are in [cover-letter-agent](https://github.com/ShahwarZia/cover-letter-agent).

## Try it

You need Git, Node.js 26 (or 24 from 24.15 on, or 22 from 22.22.3 on), [pnpm](https://pnpm.io/installation) and [uv](https://docs.astral.sh/uv/). The demo shows a fictional person. It needs no key and touches none of your files.

```bash
git clone https://github.com/ShahwarZia/job-application-assistant.git
cd job-application-assistant
pnpm install
pnpm demo
```

Then open http://127.0.0.1:3001.

**With your own data:** copy `.env.example` to `.env` in this folder, put in your key, run `pnpm start` and open http://127.0.0.1:3000. The app leads you through your address, your CV and the interview.

## The pages

| Page | What it is for |
|---|---|
| **Home** | four columns: found, being written, needs you, approved |
| **Jobs** | all found jobs with your skills in them, one ad next to the list, and your own search |
| **A letter** | change the text right on the page. Next to each paragraph stands where its facts come from, and they open when you look at it. A wave marks numbers, times, technologies, employers and degrees that your facts don't show. The check misses other false sentences, so you still read each letter |
| **Letters** | all your letters, by step |
| **My data** | your address, CV, skills, facts, and the interview |

## What happens after a click on "Write letter"

![After the click the API answers before the letter is written. A queue writes one letter after the other, and the page asks every two seconds until the letter needs you](docs/click.svg)

## Key decisions and trade-offs

**The API describes itself, and TypeScript checks it.** The types come from the OpenAPI description of the Python API. CI makes them again and fails if they are different. When I take a new version of the API, the type check fails wherever the page uses a field that is gone.

**Asking every two seconds, no WebSocket.** Only one letter is written at a time and only one person looks. Asking is easier to test, and the page goes on with it by itself after a restart of the API. The letter doesn't: it waits for a click on "Try again". For many users at the same time I would take server-sent events.

**Two open windows can't overwrite each other's changes to a letter.** Each change names the version of the letter that you have seen (`etag`). If another window was faster, your text is kept and shown to you.

**The page passes all requests on through its own server.** The API needs no CORS, so no other website can read your letters. Both parts listen only on your PC and refuse other host names.

**No server-side rendering.** One person uses the app on one PC. There is nothing for a search engine, and one place less where a page can fail.

## Tech stack

Nuxt 4, Vue 3, TypeScript, Nuxt UI and Tailwind CSS 4. Vitest for the rules, Playwright for the pages, in Chromium in the size of a desktop and a phone. GitHub Actions.

## License

All rights reserved. You may read the code and run it to evaluate my work, see [LICENSE](LICENSE).
