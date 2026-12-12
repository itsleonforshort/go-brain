// Checks that each sample question gets the intended answer. Run: node test-answers.mjs
import { build } from 'esbuild';
const r = await build({ entryPoints: ['src/answers.js'], bundle: true, format: 'esm', write: false });
const { findAnswer } = await import('data:text/javascript,' + encodeURIComponent(r.outputFiles[0].text));
const cases = [
  ['How many leases did we review in November?', 'leases-november'],
  ['Which leases are stuck right now?', 'leases-stuck'],
  ["Did today's NAD report go out?", 'nad-today'],
  ['Which program managers have the most missed NADs this week?', 'nad-top'],
  ['Which automations are on right now?', 'automations'],
  ['Who do I ask about NorthStar access?', 'northstar-access'],
  ['Where is the lease template?', 'fallback'],
  ['Why did the NAD emails stop?', 'fallback'],
  ['Who handles Canada moves?', 'fallback'],
  ['How many leases did we review in December?', 'fallback'],
];
let bad = 0;
for (const [q, want] of cases) { const got = findAnswer(q).id; if (got !== want) bad++; console.log(got === want ? 'PASS' : 'FAIL', q, '->', got); }
process.exit(bad ? 1 : 0);
