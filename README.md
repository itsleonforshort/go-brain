# GO Brain

GO Brain is the internal knowledge assistant and operations hub for GO Destination Services, a relocation and destination services company. It puts the company's data in one place, so staff get answers without digging through spreadsheets, inboxes and NorthStar screens.

**What it does**

- **Answers questions.** Staff type a question in plain words, and **Ask GO** answers from GO's own data: lease reviews, Next Action Date (NAD) reports, automation runs and the team's notes. Every answer shows where it came from.
- **Shows how the work is going.** Dashboards track leases reviewed, review times, missed Next Action Dates and hours saved by automation.
- **Keeps the automations visible.** Every automation, whether it is on, and how its recent runs went.
- **Connects people.** AI HQ shows each colleague's Teams status and an AI helper for their area of work.

**Who it is for:** GO's program managers, lease reviewers, client services and operations staff, who use it every day to check the status of moves, leases and reports. Admins also use it to see what people ask and to keep the answers correct.

The front page is a brain made of more than 100,000 particles. It turns slowly, moves away from your pointer, and shows brain activity while Ask GO works on an answer: waves of firing spread across the cortex and signals travel between areas.

![GO Brain home page](docs/screenshots/hero.jpg)

Every page has a light mode and a dark mode. The button at the top switches between them, and the choice is remembered.

![GO Brain home page in light mode](docs/screenshots/hero-light.jpg)

## Features

| | |
|---|---|
| **Ask GO** | Chat with GO's data. Answers come with tables, lists and their sources, and suggest a next question. |
| **Dashboards** | Leases reviewed per month, average review time, missed Next Action Dates and hours saved, with hover details. |
| **Automations** | Every automation, whether it is on, and how its last 20 runs went. |
| **AI HQ** | One character for each employee, showing their Microsoft Teams status. Click one to chat with that person's AI helper. |
| **Requests** | A board of automation requests, from idea to live. |
| **Guides** | Searchable SOPs and how-to guides. |
| **Question log** | What people asked, what was answered and what was marked wrong. |

![Ask GO](docs/screenshots/ask-go.jpg)

| Dashboards | AI HQ |
|---|---|
| ![Dashboards](docs/screenshots/dashboards.jpg) | ![AI HQ](docs/screenshots/ai-hq.jpg) |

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

## Credits

three.js (MIT), Phosphor Icons (MIT), Open Sans and Chivo Mono (SIL Open Font License). The GO name and logo belong to GO Destination Services.
