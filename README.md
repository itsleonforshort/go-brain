# GO Brain

GO Brain is an internal knowledge assistant and operations hub that I built for GO Destination Services, a relocation and destination services company. It brings the company's data into one place, so staff can get answers without searching through spreadsheets, inboxes and internal systems.

At its core, GO Brain delivers analytics and reporting for the company from a single plain-language question. I connected it directly to the company's custom CRM through its website API and its database, so answers come from live company data. Staff type a question, and the **Ask GO** assistant answers from that data: lease reviews, Next Action Date reports, automation runs and team notes. A report that once meant pulling numbers together by hand from several sources now comes back in seconds, with tables, lists and the source of every answer. This is far faster than doing the work by hand and frees staff for higher-value work. Program managers, lease reviewers, client services and operations staff use it every day to check the status of moves, leases and reports. Admins can see what people asked and mark answers that were wrong, so the answers stay correct.

![GO Brain home page](docs/screenshots/hero.jpg)

## Features

| | |
|---|---|
| **Ask GO** | A chat that answers questions with tables, lists and sources, and suggests a next question. |
| **CRM integration** | Connects to the company's custom CRM through its website API and database, which supplies the data behind every answer and dashboard. |
| **Dashboards** | Tracks leases reviewed per month, average review time, missed Next Action Dates and hours saved by automation. |
| **Automations** | Shows every automation, whether it is on, and how its last 20 runs went. |
| **AI HQ** | Shows each colleague's Microsoft Teams status and gives each one an AI helper for their area of work. |
| **Requests** | A board that follows automation requests from idea to live. |
| **Guides** | A searchable library of SOPs and how-to guides. |
| **Question log** | What people asked, what was answered and what was marked wrong. |

![Ask GO](docs/screenshots/ask-go.jpg)

| Dashboards | AI HQ |
|---|---|
| ![Dashboards](docs/screenshots/dashboards.jpg) | ![AI HQ](docs/screenshots/ai-hq.jpg) |

## The particle brain

The home page shows a 3D brain made of more than 100,000 particles. It reacts to the mouse and shows "brain activity" while Ask GO works on an answer. The brain is generated in code, with no 3D model file. Each page builds into a single file that works offline and has light and dark modes.

![GO Brain home page in light mode](docs/screenshots/hero-light.jpg)

## Built with

- **JavaScript** (ES modules), **HTML** and **CSS**, with no framework
- **three.js** and custom **GLSL** shaders for the particle brain (WebGL)
- **esbuild**, which bundles each page into one self-contained HTML file
- **Open Sans** (GO's brand font) and **Chivo Mono**, served from the page itself
- **Phosphor** icons

The brain is generated in code. Each lobe is a tilted ellipsoid in a signed distance field, the lobes are melted together with a smooth union, and folds come from warped ridged noise. The side groove, cerebellum and brain stem are added the same way. No 3D model file is loaded.

## Project structure

```
src/
  index.html, main.js    home page: the brain and Ask GO
  preview.html/js/css    the full app: Ask GO, Dashboards, Automations, AI HQ, Requests, Guides, Question log
  brain.js               the particle brain and its activity (three.js and GLSL)
  chat.js                the Ask GO chat
  answers.js             the questions Ask GO understands and their answers
  styles.css             GO colours, type, layout and the light and dark themes
  theme.js               the light and dark mode button
assets/                  the GO logo
build.mjs                builds dist/index.html and dist/app.html
test-answers.mjs         checks that each question gets the right answer
```

## Run it

```bash
npm install
npm run build
```

Open `dist/index.html` (home and Ask GO) or `dist/app.html` (the full app) in any modern browser. Each page is a single file and works offline.

```bash
node test-answers.mjs
```

## Accessibility

- Every answer is read once, in full, by screen readers.
- With "reduce motion" switched on in the system, the brain stays still and nothing scrolls on its own.
- Buttons, question cards, the chat and the AI helper panel all work with the keyboard.

## Note

This project is confidential to the company, so I have deliberately removed the other files from this repository, including the CRM connection. What is shown here is a limited public version.

## Licence

All rights reserved. The code can be viewed here, but it may not be copied, changed or used without written permission. See `LICENSE`.

## Credits

three.js (MIT), Phosphor Icons (MIT), Open Sans and Chivo Mono (SIL Open Font License). The GO name and logo belong to GO Destination Services.
