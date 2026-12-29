import fs from "node:fs"; import assert from "node:assert"; import "../docs/core.js";
const db = Core.apri(JSON.parse(fs.readFileSync(new URL("../docs/dati.json", import.meta.url), "utf8")));
let ko = 0; const t = (n, f) => { try { f(); } catch (e) { ko++; console.log("KO", n, e.message.split("\n")[0]); } };
const primi = q => Core.cerca(db, q).prodotti;
// farmaci noti -> livello atteso per tutti i prodotti il cui nome inizia cosi'
const noti = { OKI: "P", OKITASK: "P", MOMENT: "P", BRUFEN: "P", NUROFEN: "P", BUSCOFEN: "P", ENANTYUM: "P", SERACTIL: "P", SYNFLEX: "P", MOMENDOL: "P", NAPROSYN: "P", VIMOVO: "P", BENACTIV: "P", FROBEN: "P", FASTUM: "P", ORUDIS: "P", TACHIFENE: "P",
  VOLTAREN: "A", VOLTADVANCE: "A", DICLOREUM: "A", ARTROTEC: "A", TORADOL: "A", FLECTOR: "A", NEVANAC: "A", YELLOX: "A", INDOXEN: "A", DIFMETRE: "A", SOLARAZE: "A", AIRTAL: "A", ARCOXIA: "C", CELEBREX: "C", DYNASTAT: "C", ALGIX: "C",
  ASPIRINA: "O", CARDIOASPIRIN: "O", AULIN: "O", MOBIC: "O", FELDENE: "O", NOVALGINA: "O", TANTUM: "O", IBUSTRIN: "O", TACHIPIRINA: "N", EFFERALGAN: "N", AUGMENTIN: "G", ZITROMAX: "G", FLIXOTIDE: "G", TRIMETON: "G" };
const assenti = [];
for (const [n, l] of Object.entries(noti)) { const r = primi(n).filter(p => p.parole[0] === n); if (!r.length) { assenti.push(n); continue; }
  const x = [...new Set(r.map(p => p.liv))]; if (x.join() !== l) console.log("  vedi", n, x.join(), r.filter(p => p.liv !== l).map(p => p.nome + ": " + p.comp.map(c => c.nome).join("+")).slice(0, 6)); }
console.log("marchi non presenti nell'elenco AIFA:", assenti.join(", "));
t("aic", () => { for (const q of ["028945020", "A028945020", "A 028945020", "028 945 020"]) { const r = Core.cerca(db, q); assert.equal(r.tipo, "aic", q); assert.equal(r.prodotti[0].nome, "VOLTFAST"); } });
t("aic assente", () => assert.equal(Core.cerca(db, "028945999").tipo, "aic-assente"));
t("aic incompleto", () => assert.equal(Core.cerca(db, "0289450").tipo, "aic-incompleto"));
t("ean", () => assert.equal(Core.cerca(db, "8001234567890").tipo, "aic-incompleto"));
t("inglese", () => { for (const q of ["naproxen", "naprossene", "ibuprofen", "indomethacin", "dexketoprofen"]) { const r = Core.cerca(db, q); assert(r.sostanze.length && r.prodotti.length && r.prodotti.every(p => "APC".includes(p.liv)), q); } });
t("naproxen trova entrambe le grafie", () => { const c = new Set(primi("naproxen").flatMap(p => p.comp.map(c => c.nome))); assert(c.has("NAPROSSENE") && c.has("NAPROXENE")); });
t("dose", () => assert(primi("oki 80 mg bustine").some(p => p.nome === "OKI")));
t("accenti e trattini", () => assert(primi("co-efferalgan").length && primi("coefferalgan").length));
t("refuso: solo suggerimento", () => { const r = Core.cerca(db, "voltarne"); assert.equal(r.tipo, "assente"); assert(r.simili.includes("VOLTAREN")); assert.equal(r.prodotti.length, 0); });
t("sconosciuto", () => assert.equal(Core.cerca(db, "xqzwkjh").tipo, "assente"));
t("sostanza non in Italia", () => { const r = Core.cerca(db, "loxoprofen"); assert.equal(r.sostanze[0].classe, "P"); });
t("code 32", () => { assert.equal(Core.daCode32("A028945020"), "028945020"); assert.equal(Core.daCode32("A028945021"), null); assert.equal(Core.daCode32("ABC"), null);
  const B = "0123456789BCDFGHJKLMNPQRSTUVWXYZ"; for (const a of ["028945020", "043617012", "000367045"]) { let n = +a, o = ""; for (let i = 0; i < 6; i++) { o = B[n % 32] + o; n = Math.floor(n / 32); } assert.equal(Core.daCode32(o), a); } });
t("datamatrix", () => { const G = "\x1d"; assert.equal(Core.daGS1("0108012345678901" + "17281231" + "10LOT716" + G + "21SN1" + G + "716043617012"), "043617012"); assert.equal(Core.daGS1("(01)08012345678901(716)A043617012(10)X"), "043617012");
  assert.equal(Core.daGS1("0108012345678901" + "10716043617012"), null, "716 dentro il lotto non e' un AIC"); assert.equal(Core.daGS1("0108012345678901" + "716043617013"), null); assert.equal(Core.daGS1("testo a caso"), null); });
const W = (...a) => a.map(([t, h = 100, c = 90]) => ({ t, h, c }));
t("scritte: candidati", () => { const f = (s, w) => Core.daTesto(db, s, w); assert.equal(f("OKI 80 mg", W(["OKI", 200], ["80", 60], ["mg", 60])).prodotti[0].nome, "OKI"); assert.equal(f("Tachipirlna", W(["Tachipirlna"])).prodotti[0].parole[0], "TACHIPIRINA");
  assert.equal(f("Dolofin ibuprofen", W(["Dolofin", 200], ["ibuprofen"])).sostanze[0].nome, "Ibuprofene"); assert.equal(f("Biscotti al cioccolato", W(["Biscotti"], ["al"], ["cioccolato"])).prodotti.length, 0); assert.deepEqual(f("A.I.C. n. 028945020 lotto 123456789", []).aic, ["028945020"]); });
t("vuoto", () => assert.equal(Core.cerca(db, " a ").tipo, "vuoto"));
t("ogni prodotto si trova per nome e AIC", () => { let i = 0; for (const p of db.prodotti) { if (i++ % 40) continue; if (p.n.length > 1 && !/^\d{4,}$/.test(p.unito)) assert(primi(p.nome).includes(p), p.nome); assert(primi(p.cod + p.suf.slice(0, 3)).includes(p), p.cod); } });
t("ogni rosso si trova per nome", () => { for (const p of db.prodotti) if ("APC".includes(p.liv)) assert(primi(p.nome).includes(p), p.nome); });
t("dati alterati bloccati", () => { const d = JSON.parse(fs.readFileSync(new URL("../docs/dati.json", import.meta.url), "utf8")); d.prodotti.find(p => p[6] === "P")[6] = "G"; assert.throws(() => Core.apri(d)); });
t("marchi misti", () => { for (const [q, m] of [["dicloreum unidie", true], ["fastum gel", true], ["froben tosse secca", true], ["arcoxia", false]]) assert.equal(Core.marchioMisto(db, primi(q)[0]), m, q); });
console.log("marchi misti:", [...new Set(db.prodotti.filter(p => Core.marchioMisto(db, p)).map(p => p.parole[0]))].join(", "));
console.log(ko ? ko + " test falliti" : "tutti i test superati"); process.exit(ko ? 1 : 0);
