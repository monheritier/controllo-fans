/* Lettura della foto, tutta sul telefono: prima i codici (Code 32, DataMatrix), poi le scritte. */
(function (g) {
  "use strict";
  const url = f => new URL("lib/v1/" + f, document.baseURI).href;
  const script = f => new Promise((ok, ko) => { const s = document.createElement("script"); s.src = url(f); s.onload = ok; s.onerror = () => { s.remove(); ko(new Error("libreria non disponibile")); }; document.head.append(s); });
  let zx = null, ocr = null;
  const lettore = () => zx ||= script("zxing_reader.js").then(() => g.ZXingWASM.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith(".wasm") ? url("zxing_reader.wasm") : pre + p }, fireImmediately: true })).catch(e => { zx = null; throw e; });
  const testo = () => ocr ||= (g.Tesseract ? Promise.resolve() : script("tesseract.min.js")).then(async () => {
    const w = await g.Tesseract.createWorker("ita", 1, { workerPath: url("worker.min.js"), corePath: url("tesseract-core-simd-lstm.wasm.js"), langPath: url("").replace(/\/$/, ""), workerBlobURL: false, cacheMethod: "none", gzip: true });
    await w.setParameters({ tessedit_pageseg_mode: "11" }); return w;
  }).catch(e => { ocr = null; throw e; });

  function tela(img, lato, gradi) {
    const k = Math.min(1, lato / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k), r = gradi * Math.PI / 180, cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r));
    const c = document.createElement("canvas"); c.width = Math.round(w * cs + h * sn); c.height = Math.round(w * sn + h * cs);
    const x = c.getContext("2d", { willReadFrequently: true }); x.translate(c.width / 2, c.height / 2); if (gradi % 90) { x.fillStyle = "#888"; x.fillRect(-c.width, -c.height, 2 * c.width, 2 * c.height); } x.rotate(r); x.drawImage(img, -w / 2, -h / 2, w, h); return c;
  }
  async function codici(img) {
    await lettore();
    const grande = Math.max(img.width, img.height), fatti = new Set();
    // [lato, gradi]: un codice a barre inclinato si legge solo raddrizzando la foto
    for (const [lato, gradi] of [[1600, 0], [3200, 0], [1600, 15], [1600, -15], [1600, 30], [1600, -30], [1600, 45], [3200, 15], [3200, -15], [900, 0]]) {
      const l = Math.min(lato, grande), k = l + "/" + gradi; if (fatti.has(k)) continue; fatti.add(k);
      const c = tela(img, l, gradi);
      const ris = await g.ZXingWASM.readBarcodes(c.getContext("2d").getImageData(0, 0, c.width, c.height), { formats: ["Code39", "Code32", "DataMatrix"], tryHarder: true, tryRotate: true, tryInvert: false, tryDownscale: true, textMode: "Plain", maxNumberOfSymbols: 20 });
      const a = new Set(); for (const r of ris) if (r.isValid) { const v = r.format === "DataMatrix" ? Core.daGS1(r.text) : Core.daCode32(r.text); if (v) a.add(v); }
      if (a.size) return [...a];
    }
    return [];
  }
  async function leggi(db, file, stato) {
    let img; try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { img = await createImageBitmap(file); }
    try {
      const a = await codici(img); if (a.length) return { tipo: "codice", aic: a };
      stato("Codice non trovato. Leggo le scritte: può volerci qualche secondo…");
      const w = await testo(); let migliore = null;
      for (const gradi of [0, 90, 270]) {
        const { data } = await w.recognize(tela(img, 1800, gradi), {}, { text: true, blocks: true }), parole = [];
        for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const x of l.words) parole.push({ t: x.text, h: x.bbox.y1 - x.bbox.y0, c: x.confidence });
        const r = Core.daTesto(db, data.text || "", parole), buone = parole.filter(p => p.c >= 70 && p.t.length >= 4).length;
        if (!migliore || buone > migliore.buone) migliore = { ...r, buone };
        if (buone >= 4 && (r.prodotti.length || r.aic.length)) break;
      }
      return { tipo: "testo", ...migliore };
    } finally { img.close(); }
  }
  g.Scan = { leggi, codici };
})(globalThis);
