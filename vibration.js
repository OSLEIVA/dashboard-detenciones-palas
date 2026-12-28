/* Motor matemático sin DOM. Velocidad en mm/s instantáneos, aceleración en g.
   FFT unilateral RMS (rectangular); análisis de envolvente de aceleración
   mediante banda analítica 1.5–3.5 kHz y remoción de media. */
(() => {
"use strict";
const FS=8192,N=8192,DF=FS/N,G=9.80665,AX=["V","H","A"],TAU=2*Math.PI;
const catalog=window.SPCases,cache=new Map();
function hash(s){let a=2166136261;for(let i=0;i<s.length;i++){a^=s.charCodeAt(i);a=Math.imul(a,16777619)}return a>>>0;}
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}}
function complexFFT(re,im,inverse=false){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){let bit=n>>1;while(j&bit){j^=bit;bit>>=1;}j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
 for(let len=2;len<=n;len<<=1){let a=(inverse?1:-1)*TAU/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let ar=1,ai=0;for(let k=0;k<len/2;k++){let j=i+k,l=j+len/2,tr=re[l]*ar-im[l]*ai,ti=re[l]*ai+im[l]*ar;re[l]=re[j]-tr;im[l]=im[j]-ti;re[j]+=tr;im[j]+=ti;let t=ar*wr-ai*wi;ai=ai*wr+ar*wi;ar=t;}}}
 if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}
 return {re,im};
}
function transform(x){return complexFFT(Float64Array.from(x),new Float64Array(x.length));}
function rmsSpectrum(re,im){let n=re.length, a=new Float64Array(n/2+1);for(let k=0;k<a.length;k++)a[k]=Math.hypot(re[k],im[k])*(k===0||k===n/2?1:Math.SQRT2)/n;return a;}
function fft(x){let {re,im}=transform(x);return rmsSpectrum(re,im);}
function bandRms(s,lo=10,hi=1000,df=DF){let sum=0;for(let k=Math.ceil(lo/df);k<=Math.min(s.length-1,Math.floor(hi/df));k++)sum+=s[k]**2;return Math.sqrt(sum);}
function timeRms(x){return Math.sqrt(x.reduce((a,b)=>a+b*b,0)/x.length);}
function bearingFrequencies(rpm,b=catalog.bearing){let f=rpm/60,q=b.d/b.D*Math.cos(b.angle*Math.PI/180);return {BPFO:b.n/2*f*(1-q),BPFI:b.n/2*f*(1+q),BSF:b.D/(2*b.d)*f*(1-q*q),FTF:f/2*(1-q)};}
function operating(c,day,equip){
 const i=Math.max(0,Math.min(11,day|0)),p=i/11,load=c.profile==="load"?[38,52,70,88,50,94,64,98,42,80,60,95][i]:[65,67,66,69,64,68,66,67,65,69,66,67][i];
 let rpm=c.profile==="speed"?1200+i*100:c.rpm;
 // Variación entre equipos solo en amplitud — sin vínculo con flota real.
 const fleetIndex=Math.max(0,Math.min(4,(Number(equip.slice(-2))||1)-1));
 const fleetScale=(0.86+((hash(equip+c.id)%29)/100))*[.48,.78,1.3,.61,1.12][fleetIndex];
 const scale={stable:0.8+0.04*Math.sin(i*2),progressive:.27+1.35*p*p,abrupt:i<6?.25:1.48,intermittent:[.3,.35,1.25,.55,.4,1.6,.42,.55,1.45,.5,.35,1.5][i],load:.2+load/100*1.35,recovery:i<8?.3+1.5*(i/7):.24,speed:1}[c.profile]??1;
 return {i,rpm,load,scale:scale*fleetScale,day:catalog.days[i]};
}
function recipe(c,op,axis){
 let f=op.rpm/60,w=c.mix[AX.indexOf(axis)]??1,s=op.scale*w, bf=bearingFrequencies(op.rpm),gmf=(c.teeth||20)*f,blade=(c.blades||8)*f,tones=[];
 const add=(freq,rms,phase)=>{if(freq>0&&freq<FS/2&&rms>0)tones.push({freq,rms,phase});};
 // Baseline independent from the fault scaling.
 add(f,.44*w);add(2*f,.09*w);add(3*f,.04*w);add(173,.025);add(257,.021);
 const mesh=(level,mod,sideCount=1)=>{add(gmf,level*s,0);add(2*gmf,.25*level*s,0);for(let k=1;k<=sideCount;k++){add(gmf-k*f,level*mod*s/k,0);add(gmf+k*f,level*mod*s/k,0);}};
 // A sum of symmetric sidebands in carrier band produces a periodic impact-like
 // AM resonant packet. Same signal provides velocity, acceleration and envelope.
 const bearing=(key,strength,side=0)=>{
  const fd=bf[key],carrier=2500,amp=.10*strength*s;
  add(carrier,amp,0);
  for(let k=1;k<=Math.min(5,Math.floor(850/fd));k++){
   const a=amp*.42*Math.exp(-.21*(k-1));
   add(carrier-k*fd,a,0);add(carrier+k*fd,a,0);
   if(side>0){const spacing=key==="BSF"?bf.FTF:f;for(const sign of [-1,1]){add(carrier+sign*k*fd-spacing,a*side,0);add(carrier+sign*k*fd+spacing,a*side,0);}}
  }
  add(fd,.25*strength*s);add(2*fd,.12*strength*s);
 };
 switch(c.recipe){
 case "normal":add(f,.55*s);break;
 case "imbalance":add(f,3.1*s);add(2*f,.15*s);break;
 case "angular":add(f,2.4*s);add(2*f,1.9*s);add(3*f,.3*s);break;
 case "parallel":add(f,1.1*s);add(2*f,3.2*s);add(3*f,1.4*s);break;
 case "loose":for(let k=1;k<=7;k++)add(k*f,3.1*s/k,0);add(f/2,.68*s,0);break;
 case "electric":add(2*c.line,2.8*s);add(2*c.line-f,.26*s);add(2*c.line+f,.26*s);break;
 case "bpfo":bearing("BPFO",3);break;
 case "bpfi":bearing("BPFI",3,.38);break;
 case "bsf":bearing("BSF",2.5,.4);break;
 case "ftf":bearing("FTF",2.8);break;
 case "meshNormal":mesh(.75,.06);break;
 case "meshSide":mesh(2.4,.42,2);break;
 case "tooth":mesh(2.8,.65,5);add(f,1.2*s);break;
 case "combined":mesh(2.3,.33,2);bearing("BPFO",2.4);break;
 case "meshLoose":mesh(2.2,.42,3);for(let k=1;k<=6;k++)add(f*k,2.0*s/k,0);break;
 case "blade":add(blade,2.6*s);add(blade*2,.8*s);add(blade-f,.33*s);add(blade+f,.33*s);break;
 case "resonance":add(f,(.48+5.2*Math.exp(-(((f-c.natural)/2.7)**2)))*w);break;
 case "fanBearing":add(f,2.8*s);bearing("BPFO",2.5);break;
 }
 return {tones,bf,gmf,blade};
}
function envelope(acc){
 const {re,im}=transform(acc);
 for(let k=0;k<N;k++){const keep=k>=1500/DF&&k<=3500/DF;if(keep){re[k]*=2;im[k]*=2;}else{re[k]=im[k]=0;}}
 complexFFT(re,im,true);const env=new Float64Array(N);let mean=0;for(let i=0;i<N;i++){env[i]=Math.hypot(re[i],im[i]);mean+=env[i]/N;}for(let i=0;i<N;i++)env[i]-=mean;
 return {wave:env,spectrum:fft(env)};
}
function signal(c,axis,equip="Pala 01",day=11,full=true){
 const op=operating(c,day,equip),{tones,bf,gmf,blade}=recipe(c,op,axis),rand=rng(hash(c.id+"|"+axis+"|"+equip)),v=new Float64Array(N),acc=full?new Float64Array(N):null;
 for(const t of tones){let phi=t.phase??TAU*rand(),w=TAU*t.freq/FS,sw=Math.sin(w),cw=Math.cos(w),si=Math.sin(phi),co=Math.cos(phi),av=Math.SQRT2*t.rms,aa=av*TAU*t.freq/(1000*G);
  for(let i=0;i<N;i++){v[i]+=av*si;if(acc)acc[i]+=aa*co;const ns=si*cw+co*sw;co=co*cw-si*sw;si=ns;}
 }
 // Faint reproducible narrowband noise, with derivative consistent with velocity.
 for(let j=0;j<6;j++){const freq=310+83*j,phi=TAU*rand(),amp=.018*(.5+rand()),w=TAU*freq/FS;
  for(let i=0;i<N;i++){let a=w*i+phi;v[i]+=amp*Math.sin(a);if(acc)acc[i]+=amp*TAU*freq/(1000*G)*Math.cos(a);}
 }
 const spectrum=fft(v),rms=bandRms(spectrum),result={...op,axis,equip,caseId:c.id,rms,bf,gmf,blade};
 if(full){result.wave=v;result.spectrum=spectrum;result.acc=acc;result.accSpectrum=fft(acc);result.accRms=timeRms(acc);result.env=envelope(acc);}
 return result;
}
function summary(c,axis,equip,day){const k=[c.id,axis,equip,day].join("|");if(!cache.has(k)){if(cache.size>=1800)cache.clear();cache.set(k,signal(c,axis,equip,day,false));}return cache.get(k);}
window.SPVibration=Object.freeze({FS,N,DF,AX,fft,complexFFT,bandRms,timeRms,bearingFrequencies,operating,recipe,signal,summary});
})();
