/* Presentación interactiva — motor y repositorio independientes en vibration.js y cases.js. */
(() => {
"use strict";
const C=window.SPCases,E=window.SPVibration,D=window.SPData,$=id=>document.getElementById(id),fmt=(n,d=2)=>n.toLocaleString("es-CL",{minimumFractionDigits:d,maximumFractionDigits:d});
const esc=s=>String(s).replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const opts=a=>a.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join("");
const colors=["#62c8ea","#f3a04d","#9cde9e"];
const modes={fft:{label:"mm/s RMS por bin",unit:"mm/s RMS",ranges:[200,500,1000],range:1000},acc:{label:"g RMS por bin",unit:"g RMS",ranges:[500,1000,2000,4000],range:4000},env:{label:"g RMS por bin",unit:"g RMS",ranges:[200,500,1000],range:500},wave:{label:"mm/s instantáneos",unit:"mm/s (pico)",ranges:[100,250,500,1000],range:250}};
class Sim {
 constructor(){
  this.m=C.cases[0];this.axis="V";this.equip=D.fleet[0];this.mode="learn";this.plot="fft";this.range=1000;this.unit="hz";this.day=11;this.baselineDay=0;this.compare=false;this.cursor=null;this.hint=false;this.revealed=false;this.group="all";this.level="all";
  $("case-group").innerHTML=opts([["all","Todos"],...C.groups.map(g=>[g,g])]);$("lab-equipment").innerHTML=opts(D.fleet.map(x=>[x,x]));$("baseline-day").innerHTML=opts(C.days.map((d,i)=>[i,"Día "+d]));this.bind();this.setRanges();this.render();
 }
 filtered(){return C.cases.filter(c=>(this.group==="all"||c.group===this.group)&&(this.level==="all"||c.level===this.level));}
 labelCase(c){return this.mode==="learn"?c.title:"Caso "+String(C.cases.indexOf(c)+1).padStart(2,"0")+" · "+c.group;}
 bind(){
  $("mode-select").onclick=e=>{const b=e.target.closest("[data-mode]");if(!b)return;this.mode=b.dataset.mode;this.hint=this.revealed=false;this.render(false);};
  $("case-group").onchange=e=>{this.group=e.target.value;this.chooseFiltered();};
  $("case-level").onchange=e=>{this.level=e.target.value;this.chooseFiltered();};
  $("lab-component").onchange=e=>this.select(e.target.value);
  $("lab-equipment").onchange=e=>{this.equip=e.target.value;this.invalidate();this.render();};
  $("next-case").onclick=()=>{let a=this.filtered(),i=a.indexOf(this.m);if(a.length)this.select(a[(i+1)%a.length].id);};
  $("axis-select").onclick=e=>{let b=e.target.closest("[data-axis]");if(!b)return;this.axis=b.dataset.axis;this.invalidate();this.render();};
  $("day-select").oninput=e=>{this.day=+e.target.value;this.invalidate();this.render();};
  $("plot-tabs").onclick=e=>{let b=e.target.closest("[data-plot]");if(!b)return;this.plot=b.dataset.plot;this.cursor=null;this.setRanges();this.renderPlot();};
  $("plot-range").onchange=e=>{this.range=+e.target.value;this.cursor=null;this.renderPlot();};
  $("frequency-unit").onchange=e=>{this.unit=e.target.value;this.renderPlot();};
  $("baseline-toggle").onchange=e=>{this.compare=e.target.checked;this.renderPlot();this.drawTrend();};
  $("baseline-day").onchange=e=>{this.baselineDay=+e.target.value;this.renderPlot();this.drawTrend();};
  $("show-hint").onclick=()=>{this.hint=!this.hint;this.renderDiagnosis();};
  $("reveal-diagnosis").onclick=()=>{this.revealed=true;this.renderDiagnosis();};
  $("peak-picker").onclick=e=>{let b=e.target.closest("[data-bin]");if(b){this.cursor=+b.dataset.bin;this.drawChart();}};
  let cv=$("signal-canvas"),tc=$("trend-canvas");
  const point=e=>{if(!this.current)return;let r=cv.getBoundingClientRect();this.cursor=this.cursorFromX(e.clientX-r.left);this.drawChart();};
  cv.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||e.buttons)point(e);});cv.addEventListener("pointerdown",point);
  cv.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight"].includes(e.key))return;e.preventDefault();this.cursor=Math.max(0,Math.min(this.limit(),(this.cursor??0)+(e.key==="ArrowRight"?1:-1)));this.drawChart();});
  const trendPick=e=>{let r=tc.getBoundingClientRect();this.day=Math.round(Math.max(0,Math.min(1,(e.clientX-r.left-46)/Math.max(1,r.width-62)))*11);this.invalidate();this.render();};
  tc.addEventListener("pointerdown",trendPick);tc.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight"].includes(e.key))return;e.preventDefault();this.day=Math.max(0,Math.min(11,this.day+(e.key==="ArrowRight"?1:-1)));this.invalidate();this.render();});
  if(typeof ResizeObserver==="function"){this.ro=new ResizeObserver(()=>{this.drawChart();this.drawTrend();});this.ro.observe(cv);this.ro.observe(tc);}
 }
 chooseFiltered(){const a=this.filtered();if(!a.includes(this.m)){if(a.length)this.select(a[0].id);else{this.level="all";$("case-level").value="all";this.chooseFiltered();}}else this.render();}
 invalidate(){this.current=null;this.reference=null;this.cursor=null;}
 select(id,equipment){let c=C.cases.find(x=>x.id===id);if(!c)return;this.m=c;if(equipment&&D.fleet.includes(equipment))this.equip=equipment;this.axis="V";this.day=11;this.hint=this.revealed=false;this.invalidate();if(!this.filtered().includes(c)){this.group=c.group;this.level="all";}this.render();}
 selectByComponent(name,equipment,id){if(id){let c=D.caseFor(equipment,id);if(c){this.select(c.id,equipment);return true;}}return false;}
 setRanges(){const m=modes[this.plot];this.range=m.range;$("plot-range").innerHTML=opts(m.ranges.map(x=>[x,this.plot==="wave"?x+" ms":"0–"+x+" Hz"]));$("plot-range").value=String(this.range);}
 render(){
  const a=this.filtered();$("case-group").value=this.group;$("case-level").value=this.level;$("lab-equipment").value=this.equip;$("lab-component").innerHTML=opts(a.map(c=>[c.id,this.labelCase(c)]));$("lab-component").value=this.m.id;
  $("case-count").textContent=a.length+" de "+C.cases.length+" casos · "+this.m.level;
  document.querySelectorAll("#mode-select button").forEach(b=>{b.classList.toggle("selected",b.dataset.mode===this.mode);b.setAttribute("aria-pressed",b.dataset.mode===this.mode);});
  $("case-heading").textContent=this.labelCase(this.m);$("case-subtitle").textContent=this.equip+" · "+this.m.group+" · eje "+this.axis;
  $("case-difficulty").textContent=this.m.level;$("day-select").value=String(this.day);$("day-label").textContent="Día "+C.days[this.day]+" · "+(this.day+1)+"/12";$("baseline-day").value=String(this.baselineDay);
  document.querySelectorAll("#axis-select button").forEach(b=>{b.classList.toggle("selected",b.dataset.axis===this.axis);b.setAttribute("aria-pressed",b.dataset.axis===this.axis);});
  this.getSignal();let s=this.current;
  const vals=E.AX.map(ax=>E.summary(this.m,ax,this.equip,this.day).rms),state=D.classify(Math.max(...vals));
  $("sim-rpm").textContent=fmt(s.rpm,0);$("sim-1x").textContent=fmt(s.rpm/60,1)+" Hz";$("sim-rms").textContent=fmt(s.rms)+" mm/s";$("sim-acc").textContent=fmt(s.accRms,3)+" g RMS";$("sim-load").textContent=s.load+" %";$("sim-status").textContent=D.states[state].label;$("sim-status").className="status-"+state;
  $("axis-results").innerHTML=E.AX.map((ax,i)=>'<div class="axis-result '+(this.axis===ax?"current":"")+'"><span>'+["Vertical (V)","Horizontal (H)","Axial (A)"][i]+'</span><strong class="status-'+D.classify(vals[i])+'"><i class="dot '+D.classify(vals[i])+'"></i>'+fmt(vals[i])+'</strong><small>mm/s RMS</small></div>').join("");
  this.renderDiagnosis();this.renderTech();this.renderPlot();this.drawTrend();
 }
 getSignal(){if(!this.current)this.current=E.signal(this.m,this.axis,this.equip,this.day);return this.current;}
 getReference(){const k=[this.m.id,this.axis,this.equip,this.baselineDay].join("|");if(this.compare&&this.referenceKey!==k||this.compare&&!this.reference){this.reference=E.signal(this.m,this.axis,this.equip,this.baselineDay);this.referenceKey=k;}return this.compare?this.reference:null;}
 renderDiagnosis(){let c=this.m,show=this.mode==="learn"||this.revealed;$("show-hint").hidden=this.mode==="learn";$("reveal-diagnosis").hidden=show;
  let out=this.hint&&this.mode==="challenge"?'<div class="feedback"><strong>Pista</strong><p>'+esc(c.hint)+'</p></div>':"";
  if(show)out+='<h3>'+esc(c.title)+'</h3><div class="diagnosis-grid"><div><h4>Evidencia</h4><p>'+esc(c.evidence)+'</p></div><div><h4>Causas alternativas</h4><p>'+esc(c.alternatives)+'</p></div><div><h4>Comprobaciones necesarias</h4><p>'+esc(c.checks)+'</p></div></div><p class="caution">Hipótesis didáctica, no diagnóstico confirmado ni instrucción de intervención real. Los rangos de color 3/7 mm/s son criterios del ejercicio, no límites universales.</p>';
  else out+='<p class="answer-note">Compara los tres ejes, frecuencia de giro, espectros y tendencia antes de revelar la hipótesis del caso. No se solicita ni guarda una respuesta.</p>';
  $("diagnosis-content").innerHTML=out;
 }
 renderTech(){let c=this.m,s=this.current,b=C.bearing,f=s.bf,items=[["RPM",fmt(s.rpm,0)],["1×",fmt(s.rpm/60)+" Hz"],["Geometría rodamiento ficticio",b.n+" elementos · d "+b.d+" mm · D "+b.D+" mm · α "+b.angle+"°"],["Frecuencias teóricas",Object.entries(f).map(([k,v])=>k+" "+fmt(v)+" Hz").join(" · ")]];
  if(c.teeth)items.push(["Engranaje ficticio",c.teeth+" dientes · GMF "+fmt(s.gmf)+" Hz"]);if(c.blades)items.push(["Impulsor ficticio",c.blades+" álabes · BPF "+fmt(s.blade)+" Hz"]);if(c.line)items.push(["Alimentación ficticia",c.line+" Hz"]);
  $("technical-content").innerHTML='<dl>'+items.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join("")+'</dl><p>Geometría sin especificación de fabricante, rodamiento ideal con pista externa estacionaria y sin deslizamiento. BPFO = n·fr/2·(1−d/D·cos α), BPFI = n·fr/2·(1+d/D·cos α), BSF = D·fr/(2d)·[1−(d/D·cos α)²], FTF = fr/2·(1−d/D·cos α). La envolvente utiliza una portadora sintética modulada; no reproduce la respuesta de una estructura real.</p><h4>Referencias revisadas</h4><ul>'+C.sources.map(([t,url])=>'<li><a href="'+url+'" target="_blank" rel="noopener noreferrer">'+esc(t)+'</a></li>').join("")+'</ul>';
 }
 limit(){return this.plot==="wave"?Math.min(E.N-1,Math.floor(this.range/1000*E.FS)):Math.min(E.N/2,Math.floor(this.range/E.DF));}
 series(s){return this.plot==="wave"?s.wave:this.plot==="fft"?s.spectrum:this.plot==="acc"?s.accSpectrum:s.env.spectrum;}
 cursorFromX(x){let w=$("signal-canvas").clientWidth;return Math.round(Math.max(0,Math.min(1,(x-46)/Math.max(1,w-62)))*this.limit());}
 renderPlot(){document.querySelectorAll("#plot-tabs button").forEach(b=>{b.classList.toggle("selected",b.dataset.plot===this.plot);b.setAttribute("aria-pressed",b.dataset.plot===this.plot);});$("frequency-unit").disabled=this.plot==="wave";$("baseline-day").disabled=!this.compare;$("trace-legend").innerHTML='<span>Actual · día '+C.days[this.day]+'</span>'+(this.compare?'<span class="reference-trace">Referencia · día '+C.days[this.baselineDay]+'</span>':"");this.drawChart();this.renderPeaks();}
 canvas(id){let cv=$(id),w=cv.clientWidth,h=cv.clientHeight;if(w<30||h<40)return null;let d=Math.min(devicePixelRatio||1,2);if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d);}let g=cv.getContext("2d");g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return {g,w,h,x0:46,y0:25,pw:w-62,ph:h-63};}
 grid(o,min,max,xFormat,yLabel){const {g,w,h,x0,y0,pw,ph}=o,yp=v=>y0+(max-v)/(max-min)*ph;
  g.font="11px system-ui";g.strokeStyle="#29404d";g.fillStyle="#a0b7c6";g.lineWidth=1;g.textAlign="right";
  for(let i=0;i<=4;i++){let v=min+(max-min)*i/4,y=yp(v);g.beginPath();g.moveTo(x0,y);g.lineTo(x0+pw,y);g.stroke();g.fillText(fmt(v,max<1?2:1),x0-5,y+4);}
  g.textAlign="center";for(let i=0;i<=4;i++){let x=x0+pw*i/4;g.beginPath();g.moveTo(x,y0);g.lineTo(x,y0+ph);g.stroke();g.fillText(xFormat(i/4),x,y0+ph+17);}
  g.textAlign="left";g.fillText(yLabel,4,13);return yp;
 }
 drawChart(){
  if(!this.current)return;let o=this.canvas("signal-canvas");if(!o)return;let {g,w,h,x0,y0,pw,ph}=o,s=this.current,ref=this.getReference(),arr=this.series(s),other=ref?this.series(ref):null,limit=this.limit(),wave=this.plot==="wave",max=.001;
  for(let i=0;i<=limit;i++)max=Math.max(max,Math.abs(arr[i]),other?Math.abs(other[i]):0);
  const ymax=max*1.18,ymin=wave?-ymax:0,xp=i=>x0+pw*i/limit,fx=f=>this.unit==="cpm"?fmt(f*60,0):this.unit==="order"?fmt(f/(s.rpm/60),1):fmt(f,0),yp=this.grid(o,ymin,ymax,t=>wave?fmt(t*this.range,0):fx(t*this.range),modes[this.plot].label);
  g.textAlign="right";g.fillStyle="#a0b7c6";g.fillText(wave?"ms":this.unit==="cpm"?"CPM":this.unit==="order"?"órdenes (actual)":"Hz",w-3,h-5);
  if(!wave){g.setLineDash([3,4]);g.strokeStyle="#506d7e";g.fillStyle="#b6c8d2";g.font="10px system-ui";g.textAlign="center";for(let n=1;n<=Math.min(5,Math.floor(this.range/(s.rpm/60)));n++){let x=xp(n*s.rpm/60/E.DF);g.beginPath();g.moveTo(x,y0);g.lineTo(x,y0+ph);g.stroke();if(n===1||pw*s.rpm/60/this.range>27)g.fillText(n+"×",x,y0-4);}g.setLineDash([]);}
  function trace(a,col){g.strokeStyle=col;g.lineWidth=wave?1.15:1.1;g.beginPath();if(wave){for(let i=0;i<=limit;i++){const x=xp(i),y=yp(a[i]);i===0?g.moveTo(x,y):g.lineTo(x,y);}}else{for(let i=1;i<=limit;i++){g.moveTo(xp(i),yp(0));g.lineTo(xp(i),yp(a[i]));}}g.stroke();}
  trace(arr,"#62e0ca");if(other)trace(other,"#f3ad60");
  if(this.cursor===null){let k=0;if(!wave)for(let i=1;i<=limit;i++)if(arr[i]>arr[k])k=i;this.cursor=k;}
  let c=Math.max(0,Math.min(limit,this.cursor)),xx=xp(c);g.strokeStyle="#f3a04d";g.lineWidth=1.3;g.beginPath();g.moveTo(xx,y0);g.lineTo(xx,y0+ph);g.stroke();g.fillStyle="#f3a04d";g.beginPath();g.arc(xx,yp(arr[c]),3,0,Math.PI*2);g.fill();
  $("cursor-readout").textContent=wave?"Cursor · "+fmt(1000*c/E.FS,2)+" ms · "+fmt(arr[c],3)+" mm/s instantáneos":"Cursor · "+fmt(c*E.DF,1)+" Hz · "+fmt(c*E.DF*60,0)+" CPM · "+fmt(c*E.DF/(s.rpm/60),2)+"× · "+fmt(arr[c],3)+" "+modes[this.plot].unit;
 }
 renderPeaks(){let a=this.series(this.current),n=this.limit();if(this.plot==="wave"){$("peak-picker").innerHTML="";return;}let peaks=[];for(let i=1;i<n;i++)if(a[i]>=a[i-1]&&a[i]>a[i+1])peaks.push(i);peaks.sort((x,y)=>a[y]-a[x]);let k=[];for(let x of peaks){if(k.every(i=>Math.abs(i-x)>3))k.push(x);if(k.length===5)break;}$("peak-picker").innerHTML='<span>Picos principales:</span>'+k.map(i=>'<button type="button" class="text-button" data-bin="'+i+'">'+fmt(i*E.DF,0)+' Hz</button>').join("");}
 drawTrend(){if(!this.current)return;let o=this.canvas("trend-canvas");if(!o)return;let {g,x0,y0,pw,ph}=o,vals=E.AX.map(ax=>C.days.map((_,i)=>E.summary(this.m,ax,this.equip,i).rms)),max=Math.max(1,...vals.flat())*1.15,yp=this.grid(o,0,max,t=>String(Math.round(t*77)),"mm/s RMS"),xp=i=>x0+pw*i/11;
  if(this.compare){g.strokeStyle="#eaab5b88";g.beginPath();g.moveTo(xp(this.baselineDay),y0);g.lineTo(xp(this.baselineDay),y0+ph);g.stroke();}
  g.fillStyle="#f3a04d19";g.fillRect(xp(this.day)-5,y0,10,ph);
  vals.forEach((a,j)=>{g.strokeStyle=colors[j];g.fillStyle=colors[j];g.lineWidth=2;g.beginPath();a.forEach((v,i)=>i===0?g.moveTo(xp(i),yp(v)):g.lineTo(xp(i),yp(v)));g.stroke();a.forEach((v,i)=>{g.beginPath();g.arc(xp(i),yp(v),i===this.day?4:2.5,0,Math.PI*2);g.fill();});});
  $("trend-caption").textContent="Día "+C.days[this.day]+" · "+vals.map((a,i)=>E.AX[i]+" "+fmt(a[this.day])+" mm/s").join(" · ")+(this.compare?" · Referencia día "+C.days[this.baselineDay]+": "+vals.map((a,i)=>E.AX[i]+" "+fmt(a[this.baselineDay])).join(" / "):"")+" · Selecciona un punto para recorrer el historial.";
 }
}
window.SPSim={Sim,cases:C.cases,fft:E.fft,signal:E.signal,FS:E.FS,N:E.N,DF:E.DF};
})();
