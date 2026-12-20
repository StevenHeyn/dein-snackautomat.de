"use strict";
const byId=id=>document.getElementById(id);
const products=[
 {id:"drink",name:"Getränkekühlschrank · 3 Glastüren",sku:"GKSS1500",brand:"GGM Gastro",size:[1.5,.695,2.08],detail:"1.500 l · +1 bis +9 °C · Schwarz",color:"#337d91",zone:"wall",type:"fridge",source:"https://www.ggmgastro.com/de-de-eur/getraenkekuehlschrank-1500-liter-mit-3-glastueren-gkss1500"},
 {id:"fresh",name:"Wandkühlregal · Frischeprodukte",sku:"WKRA18",brand:"GGM Gastro",size:[1.875,.915,2.235],detail:"0 bis +4 °C · Glastüren · 5 Ablagen",color:"#337d91",zone:"wall",type:"fridge",source:"https://www.ggmgastro.com/de-de-eur/supermarkt-wandkuehlregal-1875mm-mit-doppelt-verglasten-rahmenlosen-tueren-und-5-ablagen-wkra18"},
 {id:"bread",name:"MADRID Brotregal · 3 Ablagen",sku:"BRK900",brand:"GGM Gastro",size:[.9,.7,2.08],detail:"Schwarz matt · Holzoptik · LED · Unterschrank",color:"#a87740",zone:"wall",type:"shelf",source:"https://www.ggmgastro.com/de-de-eur/brotregal-madrid-900mm-mit-3-ablagen-schwarz-matt-brk900"},
 {id:"wall",name:"BROOKLYN Wandregal · 1 m",sku:"Brooklyn.W4.100195.A+",brand:"GGM Möbel",size:[1,.5,1.95],detail:"Anthrazit · 4 Regalböden pro Meter",color:"#58615a",zone:"wall",type:"shelf",source:"https://www.ggmmoebel.com/de-de-eur/brooklyn-gondel-wandregal-b100xh195cm-inkl-4-regalboden-komplett-set-106105"},
 {id:"gondola",name:"BROOKLYN Mittelraumregal · 2 m",sku:"Brooklyn.M4.200165.A+",brand:"GGM Möbel",size:[2,1,1.65],detail:"Anthrazit · Doppelseitig · 8 Fachböden pro Meter",color:"#58615a",zone:"center",type:"shelf",source:"https://www.ggmmoebel.com/de-de-eur/brooklyn-gondel-mittelraumregal-b200xh165cm-inkl-8-regalboden-m-komplett-set-105630"},
 {id:"island",name:"Flaschenkühlinsel · 87 l",sku:"KTHS809",brand:"GGM Gastro",size:[.772,.833,.93],detail:"+2 bis +8 °C · Schwarze Glaskühlinsel",color:"#337d91",zone:"center",type:"chest",source:"https://www.ggmgastro.com/de-de-eur/flaschenkuehlinsel-impulskuehler-87-liter-glasschiebedeckel-kths809"},
 {id:"freezer",name:"Tiefkühltruhe · Glasdeckel",sku:"TTG117GS",brand:"GGM Gastro",size:[.645,.65,.94],detail:"117 l Nutzvolumen · −23 bis −18 °C · Grau",color:"#416293",zone:"center",type:"chest",source:"https://www.ggmgastro.com/de-de-eur/tiefkuehltruhe-645x650mm-164-liter-mit-glasschiebedeckel-ttg117gs"},
 {id:"checkout",name:"SB-Kassenplatz",sku:"Projektbezogen",brand:"dein-snackautomat.de",size:[1.2,.65,.95],detail:"Touchscreen, Barcode-Scanner, Kartenterminal, Beleglösung · Planungsmaß",color:"#b77143",zone:"front",type:"checkout"}
];
const options=[
 {id:"access",name:"Digitales Zutrittssystem",detail:"Zugang ohne verpflichtende App, sichere Ausgangslösung"},
 {id:"cameras",name:"Videoüberwachung und Alarmanlage",detail:"Projektbezogene Datenschutz- und Sicherheitsplanung"},
 {id:"stock",name:"Warenwirtschaft & Fernwartung",detail:"Bestände, Preise, Auswertungen und Support"},
 {id:"temperature",name:"Temperaturüberwachung",detail:"Überwachung und Alarmierung für Kühlgeräte"},
 {id:"network",name:"Netzwerk, Mobilfunk-Backup und USV",detail:"Stabile Anbindung von Kasse und Technik"},
 {id:"pfand",name:"Pfandrücknahme-Konzept",detail:"Passende Rücknahme- und Erstattungslösung"},
 {id:"coffee",name:"Kaffeeautomat",detail:"Zusätzlicher Verkauf von Heißgetränken"},
 {id:"signage",name:"Einkaufskörbe, Beschilderung und Zubehör",detail:"Preisauszeichnung, Kundenführung und Ladenorganisation"},
 {id:"packing",name:"Lieferung, Aufbau und Inbetriebnahme",detail:"Projektbezogene Montage- und Serviceleistungen"}
];
const presets={
 compact:{w:4.5,d:5,q:[1,0,1,3,0,0,1,1]},
 classic:{w:6,d:8,q:[1,1,1,6,1,1,1,1]},
 premium:{w:9,d:9,q:[2,1,2,9,2,1,2,1]}
};
const securityPackages={
 none:{name:"Kein Paket",price:0,includes:[]},
 basic:{name:"Basic",price:2990,includes:["access"]},
 professional:{name:"Professional",price:5990,includes:["access","cameras"]},
 premium:{name:"Premium",price:7990,includes:["access","cameras","temperature","network"]}
};
const securityOptions=new Set(["access","cameras","temperature","network"]);
const q={},selected=new Set(options.filter(o=>o.id!=="coffee"&&!securityOptions.has(o.id)).map(o=>o.id));
let securityPackage="none";
const securityDescription=()=>securityPackage==="none"?"Kein Paket":securityPackages[securityPackage].name+" · ab "+format(securityPackages[securityPackage].price)+" € netto";
function syncSecurity(){
 const included=securityPackages[securityPackage].includes;
 for(const o of options){
  const input=byId("option-"+o.id), covered=included.includes(o.id);
  if(covered)selected.delete(o.id);
  input.disabled=covered;input.checked=covered||selected.has(o.id);
  const detail=byId("option-detail-"+o.id);detail.textContent=covered?"Im Sicherheitspaket enthalten":o.detail;
 }
}

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const format=x=>x.toLocaleString("de-DE",{maximumFractionDigits:2});
const mm=x=>Math.round(x*1000).toLocaleString("de-DE");
const dim=p=>p.size.map(mm).join(" × ")+" mm";
let view="2d";
const catalog=byId("catalog"), optionList=byId("options");
for(const p of products){
 const row=document.createElement("div");row.className="product";
 const copy=document.createElement("div"),name=document.createElement("strong"),spec=document.createElement("small"),detail=document.createElement("small");
 name.textContent=p.name;spec.textContent=p.brand+" · "+p.sku;spec.className="spec";detail.textContent=dim(p)+" (B × T × H) · "+p.detail;copy.append(name,spec,detail);
 const controls=document.createElement("div");controls.className="qty";
 const minus=document.createElement("button"),input=document.createElement("input"),plus=document.createElement("button");
 minus.type=plus.type="button";minus.textContent="−";plus.textContent="+";minus.setAttribute("aria-label",p.name+" reduzieren");plus.setAttribute("aria-label",p.name+" hinzufügen");
 input.type="number";input.min="0";input.max="20";input.step="1";input.value="0";input.id="qty-"+p.id;input.setAttribute("aria-label","Anzahl "+p.name);
 const set=n=>{q[p.id]=clamp(Math.trunc(Number(n)||0),0,20);input.value=q[p.id];clearPreset();render()};
 minus.onclick=()=>set(q[p.id]-1);plus.onclick=()=>set(q[p.id]+1);input.addEventListener("change",()=>set(input.value));
 controls.append(minus,input,plus);row.append(copy,controls);catalog.append(row);
}
for(const o of options){let label=document.createElement("label");label.className="option";let input=document.createElement("input");input.type="checkbox";input.checked=selected.has(o.id);input.id="option-"+o.id;let text=document.createElement("span");text.textContent=o.name;let small=document.createElement("small");small.id="option-detail-"+o.id;small.textContent=o.detail;text.append(small);label.append(input,text);optionList.append(label);input.onchange=()=>{input.checked?selected.add(o.id):selected.delete(o.id);render()}}
document.querySelectorAll('input[name="security-package"]').forEach(r=>r.addEventListener("change",()=>{if(r.checked&&Object.hasOwn(securityPackages,r.value)){securityPackage=r.value;syncSecurity();render()}}));
function clearPreset(){document.querySelectorAll(".preset").forEach(b=>{b.classList.remove("active");b.setAttribute("aria-pressed","false")})}
function applyPreset(k){let p=presets[k];byId("width").value=p.w;byId("depth").value=p.d;products.forEach((v,i)=>{q[v.id]=p.q[i];byId("qty-"+v.id).value=p.q[i]});clearPreset();let b=document.querySelector('[data-preset="'+k+'"]');b.classList.add("active");b.setAttribute("aria-pressed","true");render()}
document.querySelectorAll(".preset").forEach(b=>b.onclick=()=>applyPreset(b.dataset.preset));
for(const id of ["width","depth"])byId(id).addEventListener("change",e=>{e.target.value=clamp(Number(e.target.value)||3,3,25);clearPreset();render()});
document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{view=b.dataset.view;document.querySelectorAll("[data-view]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));render()});
function dimensions(){return {w:clamp(Number(byId("width").value)||3,3,25),d:clamp(Number(byId("depth").value)||3,3,25)}}
function layout(w,d){
 const placed=[],unplaced=[];const wall=.08, aisle=1.2, entrance={x:w/2-.65,y:d-1.3,w:1.3,d:1.3};
 const intersects=(a,b,g=0)=>a.x<b.x+b.w+g&&a.x+a.w+g>b.x&&a.y<b.y+b.d+g&&a.y+a.d+g>b.y;
 const fits=(r,g=0)=>r.x>=wall-.001&&r.y>=wall-.001&&r.x+r.w<=w-wall+.001&&r.y+r.d<=d-wall+.001&&!intersects(r,entrance,.03)&&!placed.some(a=>intersects(a,r,g));
 let backX=wall,leftY=wall,rightY=wall,frontX=wall;
 function add(p){
   let [pw,pd,h]=p.size, r;
   const candidate=(x,y,rw,rd,rot=false)=>({p,x,y,w:rw,d:rd,h,rot});
   if(p.zone==="wall"){
    r=candidate(backX,wall,pw,pd);
    if(fits(r,.02)){backX+=pw+.03;placed.push(r);return}
    for(let y=leftY;y+pw<=d-1.4;y+=.05){r=candidate(wall,y,pd,pw,true);if(fits(r,.02)){leftY=y+pw+.03;placed.push(r);return}}
    for(let y=rightY;y+pw<=d-1.4;y+=.05){r=candidate(w-wall-pd,y,pd,pw,true);if(fits(r,.02)){rightY=y+pw+.03;placed.push(r);return}}
   }else if(p.zone==="front"){
    for(let x=frontX;x+pw<=w-wall;x+=.05){r=candidate(x,d-wall-pd,pw,pd);if(fits(r,.1)){frontX=x+pw+.1;placed.push(r);return}}
   }else{
    for(let y=wall+aisle;y+pd<d-1.35;y+=.1){for(let x=wall+aisle;x+pw<w-wall-aisle+.01;x+=.1){r=candidate(x,y,pw,pd);if(fits(r,aisle)){placed.push(r);return}}}
   }
   unplaced.push(p);
 }
 const sorted=[...products.filter(p=>p.zone==="front"),...products.filter(p=>p.zone==="wall"),...products.filter(p=>p.zone==="center")];
 for(const p of sorted)for(let i=0;i<q[p.id];i++)add(p);
 return {placed,unplaced,entrance};
}
const canvas=byId("plan"),ctx=canvas.getContext("2d");
function draw2d(w,d,plan){
 const W=canvas.width,H=canvas.height,scale=Math.min((W-100)/w,(H-90)/d),ox=(W-w*scale)/2,oy=(H-d*scale)/2;
 ctx.fillStyle="#efe3d0";ctx.fillRect(0,0,W,H);ctx.fillStyle="#d8c6ad";ctx.fillRect(ox,oy,w*scale,d*scale);
 ctx.strokeStyle="#b9a489";ctx.lineWidth=1;for(let i=1;i<w;i++){ctx.beginPath();ctx.moveTo(ox+i*scale,oy);ctx.lineTo(ox+i*scale,oy+d*scale);ctx.stroke()}for(let j=1;j<d;j++){ctx.beginPath();ctx.moveTo(ox,oy+j*scale);ctx.lineTo(ox+w*scale,oy+j*scale);ctx.stroke()}
 ctx.strokeStyle="#343330";ctx.lineWidth=4;ctx.strokeRect(ox,oy,w*scale,d*scale);ctx.strokeStyle="#efe3d0";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(ox+(w/2-.65)*scale,oy+d*scale);ctx.lineTo(ox+(w/2+.65)*scale,oy+d*scale);ctx.stroke();
 for(const r of plan.placed){let x=ox+r.x*scale,y=oy+r.y*scale,rw=r.w*scale,rd=r.d*scale;ctx.fillStyle=r.p.color;ctx.fillRect(x,y,rw,rd);ctx.strokeStyle="#202724";ctx.lineWidth=1.5;ctx.strokeRect(x,y,rw,rd);ctx.save();ctx.translate(x+rw/2,y+rd/2);if(r.rot)ctx.rotate(-Math.PI/2);ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#fff";const f=Math.max(9,Math.min(15,scale*.19));ctx.font="bold "+f+"px system-ui";let txt=({drink:"Getränke",fresh:"Frische",bread:"Brot",wall:"Regal",gondola:"Gondel",island:"Kühlinsel",freezer:"TK",checkout:"Kasse"})[r.p.id];if(Math.max(rw,rd)>f*3)ctx.fillText(txt,0,0,Math.max(rw,rd)-5);ctx.restore()}
 ctx.fillStyle="#40342a";ctx.textAlign="center";ctx.font="bold 16px system-ui";ctx.fillText(format(w)+" m",W/2,oy-15);ctx.fillText("Eingang",W/2,oy+d*scale+24);ctx.save();ctx.translate(ox-19,H/2);ctx.rotate(-Math.PI/2);ctx.fillText(format(d)+" m",0,0);ctx.restore();
}
function draw3d(w,d,plan){
 const W=canvas.width,H=canvas.height,scale=Math.min((W-110)/(w+d),(H-110)/((w+d)*.5+3));
 const cx=W/2-(w-d)*scale/2,cy=65+3*scale;
 const iso=(x,y,z=0)=>[cx+(x-y)*scale,cy+(x+y)*scale*.5-z*scale];
 function poly(points,fill,stroke="#3a3936"){ctx.beginPath();points.forEach((v,i)=>{let [x,y]=iso(...v);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.stroke()}
 ctx.fillStyle="#efe3d0";ctx.fillRect(0,0,W,H);
 poly([[0,0],[w,0],[w,d],[0,d]],"#d5bc98");
 for(let i=1;i<w;i++){ctx.beginPath();ctx.moveTo(...iso(i,0));ctx.lineTo(...iso(i,d));ctx.strokeStyle="#c1a680";ctx.stroke()}for(let i=1;i<d;i++){ctx.beginPath();ctx.moveTo(...iso(0,i));ctx.lineTo(...iso(w,i));ctx.strokeStyle="#c1a680";ctx.stroke()}
 poly([[0,0,0],[w,0,0],[w,0,2.7],[0,0,2.7]],"#e1d3bd","#b7a68d");
 poly([[0,0,0],[0,d,0],[0,d,2.7],[0,0,2.7]],"#eee1cc","#b7a68d");
 const drawObject=r=>{let {x,y,w:rw,d:rd,h,p}=r;const a=x+rw,b=y+rd;poly([[x,b,0],[a,b,0],[a,b,h],[x,b,h]],p.type==="fridge"?"#35505a":p.color);poly([[a,y,0],[a,b,0],[a,b,h],[a,y,h]],"#303633");poly([[x,y,h],[a,y,h],[a,b,h],[x,b,h]],p.type==="chest"?"#9cc5d1":p.color);
 if(p.type==="fridge"||p.type==="shelf"){const shelfColor=p.type==="fridge"?"#b0d7dc":"#b9a387";let cnt=p.type==="fridge"?5:4;for(let i=1;i<cnt;i++){let z=h*i/cnt;ctx.beginPath();ctx.moveTo(...iso(x,b,z));ctx.lineTo(...iso(a,b,z));ctx.strokeStyle=shelfColor;ctx.lineWidth=1.6;ctx.stroke()}if(p.type==="fridge"){for(let i=1;i<3;i++){let xx=x+rw*i/3;ctx.beginPath();ctx.moveTo(...iso(xx,b,0));ctx.lineTo(...iso(xx,b,h));ctx.strokeStyle="#19252a";ctx.lineWidth=2;ctx.stroke()}}}
 if(p.type==="checkout"){let xx=x+rw*.45,yy=y+rd*.55;poly([[xx,yy,h],[xx+rw*.25,yy,h],[xx+rw*.25,yy,h+.4],[xx,yy,h+.4]],"#243132")}
 };
 [...plan.placed].sort((a,b)=>(a.x+a.y)-(b.x+b.y)).forEach(drawObject);
 ctx.fillStyle="#38322a";ctx.textAlign="center";ctx.font="bold 16px system-ui";ctx.fillText(format(w)+" × "+format(d)+" m · räumliche Konzeptansicht",W/2,H-19);
}
function summaryText(){const {w,d}=dimensions(),plan=layout(w,d);return ["24/7-Dorfladen / SB-Supermarkt","Raum: "+format(w)+" × "+format(d)+" m ("+format(w*d)+" m²)","Ausstattung:",...products.filter(p=>q[p.id]>0).map(p=>q[p.id]+" × "+p.name+" | "+p.brand+" "+p.sku+" | "+dim(p)),"Sicherheitspaket: "+securityDescription(),"Paketumfang: "+(options.filter(o=>securityPackages[securityPackage].includes.includes(o.id)).map(o=>o.name).join("; ")||"Kein Paket"),"Zusatztechnik: "+(options.filter(o=>selected.has(o.id)).map(o=>o.name).join("; ")||"Keine ausgewählt"),"Nicht automatisch platziert: "+plan.unplaced.length+" Stück","Bitte um individuelle Prüfung und unverbindliches Angebot."].join("\n")}
function render(){
 const {w,d}=dimensions(),plan=layout(w,d);const count=products.reduce((n,p)=>n+q[p.id],0),foot=products.reduce((n,p)=>n+q[p.id]*p.size[0]*p.size[1],0);
 byId("area").textContent=format(w*d)+" m²";byId("pieces").textContent=count+" Stück";byId("footprint").textContent=format(foot)+" m²";
 const status=byId("layout-status");status.textContent=plan.unplaced.length?plan.unplaced.length+" ausgewählte Einheiten passen nicht in die automatische Anordnung. Raum vergrößern oder Menge anpassen; individuelle Planung möglich.":"Alle ausgewählten Möbel sind schematisch platziert. Verkehrsflächen und Anschlüsse gesondert prüfen.";status.classList.toggle("warning",!!plan.unplaced.length);
 const summary=byId("summary");summary.replaceChildren();for(const p of products.filter(p=>q[p.id]>0)){let item=document.createElement("p");item.textContent=q[p.id]+" × "+p.name+" · "+p.sku;summary.append(item)}
 byId("security-total").textContent=securityDescription();const n=document.createElement("p");n.textContent=selected.size+" Zusatzoptionen ausgewählt";summary.append(n);
 let legend=byId("legend");legend.replaceChildren();for(const [label,color] of [["Kühlung","#337d91"],["Tiefkühlung","#416293"],["Regale","#58615a"],["Backwaren","#a87740"],["Kasse","#b77143"]]){let span=document.createElement("span"),i=document.createElement("i");i.style.background=color;span.append(i,label);legend.append(span)}
 view==="2d"?draw2d(w,d,plan):draw3d(w,d,plan);
 canvas.setAttribute("aria-label","Schematische "+view.toUpperCase()+"-Vorschau: "+format(w*d)+" Quadratmeter. "+plan.placed.length+" Einheiten platziert, "+plan.unplaced.length+" nicht automatisch platziert.");
}
byId("request").onclick=()=>{const p=new URLSearchParams({thema:"24/7-Dorfladen",quelle:"dorfladen",dorfplan:summaryText()});location.href="kontakt.html?"+p.toString()};
byId("download").onclick=()=>{const {w,d}=dimensions(),quote=s=>'"'+String(s).replaceAll('"','""')+'"';const lines=[["Dorfladen-Konfiguration",format(w)+" × "+format(d)+" m"],["Stück","Hersteller","Artikel","Artikelnummer","B × T × H","Details","Herstellerquelle"],...products.filter(p=>q[p.id]>0).map(p=>[q[p.id],p.brand,p.name,p.sku,dim(p),p.detail,p.source||""]),[],["Sicherheitspaket",securityDescription()],["Im Paket enthalten",options.filter(o=>securityPackages[securityPackage].includes.includes(o.id)).map(o=>o.name).join("; ")],["Zusatzoption"],...options.filter(o=>selected.has(o.id)).map(o=>[o.name]),["Gesamtpreis auf Anfrage; Paket-Richtpreis netto zzgl. MwSt. und laufender Gebühren. Vorplanung, technische Prüfung erforderlich."]];const blob=new Blob(["\ufeff"+lines.map(l=>l.map(quote).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"});let url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Dorfladen-Ausstattung.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
syncSecurity();applyPreset("classic");
