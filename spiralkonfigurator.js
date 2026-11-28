"use strict";
(()=> {
 const $=id=>document.getElementById(id);
 const models={
  SandenVendo:["G-Snack SM6","G-Snack SM8","G-Snack SMX","G-Snack (andere Variante)","Freie Planung"],
  Necta:["Melodia","Swing","Concerto","Opera Touch","Anderes Necta-Modell","Freie Planung"],
  "Anderer Hersteller":["Freie Planung"]
 };
 const types={empty:"Leer", "single-right":"Einzelspirale rechts", "single-left":"Einzelspirale links",double:"Doppelspirale",belt:"Laufbandpaar (2 Laufbänder)"};
 const width=t=>t==="belt"?3:t==="double"?2:1;
 const spiral=t=>["single-right","single-left","double"].includes(t);;
 const availableSizes=["18.50","25","30","35","40","45","55","65","77","85","95","105"];
 const normalizeSize=x=>{const v=String(x??"").trim().replace(",",".");return availableSizes.includes(v)?v:""};
 const formattedSize=x=>x==="18.50"?"18.50":x;
 const KEY="dein-snackautomat-spiralplan-v1";
 const fresh=()=>({version:1,manufacturer:"SandenVendo",model:"Freie Planung",project:"",rows:5,cols:6,cells:{}});
 let state=fresh(),selected=null;
 const maxRows=8,maxCols=12;
 const value=(v,def)=>Number.isFinite(Number(v))?Number(v):def;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,Math.trunc(value(v,min))));
 const safe=(v,max=160)=>String(v==null?"":v).slice(0,max).replace(/[\u0000-\u001f]/g," ").trim();
 const uid=(row,col)=>row+"-"+col;
 const display=(row,col)=>String.fromCharCode(65+row)+(col+1);
 const cell=(row,col)=>state.cells[uid(row,col)]||{type:"empty",size:"",product:"",category:"",price:"",quantity:"",notes:""};
 const getMaster=(row,col)=>{
  if(cell(row,col).type==="reserved"){for(let i=1;i<=2&&col>=i;i++){const t=cell(row,col-i).type;if(t!=="reserved"&&width(t)>i)return [row,col-i]}}
  return [row,col];
 };
 function setOptions(){
  const m=$("model"), before=state.model;m.replaceChildren();
  (models[state.manufacturer]||models["Anderer Hersteller"]).forEach(name=>{const o=document.createElement("option");o.value=name;o.textContent=name;m.append(o)});
  if(![...m.options].some(x=>x.value===before))state.model=m.options[0].value;
  m.value=state.model;
 }
 function initSelectors(){
  for(const [id,min,max] of [["rows",3,maxRows],["cols",3,maxCols]]){
   for(let n=min;n<=max;n++){const o=document.createElement("option");o.value=String(n);o.textContent=String(n);$(id).append(o)}
  }
 }
 function normalized(obj){
  if(!obj||obj.version!==1||typeof obj!=="object")throw Error("Unbekanntes Dateiformat.");
  const x=fresh(); x.manufacturer=models[obj.manufacturer]?obj.manufacturer:"Anderer Hersteller";x.model=safe(obj.model,75);
  x.project=safe(obj.project,80);x.rows=clamp(obj.rows,3,maxRows);x.cols=clamp(obj.cols,3,maxCols);
  if(obj.cells&&typeof obj.cells==="object"){
   for(let r=0;r<x.rows;r++)for(let c=0;c<x.cols;c++){
    const v=obj.cells[uid(r,c)];if(!v||!["single-right","single-left","double","belt"].includes(v.type))continue;
    if(c+width(v.type)>x.cols)continue;
    const o={type:v.type,size:spiral(v.type)?normalizeSize(v.size):"",canSupport:spiral(v.type)&&v.canSupport===true,secondProduct:safe(v.secondProduct,90),secondPrice:safe(v.secondPrice,12),secondQuantity:safe(v.secondQuantity,8),product:safe(v.product,90),category:safe(v.category,60),
    price:v.price===""?"":String(clamp(Math.round(value(v.price,0)*100),0,999900)/100),quantity:v.quantity===""?"":String(clamp(v.quantity,1,999)),notes:safe(v.notes,160)};
    x.cells[uid(r,c)]=o;
    for(let i=1;i<width(o.type);i++)x.cells[uid(r,c+i)]={type:"reserved"};c+=width(o.type)-1;
   }
  }
  return x;
 }
 function persist(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(_){$("status").textContent="Automatisches Speichern im Browser nicht möglich. Bitte JSON exportieren."}}
 function syncUI(){
  $("manufacturer").value=state.manufacturer;setOptions();$("rows").value=state.rows;$("cols").value=state.cols;$("project").value=state.project;
  $("unit-name").textContent=state.model;
 }
 function render(){
  const area=$("machine");area.replaceChildren();let used=0,occupied=0;
  for(let r=0;r<state.rows;r++){
   const shelf=document.createElement("div");shelf.className="shelf";shelf.style.gridTemplateColumns="minmax(23px,0.38fr) repeat("+state.cols+",minmax(0,1fr))";
   const label=document.createElement("div");label.className="shelf-label";label.textContent=String.fromCharCode(65+r);shelf.append(label);
   for(let c=0;c<state.cols;c++){
    const item=cell(r,c);
    const button=document.createElement("button");button.type="button";button.className="slot";
    const linked=item.type==="reserved";if(linked)button.classList.add("linked");
    else if(item.type!=="empty")button.classList.add("occupied");
    const [rr,cc]=getMaster(r,c);
    if(selected&&selected[0]===rr&&selected[1]===cc)button.classList.add("selected");
    button.setAttribute("aria-pressed",String(!!selected&&selected[0]===rr&&selected[1]===cc));
    const icon=linked?"↔":item.type==="belt"?"▰ ▰":item.type==="double"?"↺↻":item.type==="single-left"?"↺":item.type==="single-right"?"↻":"◌";
    const code=display(r,c);
    const master=cell(rr,cc);const content=linked?(master.type==="belt"?"Laufbandplatz":"Doppelplatz"):item.type==="belt"?(item.product||"Band 1")+" / "+(item.secondProduct||"Band 2"):item.product||("Platz "+code);
    button.setAttribute("aria-label",code+": "+(linked?"zur Belegung "+display(rr,cc):types[item.type]||"Leer")+(item.size?", Größe "+formattedSize(item.size):"")+(item.product?", "+item.product:""));
    const add=(className,txt)=>{const span=document.createElement("span");span.className=className;span.textContent=txt;button.append(span)};
    add("position",code);add("spiral-icon",icon);if(!linked&&item.size)add("size-tag","Gr. "+formattedSize(item.size));if(!linked&&item.canSupport)add("size-tag","Can Support");add("item-name",content);add("slot-price",linked?"":item.price!==""?Number(item.price).toLocaleString("de-DE",{style:"currency",currency:"EUR"}):"");
    button.addEventListener("click",()=>select(rr,cc));shelf.append(button);
    if(item.type!=="empty"&&item.type!=="reserved")used+=item.type==="belt"?2:1;
    if(item.type!=="empty")occupied++;
   }
   area.append(shelf);
  }
  $("count").textContent=used+" belegte Auswahlen";
  $("capacity").textContent=occupied+" von "+(state.rows*state.cols)+" Plätzen reserviert";
  $("summary-text").textContent=summary();$("print-summary-text").textContent=summary();
 }
 function select(r,c){
  selected=[r,c];const item=cell(r,c);$("editor-fields").disabled=false;
  $("current").textContent="Auswahl "+display(r,c)+(width(item.type)>1?" bis "+display(r,c+width(item.type)-1):"");
  $("spiral-type").value=item.type;document.querySelectorAll('input[name="spiral-size"]').forEach(el=>el.checked=el.value===item.size);$("product-name").value=item.product||"";$("category").value=item.category||"";
  $("price").value=item.price||"";$("quantity").value=item.quantity||"";$("notes").value=item.notes||"";
  if($("can-support")){$("can-support").checked=!!item.canSupport;$("second-product").value=item.secondProduct||"";$("second-price").value=item.secondPrice||"";$("second-quantity").value=item.secondQuantity||"";editorMode()}render();
 }
 function editorMode(){const t=$("spiral-type").value;document.querySelector(".spiral-size-section").hidden=!spiral(t);if($("can-support")){$("can-support").disabled=!spiral(t);$("belt-fields").hidden=t!=="belt";$("belt-fields").disabled=t!=="belt"}}
 function apply(event){
  event.preventDefault();if(!selected)return;
  const [r,c]=selected,type=$("spiral-type").value,key=uid(r,c),old=cell(r,c);
  const size=normalizeSize(document.querySelector('input[name="spiral-size"]:checked')?.value);
  if(spiral(type)&&!size){$("status").textContent="Bitte eine Spiralgröße auswählen.";document.querySelector('input[name="spiral-size"]')?.focus();return}
  if(c+width(type)>state.cols){$("status").textContent="Diese Belegung benötigt "+width(type)+" zusammenhängende Spiralplätze.";return}
  for(let i=1;i<width(type);i++){const next=cell(r,c+i);if(next.type!=="empty"&&!(i<width(old.type)&&next.type==="reserved")){$("status").textContent="Ein benötigter Nachbarplatz ist bereits belegt. Bitte zuerst freigeben.";return}}
  for(let i=1;i<width(old.type);i++)delete state.cells[uid(r,c+i)];
  const price=$("price").value,qty=$("quantity").value;
  if(type==="empty"){delete state.cells[key]}
  else{
   state.cells[key]={type,size:spiral(type)?size:"",canSupport:spiral(type)&&!!$("can-support")?.checked,secondProduct:type==="belt"?safe($("second-product")?.value,90):"",secondPrice:type==="belt"?safe($("second-price")?.value,12):"",secondQuantity:type==="belt"?safe($("second-quantity")?.value,8):"",product:safe($("product-name").value,90),category:safe($("category").value,60),
    price:price===""?"":String(Math.round(Number(price)*100)/100),quantity:qty===""?"":String(clamp(qty,1,999)),
    notes:safe($("notes").value,160)};
   for(let i=1;i<width(type);i++)state.cells[uid(r,c+i)]={type:"reserved"};
  }
  $("status").textContent="Auswahl "+display(r,c)+" gespeichert.";persist();select(r,c);
 }
 function compactRows(){
  const rows=[];
  for(let r=0;r<state.rows;r++)for(let c=0;c<state.cols;c++){const item=cell(r,c);if(!["empty","reserved"].includes(item.type))rows.push([display(r,c),width(item.type)>1?display(r,c)+"–"+display(r,c+width(item.type)-1):display(r,c),types[item.type]+(item.canSupport?" + Can Support":""),item.type==="belt"?"Band 1: "+(item.product||"ohne Produkt")+" / Band 2: "+(item.secondProduct||"ohne Produkt")+(item.secondPrice?" ("+item.secondPrice+" EUR)":"")+(item.secondQuantity?" ("+item.secondQuantity+" Stk.)":""):item.product||"ohne Produkt",item.category,item.price,item.quantity,item.notes,item.size||"nicht angegeben"])}
  return rows;
 }
 function summary(){
  const header=["Spiralplan (Entwurf)","Projekt: "+(state.project||"unbenannt"),"Automat: "+state.manufacturer+" / "+state.model,"Raster: "+state.rows+" Ebenen x "+state.cols+" Plätze","Belegung und Auswahlpositionen sind vor Einbau technisch zu prüfen.",""];
  const rows=compactRows();if(!rows.length)header.push("Noch keine Auswahlen belegt.");
  for(const row of rows){header.push(row[1]+" | "+row[2]+(row[2].startsWith("Laufband")?" | 3 Spiralplätze":" | Größe "+formattedSize(row[8]))+" | "+row[3]+(row[5]!==""?" | "+row[5]+" EUR":"")+(row[6]!==""?" | "+row[6]+" Stk.":"")+(row[7]?" | "+row[7]:""))}
  return header.join("\n");
 }
 function refreshLayout(){
  const old=state.rows+"x"+state.cols,nr=clamp($("rows").value,3,maxRows),nc=clamp($("cols").value,3,maxCols);
  if((nr<state.rows||nc<state.cols)&&Object.keys(state.cells).some(k=>{const [r,c]=k.split("-").map(Number);return r>=nr||c>=nc})){
   if(!confirm("Durch das kleinere Raster gehen Belegungen außerhalb der neuen Grenzen verloren. Fortfahren?")){syncUI();return}
  }
  state.rows=nr;state.cols=nc;state=normalized(state);selected=null;$("editor-fields").disabled=true;$("current").textContent="Wähle links einen Platz.";
  $("status").textContent="Raster geändert von "+old+" auf "+nr+"x"+nc+".";persist();render();
 }
 function saveFile(){
  const file=new Blob([JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download="spiralplan-"+(state.project.toLowerCase().replace(/[^a-z0-9äöü-]+/g,"-").slice(0,40)||"automat")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  $("status").textContent="Spiralplan als JSON gespeichert.";
 }
 function clearAll(){
  if(!confirm("Die gesamte Spiralplanung zurücksetzen? Vorher bei Bedarf JSON exportieren."))return;
  state=fresh();selected=null;$("editor-fields").disabled=true;$("current").textContent="Wähle links einen Platz.";syncUI();persist();render();$("status").textContent="Plan zurückgesetzt.";
 }
 function submitInquiry(){
  const list=compactRows();if(!list.length){$("status").textContent="Bitte mindestens eine Spirale belegen, bevor du den Plan anfragst.";return}
  const content=summary();try{sessionStorage.setItem("dein-snackautomat-spiralplan-anfrage",content.slice(0,3600))}catch(_){$("status").textContent="Bitte zuerst die Belegung kopieren oder als JSON speichern."}
  window.location.href="kontakt.html?thema=Snackautomat&quelle=spiralplaner&spiralplan_ref=1";
 }
 async function importFile(e){
  const file=e.target.files?.[0];if(!file)return;
  try{
   if(file.size>200000)throw Error("Datei zu groß.");
   const parsed=normalized(JSON.parse(await file.text()));
   if(!confirm("Den aktuellen Plan mit der importierten Datei ersetzen?"))return;
   state=parsed;selected=null;$("editor-fields").disabled=true;$("current").textContent="Wähle links einen Platz.";syncUI();persist();render();$("status").textContent="Plan erfolgreich importiert.";
  }catch(err){$("status").textContent="Import fehlgeschlagen: "+err.message}
  finally{e.target.value=""}
 }
 async function copyText(){
  try{await navigator.clipboard.writeText(summary());$("status").textContent="Belegungsübersicht kopiert."}
  catch(_){$("summary-text").textContent=summary();$("status").textContent="Kopieren nicht möglich. Öffne die Textübersicht zum manuellen Kopieren."}
 }
 initSelectors();try{const old=localStorage.getItem(KEY);if(old)state=normalized(JSON.parse(old))}catch(_){}
 syncUI();render();
 $("manufacturer").addEventListener("change",()=>{state.manufacturer=$("manufacturer").value;state.model="";setOptions();persist();render()});
 $("model").addEventListener("change",()=>{state.model=$("model").value;persist();render()});
 ["rows","cols"].forEach(id=>$(id).addEventListener("change",refreshLayout));
 $("project").addEventListener("input",()=>{state.project=safe($("project").value,80);persist();$("summary-text").textContent=summary()});
 $("spiral-type").addEventListener("change",editorMode);
 $("edit-form").addEventListener("submit",apply);
 $("download").addEventListener("click",saveFile);
 $("print").addEventListener("click",()=>window.print());
 $("reset").addEventListener("click",clearAll);
 $("upload").addEventListener("change",importFile);
 $("copy").addEventListener("click",copyText);
 $("request").addEventListener("click",submitInquiry);
})();