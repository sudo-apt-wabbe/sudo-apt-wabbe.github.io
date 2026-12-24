import {abrir,pronto,foto,br,srv} from './base.mjs';
const ok=(n,v,x='')=>console.log(v?'OK  ':'FALHA',n,x);const an=(p,t)=>p.evaluate(t=>__jogo.passoN(t,Math.ceil(30*t)),t);
const cel={viewport:{width:844,height:390},hasTouch:true,isMobile:true,peer:1};
const A=await abrir({peer:1},{qual:'media',hora:'tarde'},'?sala=TESTE1&lado=sg'),B=await abrir(cel,{qual:'leve',hora:'tarde'},'?sala=TESTE1&lado=fs');
await foto(B,'e0').catch(()=>{});await pronto(A);await pronto(B);await foto(B,'e0');
await A.fill('#nome','Ele');await B.fill('#nome','Ela');await A.click('.vai');await B.tap('.vai');for(let i=0;i<14;i++){await an(A,.3);await an(B,.3);await A.waitForTimeout(500)}
ok('conectou',await A.evaluate(()=>document.querySelector('#rede').dataset.e)==='conectado');
await A.waitForTimeout(500);await an(A,1.2);await an(B,1.2);await A.waitForTimeout(500);await an(A,1.2);
const o=await A.evaluate(()=>({n:__jogo.outro&&__jogo.outro.nome,on:__jogo.outro&&__jogo.outro.on,d:document.querySelector('#dist').innerText}));ok('vê o outro',o.n==='Ela'&&o.on,JSON.stringify(o));
await B.evaluate(()=>{document.querySelector('#bMsg').click();document.querySelector('#rapidas button').click()});await A.waitForTimeout(500);ok('mensagem',(await A.innerText('#avisos')).includes('Te amo'));
// toque
await B.evaluate(()=>{const e=(s,t,x)=>{const b=document.querySelector(s);b.setPointerCapture=()=>{};const r=b.getBoundingClientRect();b.dispatchEvent(new PointerEvent(t,{pointerId:s==='#pGas'?1:2,clientX:r.left+r.width*x,clientY:r.top+20,bubbles:true}))};e('#pGas','pointerdown',.5)});await an(B,3);const v=await B.evaluate(()=>__jogo.J.v);ok('acelera no toque',v>5,v.toFixed(1));await B.evaluate(()=>{document.querySelector('#pGas').dispatchEvent(new PointerEvent('pointerup',{pointerId:1}));__jogo.J.v=0;document.querySelector('#avisos').innerHTML=''});await foto(B,'e1');
// teclado
await A.keyboard.down('w');await an(A,1);await A.keyboard.down('d');await an(A,1);const h=await A.evaluate(()=>[__jogo.J.v,__jogo.J.st]);ok('teclado',h[0]>3&&h[1]>.3,h.map(x=>x.toFixed(2)));await A.keyboard.up('w');await A.keyboard.up('d');
// parede
const w=await A.evaluate(()=>{const g=__jogo,J=g.J;let m=null;for(const t of g.mundo.tiles.values())if(t.par)for(let i=0;i<t.par.length;i+=4){const x=t.X0+(t.par[i]+t.par[i+2])/2/t.K,z=t.Z0+(t.par[i+1]+t.par[i+3])/2/t.K,d=Math.hypot(x-J.x,z-J.z),L=Math.hypot(t.par[i]-t.par[i+2],t.par[i+1]-t.par[i+3]);if(L>9&&(!m||d<m.d))m={d,x,z,nx:(t.par[i+3]-t.par[i+1])/L,nz:-(t.par[i+2]-t.par[i])/L,K:t.K}}let s=1;const q={x:m.x+m.nx*8/m.K,z:m.z+m.nz*8/m.K};J.x=q.x;J.z=q.z;J.h=J.ang=Math.atan2(-m.nx,m.nz);J.v=14;g.carros.length=0;g.passoN(1.6,60);const lado=((J.x-m.x)*m.nx+(J.z-m.z)*m.nz)*m.K;return{lado,v:J.v}});ok('parede segura',w.lado>.3,JSON.stringify(w));
// furar sinal
const f=await A.evaluate(async()=>{const g=__jogo,J=g.J;for(const s of g.sem.l){const k=1/Math.cosh(J.z/6378137),o=s.e.one?0:s.e.w/4;let t=0;while(g.corSinal(s.n,s.e)!==3&&t++<60)await new Promise(r=>setTimeout(r,300));if(g.corSinal(s.n,s.e)!==3)continue;J.x=s.x+(-s.dx*16-s.dz*o)/k;J.z=s.z+(-s.dz*16+s.dx*o)/k;J.h=J.ang=Math.atan2(s.dx,-s.dz);J.v=12;J.st=0;g.carros.length=0;g.passoN(1.6,50);return{e:J.estrelas,i:J.infr,pol:g.policiais.length}}});ok('furou sinal',f&&f.e>=1,JSON.stringify(f));
const c=await A.evaluate(()=>{const g=__jogo,J=g.J;g.piloto(false);const d=[];for(let i=0;i<24&&J.estrelas;i++){J.v=0;g.passoN(2,60);d.push(g.policiais.map(p=>p.d|0).join('/'))}return{d:d.join(' '),m:J.multas,e:J.estrelas}});ok('polícia alcança e multa',c.m>0,JSON.stringify(c));
const u=await A.evaluate(()=>{const g=__jogo;g.passoN(13,300);g.infracao('teste',1);const n=g.policiais.length;const k=1/Math.cosh(g.J.z/6378137);for(let i=0;i<14&&g.J.estrelas;i++){for(const p of g.policiais){p.x=g.J.x+300/k;p.z=g.J.z;p.v=0}g.J.v=9;g.passoN(1,20)}return{n,e:g.J.estrelas}});ok('despistar',u.n>0&&u.e===0,JSON.stringify(u));
// encontro
await B.evaluate(()=>{__jogo.passoN(.1,3)});await A.evaluate(()=>{const g=__jogo,o=g.outro,J=g.J;J.x=o.ax+4;J.z=o.az+6;J.v=0});for(let i=0;i<12;i++){await an(A,.5);await an(B,.5);await A.waitForTimeout(350)}ok('encontro nos dois',await A.isVisible('#encontro')&&await B.isVisible('#encontro'),await A.innerText('#encontro p'));await foto(A,'e2');await A.click('#fecharEnc',{timeout:3000}).catch(()=>{});
await A.evaluate(()=>{const g=__jogo;g.J.cam1=false;document.querySelector('#avisos').innerHTML=''});await an(A,2);await foto(A,'e3');
// mapa
await A.evaluate(()=>document.querySelector('#mini').click());await A.waitForTimeout(6000);await an(A,1);await A.screenshot({path:'/tmp/e4.png'});ok('mapa abriu',await A.evaluate(()=>!!document.querySelector('#mapaG canvas')),await A.innerText('#mapaMsg'));await A.click('#fecharMapa');
// adiantar
const ad=await A.evaluate(async()=>{const g=__jogo;g.gps.p=null;g.gps.ult=-1e9;return 0});
// retrato
await B.setViewportSize({width:390,height:844});await B.evaluate(()=>{document.querySelector('#encontro').hidden=true;document.querySelector('#avisos').innerHTML=''});await an(B,.6);await foto(B,'e5');
await A.reload();await A.waitForTimeout(2500);ok('guarda a viagem',await A.evaluate(()=>!!localStorage.br_pos_sg_TESTE1));
await br.close();srv.close();
