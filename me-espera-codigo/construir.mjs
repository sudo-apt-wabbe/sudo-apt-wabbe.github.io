import {build} from 'esbuild';import fs from 'fs';
const S=process.env.SAIDA||'../me-espera',V=process.argv[2]||String(Date.now()),o={bundle:true,minify:true,format:'iife',target:'es2021',define:{VERSAO:JSON.stringify(V)},legalComments:'none'};
await build({...o,entryPoints:['src/jogo.js'],outfile:S+'/jogo.js'});await build({...o,entryPoints:['src/worker.js'],outfile:S+'/mapa-worker.js'});
fs.writeFileSync(S+'/index.html',fs.readFileSync('src/index.html','utf8').replaceAll('VERSAO',V));fs.copyFileSync('src/jogo.css',S+'/jogo.css');fs.mkdirSync(S+'/mapa',{recursive:true});
for(const f of['maplibre-gl.mjs','maplibre-gl-shared.mjs','maplibre-gl-worker.mjs','maplibre-gl.css'])fs.copyFileSync('node_modules/maplibre-gl/dist/'+f,S+'/mapa/'+f);
fs.copyFileSync('node_modules/@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2',S+'/overpass.woff2');
