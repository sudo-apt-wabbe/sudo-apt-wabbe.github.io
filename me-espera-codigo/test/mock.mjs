// Servidor de teste: usa ruas reais de Mônaco (OSM) no lugar de São Gonçalo e imita os serviços externos
import fs from 'fs';import parseOSM from 'osm-pbf-parser';import geojsonvt from 'geojson-vt';import vtpbf from 'vt-pbf';import {createRequire} from 'module';
import {lonX,latZ,xLon,zLat,tileOf,tileW,TS,distGeo} from '../src/geo.js';
const nodes=new Map(),ways=[];
await new Promise(r=>fs.createReadStream(new URL('../dl/monaco.pbf',import.meta.url)).pipe(new parseOSM()).on('data',a=>a.forEach(i=>i.type==='node'?nodes.set(i.id,i):i.type==='way'&&ways.push(i))).on('end',r));
const c0=[tileW(tileOf(lonX(7.4197)))+TS/2,tileW(tileOf(latZ(43.7315)))+TS/2];
const mk=alvo=>{const dx=(tileOf(lonX(alvo[0]))-tileOf(lonX(7.4197)))*TS,dz=(tileOf(latZ(alvo[1]))-tileOf(latZ(43.7315)))*TS;
 const conv=n=>[xLon(lonX(n.lon)+dx),zLat(latZ(n.lat)+dz)];
 const L={transportation:[],transportation_name:[],building:[],landcover:[],water:[],place:[]},graph=[],sinais=[];
 const cl=h=>({motorway:'motorway',trunk:'trunk',primary:'primary',secondary:'secondary',tertiary:'tertiary',residential:'minor',unclassified:'minor',living_street:'minor',service:'service',track:'track'})[h.replace('_link','')];
 for(const n of nodes.values()) if(n.tags&&n.tags.highway==='traffic_signals') sinais.push(conv(n));
 for(const w of ways){const p=w.refs.map(i=>nodes.get(i)).filter(Boolean);if(p.length<2)continue;const co=p.map(conv),t=w.tags||{};
  if(t.highway&&cl(t.highway)){const pr={class:cl(t.highway),oneway:t.oneway==='yes'||t.junction==='roundabout'?1:0,ramp:/_link/.test(t.highway)?1:0};if(t.tunnel)pr.brunnel='tunnel';else if(t.bridge)pr.brunnel='bridge';
   L.transportation.push({type:'Feature',properties:pr,geometry:{type:'LineString',coordinates:co}});graph.push(co);
   if(t.name)L.transportation_name.push({type:'Feature',properties:{class:pr.class,name:t.name},geometry:{type:'LineString',coordinates:co}})}
  else if(t.building&&co.length>3)L.building.push({type:'Feature',properties:{render_height:t.height?parseFloat(t.height):t['building:levels']?t['building:levels']*3.66:5,render_min_height:0},geometry:{type:'Polygon',coordinates:[co]}});
  else if((t.leisure==='park'||t.landuse==='grass'||t.natural==='wood')&&co.length>3)L.landcover.push({type:'Feature',properties:{class:t.natural==='wood'?'wood':'grass'},geometry:{type:'Polygon',coordinates:[co]}});}
 L.place.push({type:'Feature',properties:{class:'suburb',name:'Bairro Teste'},geometry:{type:'Point',coordinates:alvo}});
 const GV=geojsonvt.default||geojsonvt;const idx={};for(const k in L)idx[k]=new GV({type:'FeatureCollection',features:L[k]},{maxZoom:14,tolerance:1,extent:4096,buffer:64});
 return{idx,graph,sinais}};
const av=()=>{const x0=tileW(tileOf(lonX(-43.0539))+3)+300,z0=tileW(tileOf(latZ(-22.8269)))+1250,L={transportation:[],transportation_name:[]},g=[],add=(pts,pr,nm)=>{const co=pts.map(p=>[xLon(x0+p[0]),zLat(z0+p[1])]);L.transportation.push({type:'Feature',properties:pr,geometry:{type:'LineString',coordinates:co}});L.transportation_name.push({type:'Feature',properties:{class:pr.class,name:nm},geometry:{type:'LineString',coordinates:co}});g.push(co)};
 const c=t=>[t*20,60*Math.sin(t/5)];for(const o of[-9,9]){const l=[];for(let t=0;t<=95;t++){const p=c(t);l.push([p[0],p[1]+o])}if(o<0)l.reverse();add(l,{class:'trunk',oneway:1},'Via Teste')}
 for(const d of[70,150,230,-70,-150,-230])add(Array.from({length:96},(_,t)=>[c(t)[0],c(t)[1]+d]),{class:'minor',oneway:0},'Rua '+d);for(let t=4;t<95;t+=6)for(const q of[[70,230],[-230,-70]])add([[t*20,c(t)[1]+q[0]],[t*20,c(t)[1]+q[1]]],{class:'minor',oneway:0},'Travessa '+t);
 const GV=geojsonvt.default||geojsonvt,idx={};for(const k in L)idx[k]=new GV({type:'FeatureCollection',features:L[k]},{maxZoom:14,tolerance:1,extent:4096,buffer:64});return{idx,graph:g,sinais:[]}};
const M=[av(),mk([-43.0539,-22.8269]),mk([-38.9663,-12.2664])];
export const tile=(z,x,y)=>{const o={};for(const m of M)for(const k in m.idx){const t=m.idx[k].getTile(z,x,y);if(t)o[k]=t}return Buffer.from((vtpbf.default||vtpbf).fromGeojsonVt?vtpbf.fromGeojsonVt(o,{version:2}):vtpbf.default.fromGeojsonVt(o,{version:2}))};
export const sinais=()=>({elements:M.flatMap(m=>m.sinais.map(s=>({type:'node',lon:s[0],lat:s[1]})))});
export function rota(a,b){ // dijkstra simples até o ponto mais próximo do destino + reta
 const best=M.map(m=>m.graph.flat().reduce((q,p)=>{const d=Math.hypot(p[0]-a[0],p[1]-a[1]);return d<q[0]?[d,p]:q},[9e9])),bi=best.reduce((i,q,j)=>q[0]<best[i][0]?j:i,0);const g=M[bi].graph,st=best[bi][1];
 const key=p=>p[0].toFixed(7)+','+p[1].toFixed(7),adj=new Map();for(const l of g)for(let i=1;i<l.length;i++)for(const[u,v]of[[l[i-1],l[i]],[l[i],l[i-1]]]){const k=key(u);adj.has(k)||adj.set(k,[]);adj.get(k).push(v)}
 const D=new Map([[key(st),[0,null,st]]]),Q=[[0,st]];while(Q.length){Q.sort((x,y)=>y[0]-x[0]);const[d,u]=Q.pop();if(d>D.get(key(u))[0])continue;for(const v of adj.get(key(u))||[]){const n=d+Math.hypot(u[0]-v[0],u[1]-v[1]);if(!D.has(key(v))||n<D.get(key(v))[0]){D.set(key(v),[n,u,v]);Q.push([n,v])}}}
 let e=null,ed=9e9;for(const[,p]of D.values()){}for(const[k,v]of D){const d=Math.hypot(v[2][0]-b[0],v[2][1]-b[1]);if(d<ed){ed=d;e=k}}const path=[];for(let c=e;c;){const v=D.get(c);path.unshift(v[2]);c=v[1]&&key(v[1])}path.push(b);
 let tot=0;for(let i=1;i<path.length;i++)tot+=distGeo(lonX(path[i-1][0]),latZ(path[i-1][1]),lonX(path[i][0]),latZ(path[i][1]));
 let s='',pl=[0,0];const en=v=>{v=v<0?~(v<<1):v<<1;let o='';while(v>=32){o+=String.fromCharCode((32|v&31)+63);v>>=5}return o+String.fromCharCode(v+63)};for(const p of path){const q=[Math.round(p[1]*1e5),Math.round(p[0]*1e5)];s+=en(q[0]-pl[0])+en(q[1]-pl[1]);pl=q}
 return{code:'Ok',routes:[{distance:tot,duration:tot/20,geometry:s,legs:[{steps:[{distance:150,name:'Rue de Teste',maneuver:{type:'depart',location:path[0]}},{distance:tot-150,name:'Avenida Central',maneuver:{type:'turn',modifier:'right',location:path[Math.min(8,path.length-1)]}},{distance:0,name:'',maneuver:{type:'arrive',location:b}}]}]}]}}
export async function instalar(ctx){
 const CORS={'access-control-allow-origin':'*'};
 await ctx.route(/openfreemap\.org\/planet$/,r=>r.fulfill({headers:CORS,json:{tiles:['https://tiles.openfreemap.org/planet/t/{z}/{x}/{y}.pbf']}}));
 await ctx.route(/openfreemap\.org\/planet\/t\//,r=>{const[z,x,y]=r.request().url().match(/(\d+)\/(\d+)\/(\d+)\.pbf/).slice(1).map(Number);r.fulfill({headers:{...CORS,'content-type':'application/x-protobuf'},body:tile(z,x,y)})});
 await ctx.route(/openfreemap\.org\/styles/,r=>r.fulfill({headers:CORS,json:{version:8,sources:{o:{type:'vector',tiles:['https://tiles.openfreemap.org/planet/t/{z}/{x}/{y}.pbf'],maxzoom:14}},layers:[{id:'b',type:'background',paint:{'background-color':'#eee'}},{id:'r',type:'line',source:'o','source-layer':'transportation',paint:{'line-width':3,'line-color':'#fff'}},{id:'p',type:'fill',source:'o','source-layer':'building',paint:{'fill-color':'#d8d2c8'}}]}}));
 await ctx.route(/overpass-api/,r=>r.fulfill({headers:CORS,json:sinais()}));
 await ctx.route(/project-osrm\.org/,r=>{const q=r.request().url().match(/driving\/([^?]+)/)[1].split(';').map(s=>decodeURIComponent(s).split(',').map(Number));r.fulfill({headers:CORS,json:rota(q[0],q[1])})});
 await ctx.route(/nominatim/,r=>r.fulfill({headers:CORS,json:{address:{suburb:'Bairro Teste',city:'São Gonçalo',state:'Rio de Janeiro','ISO3166-2-lvl4':'BR-RJ'}}}));
}
