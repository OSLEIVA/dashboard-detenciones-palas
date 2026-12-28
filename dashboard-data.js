/* Historial FICTICIO generado de modo determinista. Sin dependencia de registros reales.
   Para mantener la estructura de los filtros se usa el año ficticio 2000.
   Los intervalos no representan horarios ni equipos de una faena real. */
(() => {
let seed=72894621;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const fleet=Array.from({length:5},(_,i)=>"Pala "+String(i+1).padStart(2,"0"));
const systems={MNP:["Motor eléctrico","Transmisión Crowd","Transmisión Hoist","Transmisión Swing","Lubricación","Blower / ventilador","Sistema eléctrico"],MP:["Mantenimiento programado","Inspección planificada"],DO:["Daño operacional simulado","Elemento de desgaste","Interrupción de suministro"]};
const modes={MNP:["Inspección requerida","Ajuste","Falla ficticia de componente","Condición mecánica"],MP:["Servicio ficticio"],DO:["Evento ficticio"]};
const stamp=d=>d.toISOString().slice(0,19);
const data=[];
fleet.forEach((e,i)=>{let day=0;const n=72+i*11;for(let j=0;j<n;j++){
 day+=1+Math.floor(rnd()*3);if(day>270)break;
 const t=rnd()<.61?"MNP":rnd()<.55?"DO":"MP";
 const category=systems[t][(Math.floor(rnd()*systems[t].length)+i)%systems[t].length],h=Math.round((.5+rnd()*rnd()*(4+i*1.9)+(t==="MP"?2:0))*4)/4;
 const begin=Date.UTC(2000,0,1)+day*864e5+(6+Math.floor(rnd()*17))*36e5,end=begin+h*36e5;
 data.push({e,i:stamp(new Date(begin)),f:stamp(new Date(end)),h,t,pv:t+" - "+category,s:category,ss:"Sistema ficticio",c:category,m:modes[t][Math.floor(rnd()*modes[t].length)],a:"Simulación"});
}});
window.SPDashboardData=Object.freeze(data);
})();
