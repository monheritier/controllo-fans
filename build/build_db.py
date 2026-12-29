"""Uso: python -I build/build_db.py <cartella CSV AIFA> <docs/dati.json> <data AAAA-MM-GG>"""
import csv,json,re,sys,os,collections as C,importlib.util
here=os.path.dirname(os.path.abspath(__file__))
sp=importlib.util.spec_from_file_location("regole",os.path.join(here,"regole.py"));R=importlib.util.module_from_spec(sp);sp.loader.exec_module(R)
src,out,data=sys.argv[1:4]
RX=[(i,re.compile(r"\b(?:%s)"%"|".join(s[2]))) for i,s in enumerate(R.S)]
RETE=re.compile(R.RETE)
RANK="GNUOCPA"   # G nessuna, N nota, U composizione incompleta, O altri FANS, poi le tre classi
def sostanze(pa):
    if pa in R.ESCLUSI: return []
    hit=[i for i,r in RX if r.search(pa)]
    spec=[i for i in hit if R.S[i][0]!="Altri salicilati"]   # voce generica solo se manca quella specifica
    return spec or hit
def livello(cl): return max(cl or "G",key=RANK.index)
errori=[];pas={};forme={};ditte={};atcs={};prod=C.OrderedDict();npack=0
def idx(d,k): return d.setdefault(k,len(d))
def righe(f):
    with open(os.path.join(src,f),encoding="utf-8",errors="strict") as h: yield from csv.DictReader(h,delimiter=";")
for r in righe("confezioni_fornitura.csv"):
    npack+=1
    aic,cod,suf=r["CODICE_AIC"],r["COD_FARMACO"],r["COD_CONFEZIONE"]
    if not re.fullmatch(r"\d{9}",aic) or aic!=cod+suf: errori.append("AIC anomalo "+aic)
    comp=list(dict.fromkeys(x.strip().upper() or "N.D." for x in r["PA_ASSOCIATI"].split("/")))
    omeo=r["TIPO_PROCEDURA"]=="Omeopatico"
    k=(cod,r["DENOMINAZIONE"].strip(),r["CODICE_ATC"],tuple(sorted(comp)))
    p=prod.setdefault(k,dict(omeo=omeo,forme=[],suf=[],ditta=(int(r["CODICE_DITTA"] or 0),r["RAGIONE_SOCIALE"].strip()),comp=comp))
    f=idx(forme,r["FORMA"].strip())
    if f not in p["forme"]: p["forme"].append(f)
    p["suf"].append(suf)
if npack<140000: errori.append("file AIFA troppo corto: %d confezioni"%npack)
righeP=[];conta=C.Counter()
for (cod,nome,atc,_),p in prod.items():
    ids=[];cl=[]
    for c in p["comp"]:
        s=sostanze(c)
        if not s and c not in R.ESCLUSI and not p["omeo"] and RETE.search(c): errori.append("NON CLASSIFICATO: %s (%s, %s)"%(c,nome,atc))
        ids.append(idx(pas,c)); cl+= [R.S[i][1] for i in s] or (["U"] if c=="N.D." else [])
    liv=livello(cl)
    for pre,att in R.ATC_ATTESI:
        if atc.startswith(pre) and att not in cl: errori.append("ATC %s atteso %s ma principi %s (%s)"%(atc,att,p["comp"],nome))
    conta[liv]+=1
    righeP.append([nome,cod,idx(atcs,atc),ids,p["forme"],idx(ditte,p["ditta"]),liv,"".join(sorted(p["suf"])),1 if p["omeo"] else 0])
if errori:
    print("\n".join(sorted(set(errori)))); sys.exit("BUILD FERMATO: %d problemi da verificare a mano"%len(set(errori)))
desc={r["CODICE_ATC"]:r["DESCRIZIONE"] for r in righe("atc.csv")}
db=dict(schema=1,data=data,confezioni=npack,conteggi=dict(conta),
 sostanze=[[n,c,nota,alt] for n,c,_,nota,alt in R.S],
 pa=[[p,sostanze(p)] for p in pas],forme=list(forme),ditte=[list(d) for d in ditte],atc=[[a,desc.get(a,"")] for a in atcs],prodotti=righeP)
with open(out,"w",encoding="utf-8",newline="\n") as h: json.dump(db,h,ensure_ascii=False,separators=(",",":"))
print("ok",npack,"confezioni",len(righeP),"prodotti",dict(conta),os.path.getsize(out),"byte")
