import re
logo=re.sub(r'<svg ','<svg class="logo" ',open('/home/claude/laps/design/logo/anyrace-logo-einfarbig-dunkel.svg').read(),count=1)
B,PU,PR='#6EA8FE','#FF5A2C','#FF7EB6'
sek=lambda s: int(s.split(':')[0])*60+int(s.split(':')[1])
fmt=lambda x: f'{int(round(x))//60}:{int(round(x))%60:02d}'
def kopf(farbe): return f'<div class="band" style="background:{farbe}"><b>LAUFTREFF-ABEND</b>{logo}</div>'
def platzblock(pl,von,farbe,mitPlatz=True):
    if mitPlatz and pl<=3: return f'<div class="pz"><span class="zahl">{pl}.</span><span class="pt"><b>PLATZ</b><i>GESAMTWERTUNG</i></span></div><div class="strich" style="background:{farbe}"></div>'
    z=f'<i>Platz {pl} von {von}</i>' if mitPlatz else ''
    return f'<div class="fin"><b>FINISHER</b>{z}</div><div class="strich" style="background:{farbe}"></div>'
def links(name,unter,block): return f'<div class="li"><div class="eb">URKUNDE FÜR</div><div class="name">{name}</div><div class="unter">{unter}</div><div class="platz">{block}</div></div>'
def werte(ws): return '<div class="werte">'+''.join(f'<div><small>{a}</small><b>{b}</b><i>{c}</i></div>' for a,b,c in ws)+'</div>'
def seite(farbe,li,re_,fuss): return f'<section class="u">{kopf(farbe)}<div class="inhalt">{li}<div class="re">{re_}</div></div><div class="fuss">Bad Wörishofen · 4. Dezember 2026 · {fuss}</div></section>'
def eb(t,oben=0): return f'<div class="eb linie" style="margin-top:{oben}px"><span>{t}</span></div>'
def balken(zeiten,farbe,eng=False,extra=None):
    l=max(sek(z) for z in zeiten); s=min(zeiten,key=sek); out=''
    for i,z in enumerate(zeiten):
        x=extra[i] if extra else ''
        out+=f'<div class="rz {"eng" if eng else ""} {"mit" if extra else ""}"><b>R{i+1}</b><span class="bahn"><span style="width:{sek(z)/l*100:.0f}%;background:{farbe if z==s else "#141012"}"></span></span><em>{z}</em>'+(f'<u>{x}</u>' if extra else '')+'</div>'
    return out
def leiste(alle,eigen,farbe):
    zs=[sek(z) for z in alle]; a,b=min(zs),max(zs); e=sek(eigen); x=lambda s: 14+(s-a)/(b-a)*248
    t=''.join(f'<line x1="{x(s):.1f}" y1="{10 if s!=e else 4}" x2="{x(s):.1f}" y2="{26 if s!=e else 32}" stroke="{"#141012" if s!=e else farbe}" stroke-width="{2 if s!=e else 5}" stroke-linecap="round"/>' for s in zs)
    li='' if e==a else f'<text x="14" y="50" class="lt">{alle[0]}</text>'; re_='' if e==b else f'<text x="262" y="50" class="lt" text-anchor="end">{alle[-1]}</text>'
    du=f'<text x="11" y="50" class="ld">Du · {eigen}</text>' if e==a else f'<text x="265" y="50" class="ld" text-anchor="end">Du · {eigen}</text>' if e==b else f'<text x="{min(max(x(e),60),216):.1f}" y="50" class="ld" text-anchor="middle">Du · {eigen}</text>'
    return f'<svg viewBox="0 0 276 54" class="leiste"><line x1="14" y1="18" x2="262" y2="18" stroke="#D9D4C8" stroke-width="2"/>{t}{li}{re_}{du}</svg>'

alle=['24:31','25:10','26:02','27:48','29:15','31:40']
def strecke(name,nr,eigen,mitPlatz=True,mitLeiste=True):
    pl=alle.index(eigen)+1; w=[('STRECKE','5 km',''),('PACE',fmt(sek(eigen)/5),'min/km')]+([('PLATZ',str(pl),'von 6')] if mitPlatz else [])
    r=eb('DEINE ZEIT')+f'<div class="held">{eigen}</div>'+((eb('ZIELEINLAUF',20)+leiste(alle,eigen,B)) if mitLeiste else '')+werte(w)
    return seite(B,links(name,f'Startnummer {nr} · Classic Race',platzblock(pl,6,B,mitPlatz)),r,'5 km')
def runden():
    z=['4:58','4:55','4:52','4:49','4:41']; ges=sum(map(sek,z))
    r=eb('DEINE ZEIT')+f'<div class="held mittel">{fmt(ges)}</div>'+eb('DEINE 5 RUNDEN',16)+balken(z,B)+werte([('RUNDEN','5','5 km'),('PACE',fmt(ges/5),'min/km'),('SCHNELLSTE RUNDE','4:41','Runde 5'),('PLATZ','2','von 6')])
    return seite(B,links('MICHI','Startnummer 16 · Classic Race',platzblock(2,6,B)),r,'5 × 1 km')
def zeit():
    z=['4:12','4:15','4:18','4:20','4:22','4:19','4:10']; ges=sum(map(sek,z))
    r=eb('IN 30 MINUTEN')+'<div class="held zahlwort"><b>7</b><span>RUNDEN<i>7 km</i></span></div>'+eb('DEINE 7 RUNDEN',14)+balken(z,B,True)+werte([('STRECKE','7 km',''),('SCHNITT',fmt(ges/7),'pro Runde'),('SCHNELLSTE RUNDE','4:10','Runde 7'),('PLATZ','3','von 6')])
    return seite(B,links('STEFAN','Startnummer 08 · Classic Race',platzblock(3,6,B)),r,'30 Minuten · Runden à 1 km')
def paceup():
    z=['4:28','4:16','4:07']
    r=eb('DEINE 3 RUNDEN')+balken(z,PU,False,['Start',f'<span style="color:{PU};font-weight:700">−0:12</span>',f'<span style="color:{PU};font-weight:700">−0:09</span>'])+f'<div class="marke" style="border-color:{PU}"><b>JEDE RUNDE SCHNELLER</b><i>keine Strafzeit</i></div>'+werte([('WERTUNG','12:51','ohne Strafe'),('RUNDE 1 → 3','−0:21','Präzision: Platz 2'),('SCHNELLSTE RUNDE','4:07','Runde 3'),('PLATZ','1','von 6')])
    return seite(PU,links('ANDI','Startnummer 05 · Pace Up',platzblock(1,6,PU)),r,'3 × 1 km')
def pacerace():
    z=['5:12','5:05','4:58','4:51','4:36']; lim=['6:00','5:40','5:20','5:00','4:40']
    rows=''.join(f'<div class="rz eng mit breit"><b>R{i+1}</b><span class="bahn" style="width:{sek(l)/360*100:.0f}%"><span style="width:{sek(t)/sek(l)*100:.0f}%;background:{PR if i==4 else "#141012"}"></span></span><em>{t}</em><u>Limit {l}</u></div>' for i,(t,l) in enumerate(zip(z,lim)))
    r=eb('5 RUNDEN IM LIMIT')+rows+f'<div class="marke" style="border-color:{PR}"><b>BIS ZUM SCHLUSS IM RENNEN</b></div>'+werte([('RUNDEN','5','5 km'),('LETZTES LIMIT','4:40','Runde 5'),('SCHNELLSTE RUNDE','4:36','Runde 5'),('PLATZ','1','von 6')])
    return seite(PR,links('MICHI','Startnummer 16 · Pace Race',platzblock(1,6,PR)),r,'Runden à 1 km')
css=open('stil.css').read()
teile=[('Classic Race · feste Strecke · Platz 1',strecke('ANDI','05','24:31')),('Classic Race · feste Strecke · ohne Podest',strecke('LENA','06','27:48')),('Classic Race · feste Strecke · Platzierung und Zieleinlauf ausgeblendet',strecke('CLARA','14','31:40',False,False)),('Classic Race · feste Rundenzahl',runden()),('Classic Race · feste Zeit',zeit()),('Pace Up',paceup()),('Pace Race',pacerace())]
for datei,auswahl in [('entwurf.html',teile),('entwurf_classic.html',teile[:5]),('entwurf_pace.html',teile[5:])]:
    open(datei,'w').write('<html><head><meta charset="utf-8"><style>'+css+'</style></head><body>'+''.join(f'<h2>{t}</h2>{h}' for t,h in auswahl)+'</body></html>')
