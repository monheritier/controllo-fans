# Controllo FANS

App web installabile che indica se un farmaco autorizzato in Italia contiene FANS derivati dell'acido acetico, derivati dell'acido propionico o coxib. Si cerca per nome, codice AIC o foto della scatola. Funziona anche offline.

**Non è un dispositivo medico e non sostituisce medico, allergologo o farmacista.** Non controlla gli eccipienti. Fa fede il foglio illustrativo.

App: https://monheritier.github.io/controllo-fans/

## Aggiornare i dati
1. Scaricare in una cartella `confezioni_fornitura.csv`, `PA_confezioni.csv` e `atc.csv` da https://www.aifa.gov.it/liste-dei-farmaci (sezione "Anagrafica dei farmaci").
2. `python -I build/build_db.py <cartella> docs/dati.json AAAA-MM-GG` (si ferma se trova un possibile FANS non classificato in `build/regole.py`).
3. `python -I test/verifica.py <cartella> docs/dati.json` e `node test/ricerca.mjs`: devono passare entrambi.

## Fonti e licenze
Dati: Agenzia Italiana del Farmaco (AIFA), Open Data, licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it), rielaborati. AIFA li indica come provvisori e descrittivi. Classi: indice ATC/DDD, WHO Collaborating Centre for Drug Statistics Methodology. Librerie di scansione: vedi `docs/lib/v1/LICENZE.txt`.
