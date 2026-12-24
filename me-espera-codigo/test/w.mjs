import {tile} from './mock.mjs';import {tileOf,lonX,latZ} from '../src/geo.js';import {buildSync} from 'esbuild';
buildSync({entryPoints:['src/worker.js'],bundle:true,format:'iife',outfile:'/tmp/w.cjs'});
const x=tileOf(lonX(-43.0539)),y=tileOf(latZ(-22.8269));let out;globalThis.postMessage=r=>out=r;const fs=await import('fs');(0,eval)(fs.readFileSync('/tmp/w.cjs','utf8'));
for(const[a,b]of[[0,0],[1,0],[0,1]]){const b2=tile(14,x+a,y+b),t=performance.now();globalThis.onmessage({data:{id:1,x:x+a,y:y+b,buf:b2,sinais:null}});if(out.erro){console.log(out.erro);break}
console.log(a,b,Math.round(performance.now()-t)+'ms',b2.length,{nos:out.nos.length,E:out.E.length,sig:out.nos.filter(n=>n.sinal).length,reais:out.reais,extra:out.extra,vp:out.pred.reduce((s,m)=>s+m.p.length/3,0),vr:out.rua.p.length/3,post:out.postes.length/4,arv:out.arv.length/4,nome:out.E.filter(e=>e.nome).length,urb:out.E.filter(e=>e.urb).length})}
