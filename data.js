/* Semáforo de Palas | Datos privados de referencia transcritos de las imágenes aportadas.
   Sin homologación implícita con los códigos anonimizados del dashboard. */
(() => {
  const rows = [
    {id:"propel-l",group:"Propel",name:"Propel izquierdo",kw:2.24,zone:"propel-left"},
    {id:"propel-r",group:"Propel",name:"Propel derecho",kw:2.24,zone:"propel-right"},
    {id:"chopper-1",group:"Choppers",name:"Chopper 1",kw:7.46,zone:"house"},
    {id:"chopper-2",group:"Choppers",name:"Chopper 2",kw:7.46,zone:"house"},
    {id:"swing-l",group:"Swing",name:"Swing izquierdo",kw:7.46,zone:"house"},
    {id:"swing-r",group:"Swing",name:"Swing derecho",kw:7.46,zone:"house"},
    {id:"hoist",group:"Hoist",name:"Hoist",kw:11.19,zone:"house"},
    {id:"crowd",group:"Crowd",name:"Crowd",kw:2.24,zone:"house"},
    {id:"admission-room",group:"Admisión",name:"Admisión sala eléctrica",kw:37.29,zone:"shell",comparable:false},
    {id:"admission-l",group:"Admisión",name:"Admisión izquierda",kw:18.65,zone:"shell",comparable:false},
    {id:"admission-r",group:"Admisión",name:"Admisión derecha",kw:18.65,zone:"shell",comparable:false}
  ];
  const measurements = {
    "PAB10":{date:"2026-11-10",note:"Informe Blowers PAB10 · 10-11-2026.",
      names:{"admission-l":"Admisión trasera izquierda","admission-r":"Admisión trasera derecha"},
      values:{"propel-l":[7.7,7.4,7.6],"propel-r":[1,1.5,1.2],"chopper-1":[.9,.7,1.4],"chopper-2":[1.3,.9,1.3],"swing-l":[4.2,2.2,1.7],"swing-r":[1,.8,1.1],hoist:null,crowd:null,"admission-room":[6.1,2.1,7],"admission-l":null,"admission-r":null},
      overhaul:["hoist","crowd","admission-l","admission-r"]},
    "PAB11":{date:null,note:"Informe Blowers PAB11 · fecha no visible en imagen.",
      names:{"chopper-1":"Chopper 1 · Skid Siemens","chopper-2":"Chopper 2 · Skid Siemens","admission-room":"Admisión trasera sala eléctrica","admission-l":"Admisión delantera izquierda","admission-r":"Admisión delantera derecha"},
      values:{"propel-l":[3.9,2.2,3.4],"propel-r":[2.8,.9,.8],"chopper-1":[.9,2.8,3.7],"chopper-2":[.7,1.4,.8],"swing-l":[5.8,3.6,2.1],"swing-r":[4.8,1.1,2.4],hoist:[1.7,1.8,.8],crowd:[4.1,2.4,1.4],"admission-room":[.3,.4,.9],"admission-l":[.9,.3,.8],"admission-r":[.9,.3,.8]},
      overhaul:[]},
  };
  const fleet=["PAB10","PAB11","Sin vincular 03","Sin vincular 04","Sin vincular 05"];
  const states={green:{label:"Bueno",color:"#44b77b",short:"Bueno"},yellow:{label:"Observación",color:"#e6bd4f",short:"Observación"},red:{label:"Cambio",color:"#e95b61",short:"Cambio"},gray:{label:"Sin evaluar",color:"#8898a8",short:"Sin evaluar"}};
  const severity={gray:0,green:1,yellow:2,red:3};
  const valid = val=>typeof val==="number" && Number.isFinite(val) && val>=0;
  function classify(v,threshold={low:3,high:7}){
    if(!valid(v))return "gray";
    return v<threshold.low?"green":v<=threshold.high?"yellow":"red";
  }
  function maxRms(values){return Array.isArray(values)&&values.length===3&&values.every(valid)?Math.max(...values):null;}
  function components(equipment){
    const rec=measurements[equipment];
    return rows.map(r=>{
      const values=rec?.values?.[r.id]??null,max=maxRms(values);
      return {...r,name:rec?.names?.[r.id]??r.name,kw:rec?r.kw:null,values,max,status:classify(max),overhaul:rec?.overhaul?.includes(r.id)||false};
    });
  }
  function fleetStatus(equipment){
    return components(equipment).reduce((a,b)=>severity[b.status]>severity[a]?b.status:a,"gray");
  }
  function fmt(v,digits=1){return valid(v)?v.toLocaleString("es-CL",{minimumFractionDigits:digits,maximumFractionDigits:digits}):"—";}
  function comparison(id){
    const a=components("PAB10").find(c=>c.id===id),b=components("PAB11").find(c=>c.id===id);
    return (a&&b&&a.comparable!==false)?{a,b,delta:valid(a.max)&&valid(b.max)?b.max-a.max:null}:null;
  }
  window.SPData=Object.freeze({rows,measurements,fleet,states,classify,maxRms,components,fleetStatus,fmt,comparison,valid});
})();
