import {abrir,pronto,foto,br,srv} from './base.mjs';
const ok=(n,v,x='')=>console.log(v?'OK  ':'FALHA',n,x),an=(p,t)=>p.evaluate(t=>__jogo.passoN(t,Math.ceil(30*t)),t);
// serviços fora do ar
const p=await abrir({},{qual:'media',hora:'dia'});await p.context().route(/project-osrm|nominatim|overpass-api/,r=>r.abort());await p.evaluate(()=>localStorage.clear());await p.reload();await pronto(p);await p.fill('#nome','T');await p.click('.vai');await an(p,1);await p.waitForTimeout(1500);await an(p,1);
ok('GPS reserva',await p.evaluate(()=>__jogo.gps.local&&__jogo.gps.p.length>5),await p.innerText('#guia'));
ok('sinais sem Overpass',await p.evaluate(()=>[...__jogo.mundo.tiles.values()].some(t=>t.N&&t.N.some(n=>n.sinal))));await p.close();
// moto + adiantar + estabilidade longa
const q=await abrir({},{qual:'alta',hora:'tarde'});await pronto(q);await q.evaluate(()=>{const i=[...document.querySelectorAll('[name=vei]')].find(i=>i.value==='moto');i.checked=true;i.onchange()});await q.fill('#nome','T');await q.click('.vai');await an(q,1);await q.waitForTimeout(1500);await q.evaluate(()=>__jogo.piloto(true));await an(q,7);await q.evaluate(()=>document.querySelector('#avisos').innerHTML='');await foto(q,'f1');
const l=await q.evaluate(()=>{const g=__jogo,r=[];for(let i=0;i<10;i++){g.passoN(8,240);r.push([Math.round(g.J.v*3.6),Math.round(g.gps.along),+(g.gps.desvio||0).toFixed(0),g.J.infr])}return r});ok('80 s no piloto automático',l.every(x=>x.every(Number.isFinite))&&l[9][1]>250,JSON.stringify(l));
const a0=await q.evaluate(()=>{const b=document.querySelector('#pular');const d=__jogo.gps.resta();b.hidden=false;b.click();return[d/1000|0,__jogo.gps.resta()/1000|0]});ok('adiantar 50 km',a0[0]-a0[1]===50||a0[0]-a0[1]===49,a0);await q.close();
for(const w of[[390,844],[844,390]]){const c=await abrir({viewport:{width:w[0],height:w[1]},hasTouch:true,isMobile:true},{qual:'leve',hora:'dia'});await pronto(c);await c.fill('#nome','T');await c.tap('.vai');await an(c,1);await c.waitForTimeout(1200);await c.evaluate(()=>__jogo.piloto(true));await an(c,5);await c.evaluate(()=>document.querySelector('#avisos').innerHTML='');await foto(c,'g'+w[0]);console.log('chamadas de desenho',await c.evaluate(()=>{__jogo.desenhar();return[__jogo.R.info.render.calls,__jogo.R.info.render.triangles]}));await c.close()}
await br.close();srv.close();
