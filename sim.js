/* Deterministic synthetic signals, one-sided RMS FFT and training feedback.
   No signal is reconstructed from an actual measurement table. */
(() => {
"use strict";
const D=window.SPData,FS=2048,N=4096,DF=FS/N,T=0.16;
const cases=[
 {id:"m1",title:"Firma radial dominante",component:"Propel izquierdo",rpm:1800,targets:[6.2,5.3,1.5],mix:[[1,.16,.08],[1,.18,.09],[.65,.35,.14]],prompt:"¿Qué hipótesis inicial merece investigarse con la evidencia adquirida?",options:["Desbalanceo compatible; comprobar fase, dirección y repetibilidad antes de confirmar.","Diagnosticar una falla de rodamiento solo por el RMS.","Cambiar el motor exclusivamente por el color del semáforo."],correct:0,feedback:"Una frecuencia 1X predominante en direcciones radiales es compatible con desbalanceo, pero no lo confirma sin fase, condiciones operacionales y otras evidencias."},
 {id:"m2",title:"Firma axial y segundo armónico",component:"Swing derecho",rpm:1500,targets:[3.6,3.1,7.6],mix:[[.5,1,.18],[.65,.8,.12],[.35,1,.24]],prompt:"¿Cuál es la hipótesis más razonable sin cerrar todavía el diagnóstico?",options:["Concluir desbalanceo sin efectuar ninguna otra comprobación.","Investigar desalineación o efectos de acoplamiento; verificar fase, montaje y condiciones de operación.","Confirmar una falla de rodamiento por el valor axial."],correct:1,feedback:"Una componente 2X importante y respuesta axial justifican investigar desalineación u otras condiciones. La frecuencia 2X no basta para confirmar su origen."},
 {id:"m3",title:"Referencia de seguimiento",component:"Chopper 2",rpm:1200,targets:[1.7,2.3,.9],mix:[[1,.10,.06],[1,.12,.08],[1,.09,.05]],prompt:"¿Cuál es la decisión de análisis más apropiada para este caso educativo?",options:["Aplicar el mismo diagnóstico a todos los componentes de la pala.","Declarar que no existe ninguna falla en el equipo.","Conservar la línea base y comparar tendencias y condiciones antes de concluir."],correct:2,feedback:"Un RMS bajo dentro del criterio del ejercicio justifica seguimiento habitual, pero no excluye toda anomalía. Mantén una línea base y verifica las condiciones de adquisición."}
];
function fft(x){
 let re=Float64Array.from(x),im=new Float64Array(x.length),n=x.length;
 for(let i=1,j=0;i<n;i++){let bit=n>>1;while(j&bit){j^=bit;bit>>=1;}j^=bit;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;}}
 for(let len=2;len<=n;len<<=1){const ang=-2*Math.PI/len,wr=Math.cos(ang),wi=Math.sin(ang);for(let i=0;i<n;i+=len){let ar=1,ai=0;for(let k=0;k<len/2;k++){let j=i+k,l=j+len/2,tr=re[l]*ar-im[l]*ai,ti=re[l]*ai+im[l]*ar;re[l]=re[j]-tr;im[l]=im[j]-ti;re[j]+=tr;im[j]+=ti;let r=ar*wr-ai*wi;ai=ar*wi+ai*wr;ar=r;}}}
 let rms=new Float64Array(n/2+1);for(let k=0;k<rms.length;k++)rms[k]=Math.hypot(re[k],im[k])*(k===0||k===n/2?1:Math.SQRT2)/n;return rms;
}
function hash(t){let a=2166136261;for(let i=0;i<t.length;i++){a^=t.charCodeAt(i);a=Math.imul(a,16777619)}return a>>>0;}
function signal(c,axis,equip="SIM-01"){
 const ax=["V","H","A"].indexOf(axis),target=c.targets[ax],base=c.rpm/60,
 seed=hash(c.id+"|"+axis+"|"+equip),phases=Array.from({length:6},(_,i)=>2*Math.PI*((((seed+i*2654435761)>>>0)%16384)/16384));
 const harmonics=[base,base*2,base*3,base*4,146.5,251.5],weights=[...c.mix[ax],.035,.065,.035],norm=Math.hypot(...weights);
 const x=new Float64Array(N);for(let n=0;n<N;n++){let y=0;for(let i=0;i<harmonics.length;i++)y+=Math.SQRT2*target*weights[i]/norm*Math.sin(2*Math.PI*harmonics[i]*n/FS+phases[i]);x[n]=y;}
 const spectrum=fft(x);let sum=0;for(let k=Math.ceil(10/DF);k<=Math.floor(1000/DF);k++)sum+=spectrum[k]**2;
 return {wave:x,spectrum,rms:Math.sqrt(sum),rpm:c.rpm,axis,caseId:c.id,equip};
}
const $=id=>document.getElementById(id);
const html=s=>String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
class Sim {
 constructor(){
  this.m=cases[0];this.axis="V";this.equip="SIM-01";this.mode="fft";this.range=200;this.acq={};this.cursor=null;this.grades={};this.answer=null;this.feedback=null;
  try{const a=JSON.parse(localStorage.getItem("sp-mvp-training-scores")||"{}");for(const c of cases)if(Number.isFinite(a[c.id]))this.grades[c.id]=Math.min(100,Math.max(0,a[c.id]));}catch(_){}
  this.renderMissions();this.bind();this.render();
 }
 bind(){
  $("mission-list").addEventListener("click",e=>{const b=e.target.closest("[data-mission]");if(b)this.select(b.dataset.mission);});
  $("lab-component").addEventListener("change",e=>this.select(e.target.value));
  $("lab-equipment").addEventListener("change",e=>{this.equip=e.target.value;this.reset();});
  $("axis-select").addEventListener("click",e=>{let b=e.target.closest("[data-axis]");if(b){this.axis=b.dataset.axis;this.cursor=null;this.render(false);}});
  $("acquire").onclick=()=>{this.acq[this.axis]=signal(this.m,this.axis,this.equip);this.cursor=null;this.feedback=null;this.render(true);};
  $("reset-mission").onclick=()=>this.reset();
  $("view-fft").onclick=()=>{this.mode="fft";this.cursor=null;this.renderPlot();};
  $("view-wave").onclick=()=>{this.mode="wave";this.cursor=null;this.renderPlot();};
  $("plot-range").onchange=e=>{this.range=Number(e.target.value);this.cursor=null;this.renderPlot();};
  const c=$("signal-canvas");
  c.addEventListener("pointermove",e=>{if(!this.acq[this.axis])return;const r=c.getBoundingClientRect();this.cursor=this.cursorFromX(e.clientX-r.left);this.drawChart();});
  c.addEventListener("pointerdown",e=>{if(!this.acq[this.axis])return;const r=c.getBoundingClientRect();this.cursor=this.cursorFromX(e.clientX-r.left);this.drawChart();});
  c.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight"].includes(e.key)||!this.acq[this.axis])return;e.preventDefault();const max=this.mode==="fft"?Math.floor(this.range/DF):Math.floor(FS*T);this.cursor=Math.max(0,Math.min(max,(this.cursor??0)+(e.key==="ArrowRight"?1:-1)));this.drawChart();});
  this.ro=new ResizeObserver(()=>this.drawChart());this.ro.observe(c);
  $("answer-content").addEventListener("click",e=>{if(e.target.id==="evaluate")this.evaluate();});
 }
 select(id){const c=cases.find(m=>m.id===id);if(c&&c!==this.m){this.m=c;this.reset();}else if(c){this.render();}}
 selectByComponent(name){
  const needle=name.toLowerCase();let c=cases.find(x=>needle.includes(x.component.toLowerCase()));
  if(!c)c=cases.find(x=>needle.includes("propel")&&x.id==="m1"||needle.includes("swing")&&x.id==="m2"||needle.includes("chopper")&&x.id==="m3");
  if(c){this.select(c.id);return true;}return false;
 }
 reset(){this.acq={};this.axis="V";this.cursor=null;this.feedback=null;this.render(true);}
 renderMissions(){
  $("mission-list").innerHTML=cases.map((c,i)=>`<button class="mission ${this.m===c?"selected":""}" type="button" data-mission="${c.id}"><small>Misión ${i+1} · ${html(c.component)}</small><strong>${html(c.title)}</strong></button>`).join("");
  $("lab-component").innerHTML=cases.map(c=>`<option value="${c.id}" ${c===this.m?"selected":""}>${html(c.component)}</option>`).join("");
 }
 render(rebuild=true){
  this.renderMissions();
  $("total-score").textContent=Object.values(this.grades).reduce((a,b)=>a+b,0)+" pts";
  const s=this.acq[this.axis];$("sim-rpm").textContent=this.m.rpm.toLocaleString("es-CL");$("sim-1x").textContent=D.fmt(this.m.rpm/60)+" Hz";
  $("sim-rms").textContent=s?D.fmt(s.rms)+" mm/s":"—";
  const vals=["V","H","A"].map(a=>this.acq[a]?.rms??null);
  const max=D.maxRms(vals),state=D.classify(max);
  $("sim-status").innerHTML='<span class="lab-signal" role="img" aria-label="'+D.states[state].label+'">'+["red","yellow","green"].map(col=>'<i class="light '+col+(state===col?" on":"")+'"></i>').join("")+'</span><span class="lab-status-label status-'+state+'">'+D.states[state].label+'</span>';$("sim-status").className="lab-status";
  document.querySelectorAll("#axis-select button").forEach(b=>{b.classList.toggle("selected",b.dataset.axis===this.axis);b.setAttribute("aria-pressed",b.dataset.axis===this.axis)});
  $("axis-results").innerHTML=["V","H","A"].map(a=>{let n=this.acq[a]?.rms??null,st=D.classify(n);return `<div class="axis-result"><span>${{V:"Vertical (V)",H:"Horizontal (H)",A:"Axial (A)"}[a]}</span><strong class="status-${st}"><i class="dot ${st}"></i>${n===null?"—":D.fmt(n)}</strong><small>${n===null?"Sin adquirir":"mm/s RMS"}</small></div>`}).join("");
  $("lab-progress").textContent=Object.keys(this.acq).length+"/3 ejes";
  if(rebuild)this.renderAnswer();
  this.renderPlot();
 }
 renderAnswer(){
  if(Object.keys(this.acq).length<3){$("answer-content").innerHTML='<p class="answer-note">Selecciona V, H y A y adquiere cada lectura. El semáforo del componente se calculará al concluir las tres mediciones.</p><button type="button" class="btn primary" disabled>Evaluar la misión</button>';return;}
  $("answer-content").innerHTML=`
    <div class="answer-title">${html(this.m.prompt)}</div>
    ${this.m.options.map((o,i)=>`<label class="answer-option"><input name="hypothesis" type="radio" value="${i}"><span>${html(o)}</span></label>`).join("")}
    <div class="answer-title">Evidencia complementaria (selecciona las comprobaciones)</div>
    <label class="answer-option"><input type="checkbox" value="phase" name="evidence"><span>Medición de fase y dirección, cuando sea pertinente.</span></label>
    <label class="answer-option"><input type="checkbox" value="conditions" name="evidence"><span>Comparar tendencias, RPM, carga y repetibilidad de la adquisición.</span></label>
    <label class="answer-option"><input type="checkbox" value="skip" name="evidence"><span>Prescindir de verificaciones porque el RMS define por sí solo la falla.</span></label>
    <label class="answer-title" for="lab-notes">Observaciones del analista (opcional)</label><textarea id="lab-notes" placeholder="Registra tu hipótesis, evidencia y limitaciones…"></textarea>
    <div class="answer-action"><button type="button" class="btn primary" id="evaluate">Evaluar análisis</button><span class="answer-note">La puntuación evalúa la evidencia seleccionada, no la exactitud del texto libre.</span></div><div id="lab-feedback" aria-live="polite"></div>`;
 }
 evaluate(){
  const chosen=document.querySelector('input[name="hypothesis"]:checked');
  if(!chosen){$("lab-feedback").innerHTML='<div class="feedback warn">Selecciona una hipótesis antes de evaluar.</div>';return;}
  const evidence=[...document.querySelectorAll('input[name="evidence"]:checked')].map(e=>e.value);
  const correct=Number(chosen.value)===this.m.correct;
  let score=30+(correct?40:0)+(evidence.includes("phase")?15:0)+(evidence.includes("conditions")?15:0)-(evidence.includes("skip")?25:0);
  score=Math.max(0,Math.min(100,score));this.grades[this.m.id]=Math.max(this.grades[this.m.id]||0,score);
  try{localStorage.setItem("sp-mvp-training-scores",JSON.stringify(this.grades));}catch(_){}
  $("total-score").textContent=Object.values(this.grades).reduce((a,b)=>a+b,0)+" pts";
  $("lab-feedback").innerHTML=`<div class="feedback ${correct&&!evidence.includes("skip")?"ok":"warn"}"><strong>${score}/100 puntos · ${correct?"Hipótesis bien fundamentada":"Revisa la interpretación"}</strong><p>${html(this.m.feedback)}</p><p>Adquisición: 30 · hipótesis: ${correct?40:0} · evidencia: ${evidence.includes("phase")?15:0}+${evidence.includes("conditions")?15:0}${evidence.includes("skip")?" · penalización −25":""}.</p><p>Este resultado es educativo; no autoriza intervenciones en terreno.</p></div>`;
 }
 renderPlot(){
  $("view-fft").classList.toggle("selected",this.mode==="fft");$("view-wave").classList.toggle("selected",this.mode==="wave");$("plot-range").disabled=this.mode==="wave";
  $("plot-empty").hidden=!!this.acq[this.axis];this.drawChart();
 }
 cursorFromX(x){const c=$("signal-canvas"),w=c.clientWidth,frac=Math.max(0,Math.min(1,(x-46)/Math.max(1,w-62)));return Math.round(frac*(this.mode==="fft"?this.range/DF:FS*T));}
 drawChart(){
  const cv=$("signal-canvas"),w=cv.clientWidth,h=cv.clientHeight;if(w<20||h<20)return;let dpr=Math.min(devicePixelRatio||1,2);
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);const g=cv.getContext("2d");g.scale(dpr,dpr);g.clearRect(0,0,w,h);
  const x0=46,y0=18,pw=w-x0-16,ph=h-y0-33;
  const s=this.acq[this.axis],wave=this.mode==="wave",limit=wave?Math.floor(FS*T):Math.floor(this.range/DF);
  const arr=s?(wave?s.wave:s.spectrum):null;
  const max=arr?Math.max(.5,...arr.slice(0,limit+1).map(v=>Math.abs(v))):5;
  const yMax=Math.ceil(max*1.18*2)/2,yMin=wave?-yMax:0;
  const xp=i=>x0+i/limit*pw,yp=y=>y0+(yMax-y)/(yMax-yMin)*ph;
  g.font="10px system-ui";g.textAlign="right";g.fillStyle="#8aa8b7";g.strokeStyle="#29404d";g.lineWidth=1;
  for(let i=0;i<=4;i++){const v=yMin+(yMax-yMin)*i/4,y=yp(v);g.beginPath();g.moveTo(x0,y);g.lineTo(x0+pw,y);g.stroke();g.fillText(v.toFixed(1),x0-6,y+3);}
  g.textAlign="center";for(let i=0;i<=5;i++){let xx=x0+pw*i/5;g.beginPath();g.moveTo(xx,y0);g.lineTo(xx,y0+ph);g.stroke();g.fillText(wave?Math.round(T*1000*i/5):Math.round(this.range*i/5),xx,y0+ph+15);}
  g.textAlign="right";g.fillText(wave?"ms":"Hz",w-4,h-3);g.textAlign="left";g.fillText(wave?"mm/s":"mm/s RMS",3,12);
  if(!s){$("cursor-readout").textContent="Cursor: —";return;}
  if(!wave){g.setLineDash([3,3]);g.strokeStyle="#4f8093";g.fillStyle="#a5cee0";g.font="10px system-ui";for(let i=1;i<=Math.min(10,Math.floor(this.range/(s.rpm/60)));i++){let xx=xp(i*s.rpm/60/DF);g.beginPath();g.moveTo(xx,y0);g.lineTo(xx,y0+ph);g.stroke();if(i<=5){g.textAlign="center";g.fillText(i+"X",xx,y0-3);}}g.setLineDash([]);}
  g.strokeStyle="#68e3d1";g.lineWidth=wave?1.4:1.2;g.beginPath();
  if(wave){for(let i=0;i<=limit;i++)i?g.lineTo(xp(i),yp(arr[i])):g.moveTo(xp(i),yp(arr[i]));}
  else {for(let i=1;i<=limit;i++){g.moveTo(xp(i),yp(0));g.lineTo(xp(i),yp(arr[i]));}}
  g.stroke();
  if(this.cursor===null){let pk=0;if(!wave)for(let i=20;i<=limit;i++)if(arr[i]>arr[pk])pk=i;this.cursor=pk;}
  const c=Math.min(limit,Math.max(0,this.cursor)),xx=xp(c);g.strokeStyle="#f5a34e";g.lineWidth=1.4;g.beginPath();g.moveTo(xx,y0);g.lineTo(xx,y0+ph);g.stroke();g.fillStyle="#f5a34e";g.beginPath();g.arc(xx,yp(arr[c]),3.3,0,Math.PI*2);g.fill();
  $("cursor-readout").textContent=wave?`Cursor: ${(1000*c/FS).toFixed(2).replace(".",",")} ms · amplitud ${arr[c].toFixed(2).replace(".",",")} mm/s`:`Cursor: ${(c*DF).toFixed(1).replace(".",",")} Hz · ${arr[c].toFixed(3).replace(".",",")} mm/s RMS · ${(c*DF/(s.rpm/60)).toFixed(2).replace(".",",")}X`;
 }
}
window.SPSim={Sim,cases,fft,signal,FS,N,DF};
})();
