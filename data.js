/* Repositorio público exclusivamente sintético. Las cinco palas son entidades ficticias.
   Los datos del explorador provienen de la misma señal del laboratorio (día 77). */
(() => {
 const C=window.SPCases,V=window.SPVibration;
 const rows=[
 {id:"propel-l",group:"Blowers · Propel",name:"Blower Propel izquierdo",zone:"propel-left",kw:3},
 {id:"propel-r",group:"Blowers · Propel",name:"Blower Propel derecho",zone:"propel-right",kw:3},
 {id:"chopper-1",group:"Blowers · Choppers",name:"Blower Chopper 1",zone:"house",kw:8},
 {id:"chopper-2",group:"Blowers · Choppers",name:"Blower Chopper 2",zone:"house",kw:8},
 {id:"swing-l",group:"Blowers · Swing",name:"Blower Swing izquierdo",zone:"house",kw:6},
 {id:"swing-r",group:"Blowers · Swing",name:"Blower Swing derecho",zone:"house",kw:6},
 {id:"hoist",group:"Blowers · Hoist",name:"Blower Hoist",zone:"house",kw:10},
 {id:"crowd",group:"Blowers · Crowd",name:"Blower Crowd",zone:"house",kw:4},
 {id:"admission-room",group:"Blowers · Admisión",name:"Ventilador sala eléctrica",zone:"shell",kw:30,comparable:false},
 {id:"admission-l",group:"Blowers · Admisión",name:"Ventilador admisión izquierdo",zone:"shell",kw:15,comparable:false},
 {id:"admission-r",group:"Blowers · Admisión",name:"Ventilador admisión derecho",zone:"shell",kw:15,comparable:false},
 {id:"motor-crowd",group:"Motor eléctrico",name:"Motor Crowd",zone:"house",kw:120},
 {id:"motor-hoist",group:"Motor eléctrico",name:"Motor Hoist",zone:"house",kw:150},
 {id:"motor-swing",group:"Motor eléctrico",name:"Motor Swing",zone:"house",kw:100},
 {id:"tx-crowd",group:"Transmisión Crowd",name:"Transmisión Crowd",zone:"house",kw:null},
 {id:"tx-hoist",group:"Transmisión Hoist",name:"Transmisión Hoist",zone:"house",kw:null},
 {id:"tx-swing",group:"Transmisión Swing",name:"Transmisión Swing",zone:"house",kw:null}
 ];
 const fleet=Array.from({length:5},(_,i)=>"Pala "+String(i+1).padStart(2,"0"));
 const states={green:{label:"Bueno",color:"#44b77b",short:"Bueno"},yellow:{label:"Observación",color:"#e6bd4f",short:"Observación"},red:{label:"Cambio",color:"#e95b61",short:"Cambio"},gray:{label:"Sin evaluar",color:"#8898a8",short:"Sin evaluar"}};
 const severity={gray:0,green:1,yellow:2,red:3};
 const valid=val=>typeof val==="number"&&Number.isFinite(val)&&val>=0;
 function classify(v,threshold={low:3,high:7}){if(!valid(v))return "gray";return v<threshold.low?"green":v<=threshold.high?"yellow":"red";}
 function maxRms(values){return Array.isArray(values)&&values.length===3&&values.every(valid)?Math.max(...values):null;}
 function caseFor(equipment,id){
  const r=rows.find(x=>x.id===id), group=r?.group.startsWith("Blowers")?"Blower / ventilador":r?.group||"Motor eléctrico";
  const eligible=C.cases.filter(x=>x.group===group),i=rows.indexOf(r),p=Math.max(0,fleet.indexOf(equipment));
  return eligible[(Math.max(i,0)*2+p*3)%eligible.length];
 }
 const cache=new Map;
 function components(equipment){
  if(!fleet.includes(equipment))return [];
  if(!cache.has(equipment))cache.set(equipment,rows.map(r=>{
   const scenario=caseFor(equipment,r.id),values=V.AX.map(axis=>V.summary(scenario,axis,equipment,11).rms),max=maxRms(values);
   return {...r,values,max,status:classify(max),caseId:scenario.id,overhaul:false};
  }));
  return cache.get(equipment);
 }
 function fleetStatus(equipment){return components(equipment).reduce((a,b)=>severity[b.status]>severity[a]?b.status:a,"gray");}
 function fmt(v,digits=1){return valid(v)?v.toLocaleString("es-CL",{minimumFractionDigits:digits,maximumFractionDigits:digits}):"—";}
 function comparison(id,aName=fleet[0],bName=fleet[1]){
  const a=components(aName).find(c=>c.id===id),b=components(bName).find(c=>c.id===id);
  return a&&b&&a.comparable!==false?{a,b,delta:valid(a.max)&&valid(b.max)?b.max-a.max:null}:null;
 }
 window.SPData=Object.freeze({rows,fleet,states,classify,maxRms,components,fleetStatus,fmt,comparison,valid,caseFor});
})();
