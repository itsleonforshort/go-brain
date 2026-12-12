// Sample replies for the Ask GO preview. All numbers and names below are made up.
// Real answers will come from GO's database later.

export const SUGGESTIONS = [
  'How many leases did we review in November?',
  "Did today's NAD report go out?",
  'Which program managers have the most missed NADs this week?',
  'Which automations are on right now?',
  'Who do I ask about NorthStar access?',
];

// The four starting questions shown as cards, with the GO data each one reads.
export const STARTERS = [
  { q: 'How many leases did we review in November?', src: 'Lease Reviews', icon: 'lease' },
  { q: "Did today's NAD report go out?", src: 'NAD Runs', icon: 'nad' },
  { q: 'Which automations are on right now?', src: 'n8n automations', icon: 'auto' },
  { q: 'Who do I ask about NorthStar access?', src: 'GO Brain people notes', icon: 'people' },
];

const ANSWERS = [
  {
    id: 'leases-november',
    keys: [['lease'], ['november', 'last month', 'nov']],
    blocks: [
      { type: 'p', text: 'In November we reviewed 41 leases. 36 were approved within 2 working days, 3 waited longer and got a reminder, and 2 were done manually.' },
      {
        type: 'table',
        head: ['Week of', 'Received', 'Approved', 'Waited longer'],
        rows: [
          ['2 Nov', '9', '8', '1'],
          ['9 Nov', '12', '11', '0'],
          ['16 Nov', '11', '10', '1'],
          ['23 Nov', '9', '7', '1'],
        ],
        num: [1, 2, 3],
      },
      { type: 'p', text: 'October had 33 leases, so November was 8 higher.' },
    ],
    sources: [{ label: 'Lease Reviews table', meta: 'updated today 9:00 AM ET' }],
    follow: ['Which leases are stuck right now?'],
  },
  {
    id: 'leases-stuck',
    keys: [['lease'], ['stuck', 'waiting', 'late', 'overdue', 'right now']],
    blocks: [
      { type: 'p', text: '2 leases are waiting for a reviewer right now. Both got a reminder this morning.' },
      {
        type: 'table',
        head: ['Lease', 'Reviewer', 'Waiting'],
        rows: [
          ['Hartwell Commons, unit 4B', 'Danielle Okafor', '3 working days'],
          ['Lakeside Terrace, unit 212', 'Marco Villanueva', '2 working days'],
        ],
        num: [],
      },
    ],
    sources: [{ label: 'Lease Reviews table', meta: 'updated today 9:00 AM ET' }],
    follow: ['How many leases did we review in November?'],
  },
  {
    id: 'nad-today',
    keys: [['nad', 'next action'], ['today', 'go out', 'sent', 'send', 'report']],
    blocks: [
      { type: 'p', text: "Yes. Today's NAD report went out at 8:14 AM ET from the GO notification mailbox." },
      {
        type: 'list',
        items: [
          '23 program managers got their own list of missed Next Action Dates.',
          '2 program managers had nothing missed and got a Good Job email.',
          'The management report went to the operations lead with 7 people in copy.',
        ],
      },
      { type: 'p', text: 'No errors in the run.' },
    ],
    sources: [{ label: 'NAD Runs table', meta: 'run of today' }, { label: 'n8n run history', meta: 'NAD Daily Report' }],
    follow: ['Which program managers have the most missed NADs this week?'],
  },
  {
    id: 'nad-top',
    keys: [['nad', 'next action', 'missed'], ['most', 'top', 'which', 'who', 'program manager', 'pm']],
    blocks: [
      { type: 'p', text: 'These 5 program managers have the most missed Next Action Dates this week:' },
      {
        type: 'table',
        head: ['Program manager', 'Missed', 'Last week'],
        rows: [
          ['Danielle Okafor', '14', '11'],
          ['Marco Villanueva', '11', '13'],
          ['Priya Raman', '9', '9'],
          ['Teresa Lindqvist', '7', '4'],
          ['Owen Castellano', '6', '8'],
        ],
        num: [1, 2],
      },
      { type: 'p', text: 'Each of them got their own list in this morning\'s report.' },
    ],
    sources: [{ label: 'NAD daily numbers', meta: 'Mon to today' }],
    follow: ["Did today's NAD report go out?"],
  },
  {
    id: 'automations',
    keys: [['automation', 'workflow', 'running', 'on right now', 'switched on', 'n8n']],
    blocks: [
      { type: 'p', text: 'Right now 2 automations are on and 1 is off.' },
      {
        type: 'status',
        items: [
          { name: 'NAD Daily Report', state: 'on', note: 'Runs each weekday after the NorthStar export is uploaded.' },
          { name: 'Error alerts', state: 'on', note: 'Emails Leon when any automation fails.' },
          { name: 'Lease Review', state: 'off', note: 'Off since 27 Nov. It comes back with the new email intake.' },
        ],
      },
    ],
    sources: [{ label: 'n8n automation list', meta: 'checked just now' }],
    follow: ["Did today's NAD report go out?"],
  },
  {
    id: 'northstar-access',
    keys: [['northstar', 'north star'], ['access', 'login', 'ask', 'who', 'account']],
    blocks: [
      { type: 'p', text: 'For NorthStar access, ask the NorthStar team.' },
      { type: 'p', text: 'For Microsoft, Outlook or Teams access, ask the IT team.' },
    ],
    sources: [{ label: 'GO Brain people notes', meta: 'NorthStar team, IT team' }],
    follow: ['Which automations are on right now?'],
  },
];

const FALLBACK = {
  id: 'fallback',
  blocks: [
    { type: 'p', text: "I can't answer that yet. In this preview I know about lease reviews, NAD reports, GO's automations and who to ask for access." },
    { type: 'p', text: 'Try one of these:' },
  ],
  sources: [],
  follow: SUGGESTIONS.slice(0, 3),
};

// whole words only (a plural s is allowed), so 'top' never matches 'stop'
const wordIn = (q, w) => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + 's?\\b').test(q);
const norm = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

// Pick the answer whose key groups all match. Each group needs one of its words.
export function findAnswer(question) {
  const q = norm(question);
  let best = null, bestScore = 0;
  for (const a of ANSWERS) {
    let ok = true, score = 0;
    for (const group of a.keys) {
      const hits = group.filter((w) => wordIn(q, w)).length;
      if (!hits) { ok = false; break; }
      score += hits;
    }
    if (ok && score > bestScore) { best = a; bestScore = score; }
  }
  return best || FALLBACK;
}
