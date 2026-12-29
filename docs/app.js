"use strict";
const $ = id => document.getElementById(id);
function el(tag, props, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) k === "on" ? e.addEventListener("click", v) : k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...figli.flat().filter(x => x != null && x !== "")); return e;
}
const ICONA = { // tratti su griglia 24x24
  rosso: "M8 2.8h8L21.2 8v8L16 21.2H8L2.8 16V8zM9 9l6 6M15 9l-6 6",
  arancio: "M12 3.5 22 20.5H2zM12 10v4.5M12 17.5v.01",
  ignoto: "M8.5 9a3.5 3.5 0 1 1 5.2 3.1c-1.1.6-1.7 1.3-1.7 2.6M12 18.5v.01",
  nota: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.5v.01",
  nessuna: "M6 12h12",
  cerca: "M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.6 15.6 21 21",
  sostanze: "M8.5 6H21M8.5 12H21M8.5 18H21M3.5 6v.01M3.5 12v.01M3.5 18v.01",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.5v.01",
  chiudi: "M6 6l12 12M18 6 6 18",
  indietro: "M19 12H5M11 6l-6 6 6 6",
  foto: "M4 7.5h3.5L9 5h6l1.5 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"
};
const svg = (tag, attr, ...figli) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v); e.append(...figli); return e; };
const ico = n => svg("svg", { class: "ico", viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d: ICONA[n] }));
const segno = n => el("span", { className: "segno " + n }, ico(n));
const BREVE = { arancio: "Altro FANS: chiedi al medico", ignoto: "Composizione non nota", nota: "Leggi la nota", nessuna: "Nessuna delle tre classi" };
const elencoClassi = cl => cl.map(c => Core.CLASSI[c]).join(" e ");
const dataIt = s => s.split("-").reverse().join("/");
const minuscolo = s => s.toLowerCase();
let db, mostrati = 40, installa = null, posizione = 0;

function giorni() { return Math.floor((Date.now() - Date.parse(db.data)) / 864e5); }
const esitoBreve = p => { const s = Core.semaforo(p.liv); return s === "rosso" ? "Contiene " + elencoClassi(Core.classiDi(db, p)) : BREVE[s]; };
function formeBrevi(p) {
  const f = p.forme.map(minuscolo), altre = f.length - 2;
  return f.slice(0, 2).join(", ") + (altre === 1 ? " e un'altra forma" : altre > 1 ? " e altre " + altre + " forme" : "");
}
// daScritte: nome letto dalla foto, non certo. Mostra solo gli avvisi, mai un esito rassicurante
function voceProdotto(p, daScritte) {
  const incerto = daScritte === true && !["rosso", "arancio"].includes(Core.semaforo(p.liv)), s = incerto ? "ignoto" : Core.semaforo(p.liv);
  const avviso = daScritte === true ? "Nome riconosciuto solo dalle scritte. Vale solo se nome e codice AIC sono identici a quelli sulla scatola." : null;
  return el("li", {}, el("button", { className: "riga voce", type: "button", on: () => scheda(p, avviso) }, segno(s), el("b", {}, p.nome),
    el("span", { className: "breve " + s }, incerto ? "Confronta nome e codice AIC" : esitoBreve(p)),
    el("span", {}, p.comp.map(c => c.nome === "N.D." ? "principio attivo non indicato" : minuscolo(c.nome)).join(" + ")),
    el("span", { className: "piccolo" }, formeBrevi(p) + " · " + p.ditta[1])));
}
const semSost = s => Core.semaforo(s.classe);
const classeSost = s => s.classe === "C" ? "Coxib" : Core.CLASSI[s.classe] ? Core.CLASSI[s.classe].replace("derivati", "Derivato") : semSost(s) === "arancio" ? "Altro FANS: possibile reazione crociata" : "Leggi la nota";
const voceSostanza = s => el("li", { className: "riga" }, segno(semSost(s)), el("b", {}, s.nome), el("span", { className: "breve " + semSost(s) }, classeSost(s)), el("span", { className: "piccolo" }, "Principio attivo. " + s.nota));
/* Schermata di avvio: dove si trova il codice e che cosa vogliono dire i risultati */
function inizio() {
  const barre = []; let x = 14;
  [3, 1, 1, 3, 1, 1, 3, 1, 3, 1, 1, 1, 3, 3, 1, 1, 3, 1, 1, 3, 1, 3, 1, 1, 3, 1, 1, 1, 3, 1, 1].forEach((w, i) => { if (i % 2 === 0) barre.push(svg("rect", { x, y: 14, width: w * 2, height: 40 })); x += w * 2; });
  const testo = svg("text", { x: x / 2 + 7, y: 74, "text-anchor": "middle", "font-size": 15, "font-weight": 700 }, "A028945020");
  const largo = x + 14, disegno = svg("svg", { viewBox: "0 0 " + largo + " 88", "aria-hidden": "true" }, svg("rect", { x: 1, y: 1, width: largo - 2, height: 86, rx: 6, fill: "#fcfdfd", stroke: "#74837f", "stroke-width": 1.5 }), svg("g", { fill: "currentColor" }, ...barre, testo));
  const v = (s, t, d) => el("li", { className: "riga" }, segno(s), el("span", { className: "breve " + s }, t), el("span", {}, d));
  return [el("div", { className: "riq etichetta" }, disegno, el("p", {}, "Il modo più sicuro è il codice sulla scatola: una A e 9 cifre. Fotografa da vicino il codice a barre o quello quadrato, oppure scrivi le cifre.")),
    el("h3", {}, "Che cosa vogliono dire i risultati"),
    el("ul", { className: "pannello" }, v("rosso", "Contiene una delle tre classi", "Derivati dell'acido acetico, derivati dell'acido propionico o coxib."),
      v("arancio", "Altro FANS", "Possibile reazione crociata: chiedi al medico."), v("ignoto", "Non trovato o composizione non nota", "Non considerarlo sicuro: chiedi al farmacista."),
      v("nota", "Leggi la nota", "Non è nelle tre classi, ma c'è un'avvertenza."), v("nessuna", "Nessuna delle tre classi", "Non esclude altre allergie, né agli eccipienti."))];
}
function disegna() {
  const t = $("q").value; $("pulisci").hidden = !t;
  const r = Core.cerca(db, t), es = $("esito"), li = $("lista"); es.replaceChildren(); li.replaceChildren();
  if (r.tipo === "vuoto") { li.append(...inizio()); return; }
  if (r.tipo === "aic-incompleto") { es.append("Il codice AIC ha 9 cifre. Si trova sulla scatola, dopo la lettera A."); return; }
  if (r.tipo === "aic-assente" || r.tipo === "assente") {
    li.append(el("div", { className: "verdetto ignoto" }, el("strong", {}, ico("ignoto"), "Farmaco non trovato"),
      el("p", {}, "Non trovarlo non vuol dire che sia sicuro. Controlla il nome, oppure cerca il principio attivo scritto sulla scatola. Nel dubbio chiedi al farmacista."),
      el("p", {}, "L'elenco non comprende farmaci esteri, farmaci non più autorizzati, integratori e dispositivi medici.")));
    if (r.simili.length) li.append(el("h3", {}, "Forse cercavi"), el("div", {}, r.simili.map(s => el("button", { className: "az", type: "button", on: () => { $("q").value = minuscolo(s); mostrati = 40; disegna(); } }, minuscolo(s)))));
    return;
  }
  if (r.ignorate && r.ignorate.length) es.append(el("p", {}, "Ricerca fatta senza «" + minuscolo(r.ignorate.join(" ")) + "»."));
  const rossi = r.prodotti.filter(p => Core.semaforo(p.liv) === "rosso").length;
  es.append(r.prodotti.length ? (r.prodotti.length === 1 ? "1 prodotto" : r.prodotti.length + " prodotti") + (r.prodotti.length > 1 && rossi ? (rossi === r.prodotti.length ? ", tutti" : ", " + rossi) + " con una delle tre classi" : "") + ". Tocca per i dettagli." : "Nessun prodotto autorizzato in Italia con questo nome.");
  if (r.sostanze.length) li.append(el("ul", { className: "pannello" }, r.sostanze.slice(0, 8).map(voceSostanza)));
  if (r.prodotti.length) li.append(el("h3", {}, "Prodotti"), el("ul", { className: "pannello" }, r.prodotti.slice(0, mostrati).map(p => voceProdotto(p))));
  if (r.prodotti.length > mostrati) li.append(el("button", { className: "az", type: "button", on: () => { mostrati += 100; disegna(); } }, "Mostra altri (" + (r.prodotti.length - mostrati) + ")"));
}
function testoVerdetto(p) {
  const s = Core.semaforo(p.liv), cl = Core.classiDi(db, p), so = Core.sostanzeDi(db, p);
  const nomi = c => so.filter(x => c.includes(x.classe)).map(x => minuscolo(x.nome)).join(", ");
  if (s === "rosso") return ["Contiene " + nomi("APC"), ["Fa parte dei FANS " + elencoClassi(cl) + ". Se sei allergico a questa classe non prenderlo e non applicarlo: chiedi al medico un'alternativa."]];
  if (s === "arancio") return ["Altro FANS: " + nomi("O"), ["Non è nelle tre classi, ma chi è allergico a un FANS può reagire anche ad altri. Non prenderlo senza aver chiesto al medico."]];
  if (s === "ignoto") return ["Composizione non nota", ["I dati AIFA non indicano tutti i principi attivi di questo prodotto. Non considerarlo sicuro: leggi il foglietto e chiedi al farmacista."]];
  if (s === "nota") return ["Nessuna delle tre classi, ma leggi la nota", so.filter(x => x.classe === "N").map(x => x.nome + ": " + x.nota)];
  return ["Nessuna delle tre classi trovata", ["I principi attivi registrati non sono FANS delle tre classi. Questo non esclude altre allergie, né agli eccipienti."]];
}
function scheda(p, avviso) {
  posizione = scrollY; history.pushState({ v: "scheda" }, "");
  const s = Core.semaforo(p.liv), [tit, par] = testoVerdetto(p), v = $("v-scheda");
  const note = Core.sostanzeDi(db, p).filter(x => x.nota && !(s === "nota" && x.classe === "N"));
  const extra = s === "rosso" ? Core.sostanzeDi(db, p).filter(x => x.classe === "O") : [];
  const aic = []; for (let i = 0; i < p.suf.length; i += 3) aic.push(p.cod + p.suf.slice(i, i + 3));
  v.replaceChildren(...[
    el("button", { className: "az indietro", type: "button", on: () => history.back() }, ico("indietro"), "Torna ai risultati"),
    el("h2", { tabIndex: -1 }, p.nome), avviso ? el("p", {}, avviso) : null,
    el("div", { className: "verdetto " + s }, el("strong", {}, ico(s), tit), par.map(x => el("p", {}, x)),
      extra.length ? el("p", {}, "Contiene anche un altro FANS: " + extra.map(x => minuscolo(x.nome)).join(", ") + ".") : null,
      s === "rosso" || s === "arancio" ? el("p", {}, "Se l'hai già preso e hai gonfiore a viso o gola, respiro difficile o svenimento, chiama il 112.") : null),
    Core.marchioMisto(db, p) ? el("div", { className: "riq" }, el("b", {}, "Attenzione al nome"), el("p", {}, "Il marchio " + p.parole[0] + " comprende prodotti con principi attivi diversi. Confronta il nome completo e il codice AIC sulla scatola con quelli qui sotto.")) : null,
    el("h3", {}, "Principi attivi"),
    el("div", { className: "riq" }, el("ul", {}, p.comp.map(c => el("li", {}, c.nome === "N.D." ? "Non indicato nei dati AIFA" : minuscolo(c.nome)))), note.map(x => el("p", {}, x.nome + ": " + x.nota))),
    el("h3", {}, "Dettagli"),
    el("div", { className: "riq" }, el("dl", {}, el("dt", {}, "Forma"), el("dd", {}, p.forme.map(minuscolo).join(", ")), el("dt", {}, "Azienda"), el("dd", {}, p.ditta[1]),
      el("dt", {}, "ATC"), el("dd", {}, p.atc[0] + (p.atc[1] ? " – " + minuscolo(p.atc[1]) : "")), p.omeo ? [el("dt", {}, "Tipo"), el("dd", {}, "omeopatico")] : []),
      el("details", {}, el("summary", {}, "Codici AIC (" + aic.length + ")"), el("p", { className: "codici" }, aic.map(a => el("span", {}, "A" + a))))),
    p.omeo ? null : el("a", { className: "az", href: "https://api.aifa.gov.it/aifa-bdf-eif-be/1.0.0/organizzazione/" + p.ditta[0] + "/farmaci/" + Number(p.cod) + "/stampati?ts=FI", target: "_blank", rel: "noopener noreferrer" }, "Foglio illustrativo AIFA (PDF)")].filter(Boolean));
  mostra("scheda"); scrollTo(0, 0); v.querySelector("h2").focus({ preventScroll: true });
}
function mostra(v) {
  for (const x of ["cerca", "scheda", "sostanze", "info"]) $("v-" + x).hidden = x !== v;
  document.querySelectorAll("nav button").forEach(b => { if (b.dataset.v === (v === "scheda" ? "cerca" : v)) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
}
function sostanze() {
  const gruppi = [["Acido acetico", "Derivati dell'acido acetico", "", "A"], ["Acido propionico", "Derivati dell'acido propionico", "", "P"], ["Coxib", "Coxib", "", "C"],
    ["Altri FANS", "Altri FANS", "Fuori dalle tre classi, ma con possibile reazione crociata.", "O"], ["Da sapere", "Da sapere", "", "N"]];
  const riga = s => el("li", {}, el("div", {}, s.nome), s.nota ? el("div", { className: "piccolo" }, s.nota) : null);
  const vai = c => { const h = $("g-" + c); h.scrollIntoView(); h.focus({ preventScroll: true }); };
  $("v-sostanze").replaceChildren(el("h2", {}, "Sostanze controllate"), el("p", {}, "Cerca questi nomi sulla scatola o sul foglietto, anche per farmaci comprati all'estero. Valgono anche i sali, per esempio «diclofenac sodico»."),
    el("div", { className: "salti" }, gruppi.map(g => el("button", { className: "az", type: "button", on: () => vai(g[3]) }, g[0]))),
    ...gruppi.flatMap(([, t, d, c]) => [el("h3", { className: "titolo", id: "g-" + c, tabIndex: -1 }, segno(Core.semaforo(c)), t), d ? el("p", {}, d) : null,
      el("ul", { className: "pannello sost" }, db.sost.filter(s => s.classe === c).sort((a, b) => a.nome.localeCompare(b.nome, "it")).map(riga))]).filter(Boolean));
}
function info() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const gia = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const b = el("button", { className: "az", type: "button", hidden: !installa, on: async () => { if (installa) { installa.prompt(); await installa.userChoice; installa = null; info(); } } }, "Installa sul telefono");
  $("v-info").replaceChildren(el("h2", {}, "Informazioni"),
    gia ? "" : el("div", { className: "riq" }, el("b", {}, "Metti l'app sul telefono"), el("p", {}, ios ? "In Safari tocca Condividi, poi «Aggiungi alla schermata Home»." : "In Chrome apri il menu ⋮ e tocca «Installa app» o «Aggiungi a schermata Home»."), b),
    el("h3", {}, "Che cosa controlla"), el("p", {}, "I principi attivi di " + db.confezioni.toLocaleString("it") + " confezioni autorizzate in Italia. Cerca tre classi di FANS: derivati dell'acido acetico, derivati dell'acido propionico e coxib."),
    el("p", {}, "Non riguarda l'aceto, né sali come acetati e propionati (per esempio fluticasone propionato): hanno un nome simile, ma non sono FANS."),
    el("h3", {}, "Scansione"), el("p", {}, "Il codice sulla scatola identifica il farmaco con precisione. Se il codice non si vede, l'app legge le scritte e propone dei nomi da confermare: questa lettura può sbagliare."),
    el("h3", {}, "Limiti"), el("div", { className: "riq" }, el("ul", {}, ["Non controlla gli eccipienti.", "Non comprende farmaci esteri, farmaci non più autorizzati, preparazioni galeniche, integratori e dispositivi medici.", "AIFA indica i propri dati come provvisori e descrittivi: fa fede il foglietto nella scatola.", "Non sostituisce il medico, l'allergologo o il farmacista."].map(x => el("li", {}, x)))),
    el("h3", {}, "Dati"), el("p", {}, "Fonte: Agenzia Italiana del Farmaco, Open Data, licenza CC BY 4.0, dati del " + dataIt(db.data) + ", rielaborati. Classi secondo l'indice ATC dell'OMS."), el("p", {}, "Scansione: zxing-wasm e Tesseract. ", el("a", { href: "lib/v1/LICENZE.txt" }, "Licenze")),
    el("p", {}, "Ricerche e foto restano sul telefono: l'app non le invia a nessuno e non salva le foto."));
}
let turno = 0;
const etichettaFoto = attesa => $("foto-testo").replaceChildren(ico("foto"), attesa ? "Leggo la foto…" : "Scansiona con una foto");
async function scansiona(file) {
  const mio = ++turno, es = $("esito"), li = $("lista"), f = $("foto");
  const stato = t => { if (mio === turno) es.replaceChildren(el("p", {}, t)); };
  $("q").value = ""; $("pulisci").hidden = true; li.replaceChildren(); f.disabled = true; etichettaFoto(true);
  try {
    stato("Cerco il codice nella foto…");
    const r = await Scan.leggi(db, file, stato); if (mio !== turno) return;
    if (r.tipo === "codice") {
      if (r.aic.length === 1) {
        $("q").value = r.aic[0]; disegna(); const p = Core.cerca(db, r.aic[0]).prodotti;
        es.prepend(el("p", {}, "Codice letto dalla foto: A" + r.aic[0] + ".")); if (p.length === 1) scheda(p[0], "Codice letto: A" + r.aic[0] + ". Controlla che il nome sia quello scritto sulla scatola."); return;
      }
      es.replaceChildren(el("p", {}, "Nella foto ci sono " + r.aic.length + " codici diversi. Controlla ogni nome."));
      for (const a of r.aic) { const p = Core.cerca(db, a).prodotti; li.append(el("h3", {}, "A" + a), p.length ? el("ul", { className: "pannello" }, p.map(x => voceProdotto(x))) : el("p", {}, "Codice non presente nell'elenco: non considerarlo sicuro.")); }
      return;
    }
    es.replaceChildren("Lettura finita. Controlla qui sotto.");
    const rossi = r.sostanze.filter(s => semSost(s) === "rosso"), k = rossi.length ? "rosso" : "arancio";
    if (r.sostanze.length) li.append(el("div", { className: "verdetto " + k }, el("strong", {}, ico(k), "Nel testo compare: " + r.sostanze.map(s => minuscolo(s.nome)).join(", ")), el("p", {}, rossi.length ? "È una sostanza delle tre classi. Non prendere il farmaco senza aver chiesto al medico." : "È un altro FANS. Chiedi al medico prima di prenderlo.")));
    const lista = [...new Set([...r.aic.flatMap(a => Core.cerca(db, a).prodotti), ...r.prodotti])];
    if (lista.length) li.append(el("div", { className: "riq" }, el("b", {}, "Non ho trovato il codice: è uno di questi?"), el("p", {}, "Ho letto solo le scritte, e posso sbagliare. Tocca il farmaco solo se il nome è identico a quello sulla scatola. Per un risultato sicuro fotografa il codice o scrivi le 9 cifre.")), el("ul", { className: "pannello" }, lista.map(p => voceProdotto(p, true))));
    else li.append(el("div", { className: "verdetto ignoto" }, el("strong", {}, ico("ignoto"), "Farmaco non riconosciuto"), el("p", {}, "Non riconoscerlo non vuol dire che sia sicuro. Riprova da vicino, con buona luce, inquadrando il codice. Oppure scrivi il nome o le 9 cifre.")));
  } catch (e) {
    if (mio === turno) { es.replaceChildren(); li.replaceChildren(el("div", { className: "verdetto ignoto" }, el("strong", {}, "Scansione non riuscita"), el("p", {}, "Scrivi il nome o le 9 cifre del codice. La prima volta la lettura delle scritte richiede internet."))); }
  } finally { if (mio === turno) { f.disabled = false; etichettaFoto(false); } f.value = ""; }
}
$("foto").addEventListener("change", e => { if (e.target.files[0]) scansiona(e.target.files[0]); });
$("q").addEventListener("input", () => { turno++; $("foto").disabled = false; etichettaFoto(false); mostrati = 40; disegna(); });
$("pulisci").addEventListener("click", () => { $("q").value = ""; disegna(); $("q").focus(); });
document.querySelector("nav").addEventListener("click", e => { const v = e.target.closest("button")?.dataset.v; if (!v || !db) return; mostra(v); scrollTo(0, 0); });
addEventListener("popstate", () => { mostra("cerca"); scrollTo(0, posizione); });
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installa = e; if (db) info(); });

$("pulisci").append(ico("chiudi")); etichettaFoto(false);
document.querySelectorAll("nav button").forEach(b => b.prepend(ico(b.dataset.v)));

(async () => {
  try {
    const r = await fetch("dati.json"); if (!r.ok) throw new Error("dati non disponibili");
    const d = Core.apri(await r.json());
    // Farmaci sentinella: se uno non risulta come atteso, l'app non dà risposte
    for (const [n, l] of [["OKI", "P"], ["VOLTAREN", "A"], ["BRUFEN", "P"], ["ARCOXIA", "C"], ["CELEBREX", "C"], ["NEVANAC", "A"], ["ASPIRINA", "O"], ["AULIN", "O"], ["TACHIPIRINA", "N"]])
      if (!(d.nomi.get(n) || []).length || d.nomi.get(n).some(p => p.liv !== l)) throw new Error("controllo interno fallito su " + n);
    db = d; $("q").disabled = false; $("scansione").hidden = false; sostanze(); info(); disegna();
    const g = giorni(); $("stato").textContent = "Dati AIFA del " + dataIt(db.data) + (g > 60 ? ". Sono vecchi di " + g + " giorni: collegati a internet per aggiornarli." : "");
  } catch (e) {
    $("stato").textContent = "App non utilizzabile";
    $("esito").replaceChildren(el("div", { className: "verdetto rosso" }, el("strong", {}, "Dati non affidabili"), el("p", {}, "Il controllo dei dati non è riuscito (" + e.message + "). Chiudi e riapri l'app con internet attivo. Fino ad allora non usarla.")));
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
