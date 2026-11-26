/* Capa de datos de la demo.
   En la demo todo se guarda en este navegador (localStorage), así la página y el panel
   comparten los turnos en el mismo dispositivo. En la versión real estas funciones
   pasan a leer y escribir en Supabase; el resto de la página no cambia. */
(function(){
const KEY="lavadero_demo_v1";
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const addDays=(s,n)=>{const d=new Date(s+"T12:00:00");d.setDate(d.getDate()+n);return ymd(d);};
const toMin=hm=>{const[h,m]=hm.split(":").map(Number);return h*60+m;};
const toHM=m=>`${pad(Math.floor(m/60))}:${pad(m%60)}`;
const uid=()=>Math.random().toString(36).slice(2,10);
const today=()=>ymd(new Date());
const nowMin=()=>{const d=new Date();return d.getHours()*60+d.getMinutes();};

function seed(){
  const t=today();
  const s={
    config:{nombre:"Tu Lavadero",whatsapp:"5493543626280",direccion:"Av. Vélez Sarsfield 1500, Córdoba",cancelHoras:2,slotMin:30,
      vehiculos:[{id:"auto",nombre:"Auto",recargo:0,extra:0},{id:"suv",nombre:"Camioneta / SUV",recargo:25,extra:15},{id:"moto",nombre:"Moto",recargo:-35,extra:-15}],
      premio:{activo:true,cada:5,tipo:"gratis",pct:50},
      horarios:{0:[],1:[["08:30","13:00"],["14:00","19:00"]],2:[["08:30","13:00"],["14:00","19:00"]],3:[["08:30","13:00"],["14:00","19:00"]],4:[["08:30","13:00"],["14:00","19:00"]],5:[["08:30","13:00"],["14:00","19:00"]],6:[["08:30","14:00"]]}},
    barberos:[{id:"b1",nombre:"Box 1"},{id:"b2",nombre:"Box 2"}],
    servicios:[{id:"s1",nombre:"Lavado exterior",dur:30,precio:8000,sello:true},{id:"s2",nombre:"Lavado completo",dur:60,precio:15000,sello:true},{id:"s3",nombre:"Lavado premium + encerado",dur:90,precio:24000,sello:true},{id:"s4",nombre:"Limpieza de tapizados",dur:120,precio:35000,sello:false}],
    turnos:[],bloqueos:[],demora:null
  };
  const nombres=["Juan Pérez","Diego López","Tomás Gómez","Franco Díaz","Nicolás Ruiz","Matías Sosa","Agustín Paz","Bruno Ríos","Facundo Vera","Ezequiel Luna"];
  const tels=["3515551234","3515552345","3515553456","3515554567","3515555678","3515556789","3515557890","3515558901","3515559012","3515550123"];
  const pats=["AB 123 CD","AE 456 FG","AC 789 HJ","AD 012 KL","AF 345 MN","AA 678 PQ","AG 901 RS","AB 234 TU","AE 567 VW","AC 890 XY"];
  const vehs=["auto","suv","auto","moto","auto","suv","auto","auto","suv","auto"];
  const add=(f,hm,b,sv,i,est="reservado",origen="web")=>{ const v=vehs[i]; s.turnos.push({id:uid(),token:uid()+uid(),fecha:f,ini:toMin(hm),dur:durVeh(s,sv,v),barberoId:b,servicioId:sv,vehiculo:v,patente:pats[i],precio:precioVeh(s,sv,v),cliente:nombres[i],tel:tels[i],estado:est,origen,creado:Date.now()}); };
  // historial: clientes que vinieron hace tiempo (para "reservá de vuelta")
  add(addDays(t,-45),"10:00","b1","s1",5,"atendido");add(addDays(t,-38),"16:00","b2","s3",6,"atendido");
  add(addDays(t,-33),"11:00","b1","s2",7,"atendido");add(addDays(t,-62),"17:00","b2","s1",8,"atendido");
  add(addDays(t,-12),"18:00","b1","s1",9,"atendido");
  // tarjeta de sellos: Juan ya tiene 5 lavados (le toca el premio), Diego lleva 3
  [-14,-29,-44,-59,-74].forEach(d=>add(addDays(t,d),"10:30","b1","s1",0,"atendido"));
  [-21,-40,-66].forEach(d=>add(addDays(t,d),"16:30","b2","s3",1,"atendido"));
  // hoy y próximos días (solo si el día abre)
  const open=f=>(s.config.horarios[new Date(f+"T12:00:00").getDay()]||[]).length>0;
  let d=t,k=0; const plan=[["09:00","b1","s2",0],["09:30","b2","s3",1],["14:30","b1","s1",2],["16:00","b2","s2",3,"manual"],["17:30","b1","s1",4]];
  while(k<3){ if(open(d)){ plan.forEach(([hm,b,sv,i,o],j)=>{ if((j+k)%2===0||k===0) add(d,hm,b,sv,(i+k*2)%5,"reservado",o||"web"); }); k++; } d=addDays(d,1); }
  return s;
}
/* tipo de vehículo: recargo (%) sobre el precio y minutos extra */
const vehOf=(s,id)=>(s.config.vehiculos||[]).find(v=>v.id===id)||{id:"auto",nombre:"Auto",recargo:0,extra:0};
function precioVeh(s,servId,vehId){ const sv=s.servicios.find(x=>x.id===servId)||{precio:0}; return Math.round(sv.precio*(1+(vehOf(s,vehId).recargo||0)/100)/500)*500; }
function durVeh(s,servId,vehId){ const sv=s.servicios.find(x=>x.id===servId)||{dur:30}; return Math.max(15,sv.dur+(vehOf(s,vehId).extra||0)); }
function load(){try{const v=localStorage.getItem(KEY); if(v){ const s=JSON.parse(v); if(!s.config.premio) s.config.premio={activo:true,cada:5,tipo:"gratis",pct:50}; return s; }}catch(e){} const s=seed(); save(s); return s;}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
function reset(){try{localStorage.removeItem(KEY);}catch(e){} return load();}

/* horarios libres de un box en una fecha para un servicio */
function slots(s,fecha,barberoId,dur){
  const day=new Date(fecha+"T12:00:00").getDay(), fr=s.config.horarios[day]||[], out=[];
  const busy=[...s.turnos.filter(t=>t.fecha===fecha&&t.barberoId===barberoId&&t.estado!=="cancelado").map(t=>[t.ini,t.ini+t.dur]),
              ...s.bloqueos.filter(b=>b.fecha===fecha&&(!b.barberoId||b.barberoId===barberoId)).map(b=>[b.ini,b.fin])];
  const min=fecha===today()?nowMin()+15:-1;
  fr.forEach(([a,b])=>{ for(let m=toMin(a);m+dur<=toMin(b);m+=s.config.slotMin){ if(m<min) continue; if(!busy.some(([x,y])=>m<y&&m+dur>x)) out.push(m);} });
  return out;
}
function slotsAny(s,fecha,dur){ const map={}; s.barberos.forEach(b=>slots(s,fecha,b.id,dur).forEach(m=>{(map[m]=map[m]||[]).push(b.id);})); return map; }
function waLink(tel,msg){ let d=String(tel||"").replace(/\D/g,""); if(d.startsWith("0")) d=d.slice(1); if(!d.startsWith("54")) d="549"+d; return `https://wa.me/${d}?text=${encodeURIComponent(msg)}`; }
/* tarjeta de sellos: cuenta los turnos atendidos del mismo celular; al usar el premio vuelve a cero */
const telKey=t=>String(t||"").replace(/\D/g,"").slice(-10);
const premioCfg=s=>Object.assign({activo:false,cada:5,tipo:"gratis",pct:50},s.config.premio||{});
const premioTxt=s=>{const p=premioCfg(s);return p.tipo==="gratis"?"lavado gratis":`${p.pct}% de descuento`;};
function sellos(s,tel){
  const p=premioCfg(s), k=telKey(tel); if(!p.activo||k.length<8) return null;
  const suma=id=>{const v=s.servicios.find(x=>x.id===id);return !v||v.sello!==false;};
  let n=0; s.turnos.filter(t=>t.estado==="atendido"&&telKey(t.tel)===k).sort((a,b)=>a.fecha.localeCompare(b.fecha)||a.ini-b.ini)
    .forEach(t=>{ if(t.premio) n=0; else if(suma(t.servicioId)) n++; });
  return {n:Math.min(n,p.cada),cada:p.cada,falta:Math.max(0,p.cada-n),listo:n>=p.cada};
}
function precioCon(s,t,usaPremio){ const base=t.precio!=null?t.precio:precioVeh(s,t.servicioId,t.vehiculo), p=premioCfg(s);
  if(!(usaPremio||t.premio)) return base; return p.tipo==="gratis"?0:Math.round(base*(100-p.pct)/100); }
const fechaLarga=f=>new Date(f+"T12:00:00").toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"long"});
const fmt=n=>"$"+n.toLocaleString("es-AR");
window.Store={KEY,vehOf,precioVeh,durVeh,telKey,premioCfg,premioTxt,sellos,precioCon,load,save,reset,slots,slotsAny,waLink,ymd,addDays,toMin,toHM,uid,today,nowMin,fechaLarga,fmt,pad};
})();
