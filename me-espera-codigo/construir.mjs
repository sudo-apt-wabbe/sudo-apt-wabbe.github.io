import {build} from 'esbuild';import fs from 'fs';
const S=process.env.SAIDA||'../me-espera',V=process.argv[2]||String(Date.now()),o={bundle:true,minify:true,format:'iife',target:'es2021',define:{VERSAO:JSON.stringify(V)},legalComments:'none',metafile:true};
const feitos=[await build({...o,entryPoints:['src/jogo.js'],outfile:S+'/jogo.js'}),await build({...o,entryPoints:['src/worker.js'],outfile:S+'/mapa-worker.js'})];
fs.writeFileSync(S+'/index.html',fs.readFileSync('src/index.html','utf8').replaceAll('VERSAO',V));fs.copyFileSync('src/jogo.css',S+'/jogo.css');fs.mkdirSync(S+'/mapa',{recursive:true});
for(const f of['maplibre-gl.mjs','maplibre-gl-shared.mjs','maplibre-gl-worker.mjs','maplibre-gl.css'])fs.copyFileSync('node_modules/maplibre-gl/dist/'+f,S+'/mapa/'+f);
fs.copyFileSync('node_modules/@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2',S+'/overpass.woff2');

// licenças de todo pacote que entrou no jogo de verdade, mais o mapa grande e a fonte, que são copiados
const usados=new Set(['maplibre-gl','@fontsource-variable/overpass']);for(const f of feitos)for(const s of Object.values(f.metafile.outputs))for(const[a,i]of Object.entries(s.inputs)){const p=a.match(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/);if(p&&i.bytesInOutput)usados.add(p[1])}
fs.writeFileSync(S+'/licencas.txt','Programas de código aberto usados no Me Espera na BR\n'+[...usados].sort().map(n=>{const d='node_modules/'+n+'/',j=JSON.parse(fs.readFileSync(d+'package.json','utf8')),a=fs.readdirSync(d).find(x=>/^licen[sc]e/i.test(x));return`\n${'='.repeat(70)}\n${n} ${j.version} (${j.license||'ver texto'})\n\n${a?fs.readFileSync(d+a,'utf8').trim():'O pacote não traz o texto; licença declarada: '+j.license}\n`}).join('')+`\n${'='.repeat(70)}\nmeshoptimizer (MIT), dentro do three.js\nCopyright (C) 2016-2026, by Arseny Kapoulkine\nMesmos termos MIT do three.js.\n`);
