# job-application-assistant

[![CI](https://github.com/ShahwarZia/job-application-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/ShahwarZia/job-application-assistant/actions/workflows/ci.yml)

The web app for [cover-letter-agent](https://github.com/ShahwarZia/cover-letter-agent): it finds jobs that fit your profile and drafts cover letters that you review before you send them.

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
