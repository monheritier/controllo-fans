"""Verifica indipendente: NON usa regole.py. Classifica ogni confezione del CSV originale con radici generiche + ATC e confronta con dati.json."""
import csv,json,re,sys,collections as C
src,dbf=sys.argv[1:3]
d=json.load(open(dbf,encoding="utf-8"))
liv={}
for p in d["prodotti"]:
    for i in range(0,len(p[7]),3):
        a=p[1]+p[7][i:i+3]; assert a not in liv,"AIC doppio "+a; liv[a]=(p[6],p[0],p[8])
P=re.compile(r"PROFEN|NAPRO[XS]|OXAPROZ|TIAPROF|IBUPROX|FENBUF"); K=re.compile(r"COXIB")
A=re.compile(r"FENAC|INDOMET|[A-Z]METACIN|KETOROL|TOLMET|ETODOL|SULINDAC|NABUMET|BENDAZ|BUFEXAM|FELBIN|FENTIAZ|LONAZOL|ZOMEPIR|BUMADIZ")
Aatc=re.compile(r"M01AB|M01AX01|M02AA(08|09|14|15|21|23|25)|S01BC(01|03|05|07|10|11)|S01CC|R02AX04|C01EB03|D11AX18")
Patc=re.compile(r"M01AE|M02AA(1[0239]|27|28|29|31)|S01BC0[49]|G02CC0[124]|R02AX0[12]|N02AJ(08|14|19|23)|C01EB16"); Katc=re.compile(r"M01AH|N02AJ16")
NOFANS=re.compile(r"\b(MEBENDAZOLO|ALBENDAZOLO|FLUBENDAZOLO|TIABENDAZOLO|SOLIFENACINA)\b") # antiparassitari e antimuscarinico: solo somiglianza di nome
n=C.Counter();err=[];nome=re.compile(r"IBUPROFEN|DICLOFENAC|KETOPROFEN|NAPRO[XS]S?EN|COXIB|KETOROLAC|INDOMETAC|FLURBIPROFEN|ACECLOFENAC|BROMFENAC")
for r in csv.DictReader(open(src+"/confezioni_fornitura.csv",encoding="utf-8"),delimiter=";"):
    a,pa,t=r["CODICE_AIC"],NOFANS.sub("",r["PA_ASSOCIATI"].upper()),r["CODICE_ATC"]
    if a not in liv: err.append(("MANCA",a));continue
    L=liv[a][0]; att={x for x,rx,at in(("P",P,Patc),("A",A,Aatc),("C",K,Katc)) if rx.search(pa) or at.match(t)}
    n["rossi attesi"]+=bool(att); n["rossi app"]+=L in "APC"
    if bool(att)!=(L in "APC") or (att and L not in att): err.append((a,r["DENOMINAZIONE"],pa,t,L,att))
    # il nome commerciale cita un FANS ma l'app non e' rossa
    if nome.search(r["DENOMINAZIONE"].upper()) and L not in "APC": err.append(("NOME",a,r["DENOMINAZIONE"],pa,L))
print(dict(n),"confezioni",len(liv),"discordanze",len(err)); print(*err[:20],sep="\n"); sys.exit(bool(err))
