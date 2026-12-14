// Meldet Beschriftungen in Plänen, die sich nicht kollisionsfrei setzen lassen (beide Sprachen).
import { readdirSync, readFileSync } from 'node:fs';
import { planBeschriftung } from '../js/kern/plan.js';
let n = 0, plaene = 0;
for (const f of readdirSync(new URL('../daten/szenarien/', import.meta.url))) {
  const j = JSON.parse(readFileSync(new URL('../daten/szenarien/' + f, import.meta.url), 'utf8'));
  for (const st of j.stationen) {
    if (st.art !== 'plan' || st.plan?.vorlage) continue;
    plaene++;
    for (const sp of ['de', 'fr']) {
      const T = t => (typeof t === 'string' ? t : t[sp] ?? t.de);
      for (const b of planBeschriftung(st.plan, T)) if (b.konflikt) { n++; console.log(`${f} › ${st.id} (${sp}): „${b.text}“ kollidiert`); }
      // Plätze untereinander und mit dem Rand
      const P = st.plan.plaetze;
      if (sp === 'de') for (let i = 0; i < P.length; i++) {
        if (P[i].x < 82 || P[i].x > (st.plan.b || 1000) - 82 || P[i].y < 30 || P[i].y > (st.plan.h || 600) - 30) { n++; console.log(`${f} › ${st.id}: Platz ${P[i].id} ragt über den Rand`); }
        for (let k = i + 1; k < P.length; k++) if (Math.abs(P[i].x - P[k].x) < 164 && Math.abs(P[i].y - P[k].y) < 60) { n++; console.log(`${f} › ${st.id}: Plätze ${P[i].id} und ${P[k].id} überlappen`); }
      }
    }
  }
}
console.log(`${n} Befunde in ${plaene} Plänen`);
process.exit(n ? 1 : 0);
