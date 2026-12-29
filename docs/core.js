/* Logica di ricerca e verdetto, condivisa tra app e test. Nessun accesso alla rete. */
(function (g) {
  "use strict";
  const RANK = "GNUOCPA";
  const CLASSI = { A: "derivati dell'acido acetico", P: "derivati dell'acido propionico", C: "coxib" };
  const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const FORMA = new Set("MG ML G MCG UI COMPRESSE COMPRESSA CPR CP BUSTINE BUSTINA GEL CREMA GOCCE SCIROPPO SUPPOSTE CAPSULE CPS FIALE COLLIRIO SPRAY CEROTTO CEROTTI POMATA RIVESTITE ORALE".split(" "));

  function apri(d) {
    if (d.schema !== 1) throw new Error("versione dati non riconosciuta");
    const sost = d.sostanze.map((s, i) => ({ i, nome: s[0], classe: s[1], nota: s[2], alt: s[3], chiavi: [s[0], ...s[3]].map(norm) }));
    const pa = d.pa.map(p => ({ nome: p[0], sost: p[1], n: norm(p[0]) }));
    const prodotti = d.prodotti.map((p, i) => {
      const n = norm(p[0]), comp = p[3].map(x => pa[x]);
      const chiaviSost = comp.flatMap(c => c.sost.flatMap(s => sost[s].chiavi));
      return { i, nome: p[0], cod: p[1], atc: d.atc[p[2]], comp, forme: p[4].map(f => d.forme[f]), ditta: d.ditte[p[5]], liv: p[6], suf: p[7], omeo: !!p[8],
        n, unito: n.replace(/ /g, ""), parole: n.split(" "), paroleComp: [...new Set([...comp.map(c => c.n), ...chiaviSost].join(" ").split(" "))] };
    });
    const db = { data: d.data, confezioni: d.confezioni, sost, pa, prodotti };
    // Autocontrollo: ricalcola ogni livello dai principi attivi e lo confronta con quello salvato
    let conf = 0;
    for (const p of prodotti) {
      if (!p.comp.length || p.suf.length % 3) throw new Error("dati danneggiati: " + p.nome);
      conf += p.suf.length / 3;
      if (livello(db, p) !== p.liv) throw new Error("classificazione incoerente: " + p.nome);
    }
    if (conf !== d.confezioni) throw new Error("database incompleto");
    // Marchi "ombrello": stesso primo nome, composizioni di classe diversa (esclusi i nomi che sono principi attivi)
    const generici = new Set([...pa.map(x => x.n), ...sost.flatMap(s => s.chiavi)].join(" ").split(" ")); db.marchi = new Map();
    for (const p of prodotti) { const m = p.parole[0]; if (m.length < 3 || generici.has(m)) continue; if (!db.marchi.has(m)) db.marchi.set(m, new Set()); db.marchi.get(m).add(p.liv); }
    db.nomi = new Map();
    for (const p of prodotti) { if (!db.nomi.has(p.n)) db.nomi.set(p.n, []); db.nomi.get(p.n).push(p); }
    return db;
  }
  function livello(db, p) {
    let l = "G";
    for (const c of p.comp) {
      const cl = c.sost.map(s => db.sost[s].classe);
      if (c.nome === "N.D.") cl.push("U");
      for (const x of cl) if (RANK.indexOf(x) > RANK.indexOf(l)) l = x;
    }
    return l;
  }
  /* semaforo: rosso (tre classi), arancio (altri FANS), ignoto, nota, nessuna */
  const semaforo = l => "APC".includes(l) ? "rosso" : l === "O" ? "arancio" : l === "U" ? "ignoto" : l === "N" ? "nota" : "nessuna";
  const classiDi = (db, p) => [...new Set(p.comp.flatMap(c => c.sost.map(s => db.sost[s].classe)))].filter(c => CLASSI[c]);
  const sostanzeDi = (db, p) => [...new Set(p.comp.flatMap(c => c.sost))].map(s => db.sost[s]);

  function distanza(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur.push(v);
      }
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  function perParole(db, tok) {
    const u = tok.join("");
    const pref = (w, t) => w.startsWith(t);
    const prodotti = [];
    for (const p of db.prodotti) {
      let r = -1;
      if (p.unito === u) r = 0;
      else if (p.unito.startsWith(u)) r = 1;
      else if (tok.every(t => p.parole.some(w => pref(w, t)))) r = 2;
      else if (tok.every(t => p.parole.some(w => pref(w, t)) || p.paroleComp.some(w => pref(w, t)))) r = 3;
      if (r >= 0) prodotti.push([r, p]);
    }
    prodotti.sort((a, b) => a[0] - b[0] || RANK.indexOf(b[1].liv) - RANK.indexOf(a[1].liv) || (a[1].n < b[1].n ? -1 : a[1].n > b[1].n ? 1 : a[1].i - b[1].i));
    const sostanze = db.sost.filter(s => s.chiavi.some(k => k.replace(/ /g, "").startsWith(u) || tok.every(t => k.split(" ").some(w => pref(w, t)))));
    return { prodotti: prodotti.map(x => x[1]), sostanze };
  }
  function cerca(db, testo) {
    const vuoto = { tipo: "vuoto", prodotti: [], sostanze: [], simili: [] };
    const cod = testo.trim().replace(/^A(?=[\d\s.]+$)/i, "").replace(/[\s.\-]/g, "");
    if (/^\d{4,}$/.test(cod)) {
      if (cod.length === 9) {
        const c = cod.slice(0, 6), s = cod.slice(6);
        const tr = db.prodotti.filter(p => { if (p.cod !== c) return false; for (let i = 0; i < p.suf.length; i += 3) if (p.suf.slice(i, i + 3) === s) return true; return false; });
        return { ...vuoto, tipo: tr.length ? "aic" : "aic-assente", prodotti: tr };
      }
      return { ...vuoto, tipo: "aic-incompleto" };
    }
    const n = norm(testo);
    if (n.length < 2) return vuoto;
    const tok = n.split(" ");
    let r = perParole(db, tok), ignorate = [];
    if (!r.prodotti.length && !r.sostanze.length) {
      const utili = tok.filter(t => !/^\d+(MG|ML|G|MCG|UI)?$/.test(t) && !FORMA.has(t));
      if (utili.length && utili.length < tok.length && utili.join("").length >= 2) { r = perParole(db, utili); ignorate = tok.filter(t => !utili.includes(t)); }
    }
    if (r.prodotti.length || r.sostanze.length) return { ...vuoto, tipo: "ok", ...r, ignorate };
    // Nessun risultato: solo suggerimenti di scrittura, mai un verdetto
    const t = tok.find(x => x.length >= 4 && !FORMA.has(x)); const simili = new Map();
    if (t) {
      const max = t.length >= 7 ? 2 : 1;
      const prova = (w, et) => { if (w.length < 3) return; const x = distanza(t, w, max); if (x <= max && (!simili.has(et) || simili.get(et) > x)) simili.set(et, x); };
      for (const p of db.prodotti) prova(p.parole[0], p.parole[0]);
      for (const s of db.sost) for (const k of s.chiavi) for (const w of k.split(" ")) prova(w, w);
    }
    return { ...vuoto, tipo: "assente", simili: [...simili].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 6).map(x => x[0]) };
  }
  /* --- Scansione --- */
  // Cifra di controllo dell'AIC (la nona): scarta quasi tutte le letture errate
  function aicValido(a) {
    if (!/^\d{9}$/.test(a)) return false;
    let t = 0; for (let i = 0; i < 8; i++) { const x = +a[i] * (1 + i % 2); t += Math.floor(x / 10) + x % 10; }
    return t % 10 === +a[8];
  }
  // Code 32: 6 caratteri in base 32 (senza vocali) dentro un Code 39
  function daCode32(t) {
    t = t.trim().replace(/^\*|\*$/g, "").toUpperCase();
    const m = /^A?(\d{9})$/.exec(t); if (m) return aicValido(m[1]) ? m[1] : null;
    if (!/^[0-9BCDFGHJKLMNPQRSTUVWXYZ]{6}$/.test(t)) return null;
    let n = 0; for (const c of t) n = n * 32 + "0123456789BCDFGHJKLMNPQRSTUVWXYZ".indexOf(c);
    const a = String(n).padStart(9, "0"); return aicValido(a) ? a : null;
  }
  // GS1 DataMatrix: l'AIC italiano sta nell'identificativo 716. Accetta sia "(716)..." sia i dati grezzi con separatore GS
  function daGS1(t) {
    let v = null;
    if (/^\(\d{2,4}\)/.test(t)) { const m = /\(716\)([^(]+)/.exec(t); v = m && m[1]; }
    else {
      let s = t.replace(/^\](d2|Q3|C1)/, "").replace(/^\x1d/, "");
      const fissi = { "00": 18, "01": 14, "02": 14, "11": 6, "12": 6, "13": 6, "15": 6, "16": 6, "17": 6, "20": 2 };
      while (s) {
        const f = fissi[s.slice(0, 2)];
        if (f) { s = s.slice(2 + f).replace(/^\x1d/, ""); continue; }
        const l = /^71\d/.test(s) ? 3 : /^(10|21|22|30|37)/.test(s) ? 2 : 0; if (!l) return null;
        const g = s.indexOf("\x1d"), fine = g < 0 ? s.length : g;
        if (s.startsWith("716")) { v = s.slice(l, fine); break; }
        s = g < 0 ? "" : s.slice(g + 1);
      }
    }
    if (!v) return null; v = v.trim().replace(/^A/i, ""); return aicValido(v) ? v : null;
  }
  const VAGHE = new Set([...FORMA, ..."USO ACQUA SENZA CON PER DEL DELLA DALLA MEDICINALE BAMBINI ADULTI NEO NON UNA UNO SOLUZIONE SOSPENSIONE POLVERE GRANULATO FILM VIA ITALIA FARMA PHARMA GENERICI SPA SRL PRIMA DOPO TENERE FUORI PORTATA".split(" ")]);
  /* Testo letto dalla foto -> soli candidati da confermare. parole: [{t, h (altezza), c (confidenza 0-100)}] */
  function daTesto(db, testo, parole) {
    const T = testo.toUpperCase(), aic = new Set();
    for (const m of T.matchAll(/(?:^|[^0-9])(\d{9})(?![0-9])/g)) if (aicValido(m[1]) && cerca(db, m[1]).tipo === "aic") aic.add(m[1]);
    const hmax = Math.max(1, ...parole.filter(p => p.c >= 60).map(p => p.h)), tok = new Map();
    for (const p of parole) if (p.c >= 45) for (const t of norm(p.t).split(" ")) if (t.length >= 2) tok.set(t, Math.max(tok.get(t) || 0, Math.min(1, p.h / hmax)));
    const lista = [...tok.keys()], visti = new Map();
    const peso = w => { if (visti.has(w)) return visti.get(w); let r = tok.get(w) || 0; if (!r && w.length >= 6) for (const t of lista) if (t.length >= 5 && distanza(t, w, 1) <= 1) r = Math.max(r, tok.get(t) * .8); visti.set(w, r); return r; };
    const intere = norm(testo).split(" "), uniti = new Set(intere); for (let i = 1; i < intere.length; i++) uniti.add(intere[i - 1] + intere[i]);
    const cand = [];
    for (const p of db.prodotti) {
      const p0 = p.parole[0]; let s = 0;
      if (p0.length >= 3 && !VAGHE.has(p0) && peso(p0)) { for (const w of p.parole) { const x = peso(w); s += x ? x : w.length > 2 ? -.3 : 0; } s += peso(p0); if (p.comp.some(c => c.n.split(" ").some(w => w.length > 5 && peso(w)))) s += .3; }
      else if (p.parole.length > 1 && p.unito.length >= 6 && uniti.has(p.unito)) s = 1.5;
      if (s > .3) cand.push([s, p]);
    }
    cand.sort((a, b) => b[0] - a[0] || RANK.indexOf(b[1].liv) - RANK.indexOf(a[1].liv) || a[1].i - b[1].i);
    const soglia = cand.length ? cand[0][0] * .4 : 0;
    const sostanze = db.sost.filter(s => s.classe !== "N" && s.nome !== "Altri salicilati" && s.chiavi.some(k => { const w = k.split(" ").filter(x => x.length >= 7 && x !== "GUACILE" || k === x); return w.some(x => x.length >= 5 && peso(x) > 0); }));
    return { aic: [...aic], prodotti: cand.filter(x => x[0] >= soglia).slice(0, 12).map(x => x[1]), sostanze };
  }
  const marchioMisto = (db, p) => { const s = db.marchi.get(p.parole[0]); return !!s && s.size > 1 && [...s].some(l => "APCO".includes(l)); };
  g.Core = { apri, cerca, livello, semaforo, classiDi, sostanzeDi, marchioMisto, aicValido, daCode32, daGS1, daTesto, norm, CLASSI };
})(typeof globalThis !== "undefined" ? globalThis : this);
