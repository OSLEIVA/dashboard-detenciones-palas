(() => {
"use strict";
const D=window.SPData,$=id=>document.getElementById(id),e=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let equipment=D.fleet[0],compareEquipment=D.fleet[1],selected="propel-l",filter="all",viewer=null,sim=null,tab="explorador";
const special={structure:{id:"structure",name:"Estructuras / extremo frontal",zone:"front",group:"Estructuras"},house:{id:"house",name:"Sala de máquinas",zone:"house",group:"Maquinaria"},chassis:{id:"chassis",name:"Estructura inferior",zone:"chassis",group:"Maquinaria inferior"}};
const traffic=state=>`<span class="traffic ${state}" aria-label="${D.states[state].label}" role="img">${["red","yellow","green"].map(c=>`<i class="light ${c} ${state===c?"on":""}"></i>`).join("")}</span>`;
function row(){return D.components(equipment).find(r=>r.id===selected)||{...special[selected]||special.house,kw:null,values:null,max:null,status:"gray",overhaul:false};}
function fleet(){
 $("fleet").innerHTML=D.fleet.map(name=>{
  const vals=D.components(name),measured=vals.filter(c=>c.max!==null).length,max=measured?Math.max(...vals.filter(c=>c.max!==null).map(c=>c.max)):null,st=D.fleetStatus(name);
  return `<button class="fleet-card ${name===equipment?"selected":""}" type="button" data-equipment="${e(name)}" aria-pressed="${name===equipment}" aria-label="${e(name)}, ${D.states[st].label}, ${measured} de ${D.rows.length} componentes medidos">${traffic(st)}<div class="fleet-meta"><strong>${e(name)}</strong><small>${measured?measured+"/"+D.rows.length+" puntos":"Sin medición"}</small><small class="status-${st}">${D.states[st].label}</small></div><span class="fleet-value status-${st}">${D.fmt(max)}<small>mm/s máx.</small></span></button>`;
 }).join("");
 $("fleet-count").textContent="5 palas · datos simulados";
}
function componentList(){
 const vals=D.components(equipment);
 const rows=vals.filter(c=>filter==="all"||c.status===filter);
 $("component-caption").textContent=equipment+" · Componentes simulados";
 $("listCount").textContent=rows.length;
 $("component-list").innerHTML=rows.length?rows.map(c=>`<button class="component-button ${selected===c.id?"selected":""}" type="button" data-component="${c.id}" aria-pressed="${selected===c.id}" aria-label="${e(c.name)}, ${D.states[c.status].label}, ${c.max===null?"sin medición":D.fmt(c.max)+" milímetros por segundo"}"><i class="dot ${c.status}"></i><span class="comp-name">${e(c.name)}</span><span class="comp-val">${D.fmt(c.max)}</span></button>`).join(""):'<p class="empty-list">No hay componentes con este estado.</p>';
 document.querySelectorAll(".filter").forEach(b=>{b.classList.toggle("selected",b.dataset.filter===filter);b.setAttribute("aria-pressed",b.dataset.filter===filter);b.setAttribute("aria-label",b.dataset.filter==="all"?"Todos los estados":D.states[b.dataset.filter].label);});
}
function renderDetails(){
 const r=row(),isSpecial=!!special[selected],rec={note:"Datos sintéticos independientes · día relativo 77"},has=!!r.values;
 const axis=["V","H","A"],titles=["Vertical","Horizontal","Axial"];
 const c=D.comparison(r.id,equipment,compareEquipment);
 const vrow=(v,i)=>`<div class="axis-row"><label title="${titles[i]}">${axis[i]}</label><div class="bar-bg"><span class="axis-bar" style="width:${Math.min(100,v/8*100)}%;background:${D.states[D.classify(v)].color}"></span></div><strong class="status-${D.classify(v)}">${D.fmt(v)}</strong></div>`;
 const compareHTML=c?`<div class="comparison-mini"><h3>Comparar por denominación</h3><div class="pair-line"><span>${e(equipment)}</span><strong><i class="dot ${c.a.status}"></i> ${D.fmt(c.a.max)} mm/s</strong></div><div class="pair-line"><span>${e(compareEquipment)}</span><strong><i class="dot ${c.b.status}"></i> ${D.fmt(c.b.max)} mm/s</strong></div><p class="pair-note">${c.delta===null?"Sin un par completo de lecturas.": "Diferencia comparativa: "+(c.delta>=0?"+":"−")+D.fmt(Math.abs(c.delta))+" mm/s. Comparación descriptiva."}</p></div>`:`<div class="comparison-mini"><h3>Comparación</h3><p class="pair-note">${isSpecial?"Esta zona no dispone de mediciones específicas. Selecciona un componente de la lista.":"No se homologan automáticamente las admisiones de ambas palas por diferencias en sus denominaciones y ubicaciones."}</p></div>`;
 $("details").innerHTML=`
  <div class="details-top"><div class="kicker">${e(equipment)} · ${isSpecial?"Zona referencial":"Componente seleccionado"}</div><h2>${e(r.name)}</h2><div class="detail-sub">${e(r.group)} · ${isSpecial?"Navegación del modelo":"Velocidad RMS (10–1.000 Hz)"}</div></div>
  <div class="detail-status">${traffic(r.status)}<div><div class="state status-${r.status}">${D.states[r.status].label}</div><div class="meta">${r.overhaul?"Cambio registrado en overhaul":has?"Criterio didáctico (no universal)":"Sin lectura válida"}</div></div><button id="explain-status" type="button" class="detail-state-button" aria-expanded="false">Criterio</button></div>
  <div class="threshold-pop" id="threshold-pop" hidden><p><i class="dot green"></i> Bueno: RMS &lt; 3 mm/s.</p><p><i class="dot yellow"></i> Observación: 3 ≤ RMS ≤ 7 mm/s.</p><p><i class="dot red"></i> Cambio: RMS &gt; 7 mm/s.</p><p><i class="dot gray"></i> Sin evaluar: sin tres lecturas válidas.</p><p>Se utiliza el máximo V/H/A; “cambio” es una categoría de análisis, no una autorización de intervención.</p></div>
  <div class="detail-metrics"><div class="metric"><span>RMS máximo</span><strong class="status-${r.status}">${D.fmt(r.max)}</strong><small>mm/s</small></div><div class="metric"><span>Potencia ficticia</span><strong>${D.fmt(r.kw,2)}</strong><small>kW</small></div></div>
  <div class="axes"><h3>Mediciones por eje</h3>${has?r.values.map(vrow).join(""):`<div class="no-reading">${r.overhaul?"Informe indica cambio durante overhaul; sin valores numéricos.":"Esta zona no tiene medición sintética asignada."}</div>`}<div class="detail-status-legend"><span><i class="dot green"></i> &lt;3</span><span><i class="dot yellow"></i> 3–7</span><span><i class="dot red"></i> &gt;7</span><span><i class="dot gray"></i> Sin dato</span></div></div>
  ${compareHTML}
  <button class="btn secondary detail-btn" type="button" id="to-lab">Analizar señal en el laboratorio</button>
  <div class="detail-source"><strong>Origen y alcance</strong><br>${rec?e(rec.note):"Zona de referencia sin lectura."}<br>${has?"Simulación educativa; no indica condición actual.":"Sin lectura no se asigna color de condición."}</div>`;
 $("explain-status").onclick=()=>{let p=$("threshold-pop");p.hidden=!p.hidden;$("explain-status").setAttribute("aria-expanded",String(!p.hidden));};
 $("to-lab").onclick=()=>{if(!sim.selectByComponent(r.name,equipment,r.id)){sim.select("c01",equipment);}showTab("laboratorio");};
 viewer?.setSelected(r.id,r.zone);
 viewer?.updateMarkers(id=>D.components(equipment).find(c=>c.id===id)?.status||"gray");
}
function compareTable(){
 const comps=D.rows.filter(r=>r.comparable!==false);
 $("compare-equipment").innerHTML=D.fleet.filter(x=>x!==equipment).map(x=>`<option value="${e(x)}">${e(x)}</option>`).join("");
 if(compareEquipment===equipment)compareEquipment=D.fleet.find(x=>x!==equipment);$("compare-equipment").value=compareEquipment;
 $("comparison-table").innerHTML=`<table><thead><tr><th>Componente</th><th>${e(equipment)} · máximo</th><th>${e(compareEquipment)} · máximo</th><th>Diferencia (comparada − seleccionada)</th></tr></thead><tbody>${comps.map(r=>{let {a,b,delta}=D.comparison(r.id,equipment,compareEquipment);let value=c=>`<span class="tab-value"><i class="dot ${c.status}"></i>${D.fmt(c.max)} mm/s</span>`;return `<tr><td>${e(r.name)}</td><td>${value(a)}</td><td>${value(b)}</td><td>${delta===null?"—":(delta>=0?"+":"−")+D.fmt(Math.abs(delta))+" mm/s"}</td></tr>`;}).join("")}</tbody></table>`;
}
function setEquipment(name){if(!D.fleet.includes(name))return;equipment=name;filter="all";fleet();componentList();compareTable();renderDetails();}
function selectComponent(id){if(!D.rows.some(r=>r.id===id)&&!special[id])return;selected=id;if(filter!=="all"&&row().status!==filter)filter="all";componentList();renderDetails();}
function showTab(name,writeHash=true){
 if(!["explorador","dashboard","laboratorio"].includes(name))name="explorador";
 tab=name;
 for(const n of ["explorador","dashboard","laboratorio"]){$("view-"+n).hidden=(n!==name);const b=document.querySelector('[data-tab="'+n+'"]');b.classList.toggle("active",n===name);b.setAttribute("aria-current",n===name?"page":"false");}
 if(writeHash&&location.hash!==("#"+name))history.replaceState(null,"","#"+name);
 window.scrollTo({top:0,behavior:"instant"});
 if(name==="explorador")requestAnimationFrame(()=>viewer?.resize());
 if(name==="laboratorio")requestAnimationFrame(()=>sim?.renderPlot());
}
function setModelControls(enabled){for(const id of ["rotate-left","rotate-right","zoom-in","zoom-out","view-reset","focus-model","markers-toggle","interior-toggle"])$(id).disabled=!enabled;}
function modelError(message){setModelControls(false);$("viewer-stage").classList.add("fallback-active");$("model-fallback").hidden=false;$("viewer-status").textContent=message+" · Selecciona componentes en la lista.";$("model-loader").hidden=false;$("scene-badge-text").textContent="Vista de respaldo · 3D no activo";}
function loadViewer(){
  setModelControls(false);
  try{viewer=new window.SPViewer.Viewer($("model-canvas"),$("marker-layer"),{
    onSelect:selectComponent,onZone:zone=>{const map={"propel-left":"propel-l","propel-right":"propel-r","front":"structure","chassis":"chassis","house":"house","shell":"house"};selectComponent(map[zone]||"house");},
    onProgress:msg=>{setModelControls(false);$("model-fallback").hidden=false;$("viewer-status").textContent=msg;$("model-loader").hidden=true;},
    onReady:count=>{$("viewer-stage").classList.remove("fallback-active");setModelControls(true);$("model-fallback").hidden=true;$("model-loader").hidden=true;$("scene-badge-text").textContent="3D activo · "+count+" bloques";renderDetails();},
    onError:modelError
  });
   if(location.protocol==="file:")modelError("Para activar el 3D, abre el archivo GLB local o inicia un servidor HTTP.");
   else viewer.load("pala-495hr.glb").catch(err=>modelError("No se pudo cargar el modelo 3D: "+err.message));
  }catch(err){modelError(err.message);$("model-loader").hidden=true;}
}
$("fleet").addEventListener("click",ev=>{const b=ev.target.closest("[data-equipment]");if(b)setEquipment(b.dataset.equipment);});
$("component-list").addEventListener("click",ev=>{const b=ev.target.closest("[data-component]");if(b)selectComponent(b.dataset.component);});
document.querySelectorAll(".filter").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;componentList();});
document.querySelectorAll(".nav-btn").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
window.addEventListener("hashchange",()=>showTab(location.hash.slice(1),false));
$("view-reset").onclick=()=>viewer?.reset();$("rotate-left").onclick=()=>viewer?.rotate(.25);$("rotate-right").onclick=()=>viewer?.rotate(-.25);$("zoom-in").onclick=()=>viewer?.zoom(.86);$("zoom-out").onclick=()=>viewer?.zoom(1.16);$("focus-model").onclick=()=>viewer?.focus(row().zone);
$("markers-toggle").onchange=ev=>viewer?.setMarkers(ev.target.checked);
$("interior-toggle").onchange=ev=>{viewer?.setInterior(ev.target.checked);$("viewer-caption").textContent=ev.target.checked?"Paneles pintados ocultos · no es un corte técnico validado":"Vista exterior · marcadores de navegación aproximados";};
$("model-file").onchange=ev=>{const file=ev.target.files?.[0];if(file&&viewer)viewer.load(file).catch(err=>modelError("No se pudo abrir el GLB: "+err.message));};
$("dashboard-frame").addEventListener("load",()=>{try{const doc=$("dashboard-frame").contentDocument;if(doc){const set=()=>{const h=doc.documentElement.scrollHeight;if(h>300&&h<100000)$("dashboard-frame").style.height=h+"px";};set();new ResizeObserver(set).observe(doc.body);}}catch(_){}});
$("compare-equipment").onchange=ev=>{compareEquipment=ev.target.value;compareTable();renderDetails();};
const panel=document.querySelector(".viewer-panel");
function fullState(){let active=!!document.fullscreenElement||panel.classList.contains("expanded-view");$("view-full").textContent=active?"Salir de pantalla completa":"Pantalla completa";requestAnimationFrame(()=>viewer?.resize());}
$("view-full").onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen();}else if(panel.classList.contains("expanded-view")){panel.classList.remove("expanded-view");}else if(panel.requestFullscreen){try{await panel.requestFullscreen();}catch(_){panel.classList.add("expanded-view");}}else panel.classList.add("expanded-view");fullState();};
document.addEventListener("fullscreenchange",fullState);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&panel.classList.contains("expanded-view")){panel.classList.remove("expanded-view");fullState();}});
sim=new window.SPSim.Sim();
fleet();componentList();compareTable();renderDetails();showTab(location.hash.slice(1)||"explorador",false);loadViewer();
})();
