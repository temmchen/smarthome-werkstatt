// Ziehen und Ablegen mit Maus, Finger und Tastatur.
// Karten tragen data-karte="<id>", Ablagen data-ziel="<id>" (leere Zeichenkette = Vorrat).
// Drei Wege: ziehen · Karte antippen, dann Ablage antippen · mit Tab wählen, Eingabetaste.
export function ziehbar(wurzel, beiAblage) {
  let gewaehlt = null;
  let ebenGezogen = false;

  const zielUnter = (x, y) => {
    const e = document.elementFromPoint(x, y);
    return e && wurzel.contains(e) ? e.closest('[data-ziel]') : null;
  };
  const abwaehlen = () => {
    wurzel.querySelectorAll('.karte.gewaehlt').forEach(k => k.classList.remove('gewaehlt'));
    wurzel.classList.remove('waehlt');
    gewaehlt = null;
  };

  wurzel.addEventListener('pointerdown', e => {
    const k = e.target.closest('[data-karte]');
    if (!k || k.hasAttribute('data-fest') || e.button) return;
    const start = { x: e.clientX, y: e.clientY };
    let geist = null, versatz = null, ueber = null, rollen = 0;
    const bewegen = ev => {
      if (!geist) {
        if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
        const r = k.getBoundingClientRect();
        versatz = { x: start.x - r.left, y: start.y - r.top };
        geist = k.cloneNode(true);
        geist.classList.add('geist');
        geist.removeAttribute('data-karte');
        geist.style.width = r.width + 'px';
        geist.style.height = r.height + 'px';
        document.body.append(geist);
        k.classList.add('zieht');
        abwaehlen();
      }
      ev.preventDefault();
      geist.style.transform = `translate(${ev.clientX - versatz.x}px, ${ev.clientY - versatz.y}px)`;
      const z = zielUnter(ev.clientX, ev.clientY);
      if (z !== ueber) { ueber?.classList.remove('ueber'); z?.classList.add('ueber'); ueber = z; }
      rollen = ev.clientY < 70 ? -14 : ev.clientY > innerHeight - 70 ? 14 : 0;
    };
    const takt = setInterval(() => { if (geist && rollen) scrollBy(0, rollen); }, 16);
    const ende = ev => {
      clearInterval(takt);
      document.removeEventListener('pointermove', bewegen);
      document.removeEventListener('pointerup', ende);
      document.removeEventListener('pointercancel', ende);
      ueber?.classList.remove('ueber');
      k.classList.remove('zieht');
      if (!geist) return;
      geist.remove();
      ebenGezogen = true;
      setTimeout(() => { ebenGezogen = false; }, 0);
      const z = ev.type === 'pointerup' ? zielUnter(ev.clientX, ev.clientY) : null;
      if (z) beiAblage(k.dataset.karte, z.dataset.ziel);
    };
    document.addEventListener('pointermove', bewegen, { passive: false });
    document.addEventListener('pointerup', ende);
    document.addEventListener('pointercancel', ende);
  });

  const waehleOderLege = ziel => {
    const k = ziel.closest('[data-karte]');
    if (k && !k.hasAttribute('data-fest')) {
      // Eine zweite Karte antippen, während eine gewählt ist: Wahl wechselt (oder hebt sich auf).
      const id = k.dataset.karte;
      const war = gewaehlt;
      abwaehlen();
      if (war !== id) { gewaehlt = id; k.classList.add('gewaehlt'); wurzel.classList.add('waehlt'); }
      return true;
    }
    const z = ziel.closest('[data-ziel]');
    if (z && gewaehlt != null) { const id = gewaehlt; abwaehlen(); beiAblage(id, z.dataset.ziel); return true; }
    return false;
  };
  wurzel.addEventListener('click', e => { if (!ebenGezogen) waehleOderLege(e.target); });
  wurzel.addEventListener('keydown', e => {
    if (e.key === 'Escape') return abwaehlen();
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.matches('[data-ziel]') && waehleOderLege(e.target)) e.preventDefault();
  });
}
