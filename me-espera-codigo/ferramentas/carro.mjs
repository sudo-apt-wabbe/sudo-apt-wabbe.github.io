import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,textureCompress,prune,dedup,quantize,meshopt} from '@gltf-transform/functions';
import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';import sharp from 'sharp';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read('dl/CarConcept.glb');await MeshoptSimplifier.ready;await MeshoptEncoder.ready;
const r=d.getRoot();
for(const e of r.listExtensionsUsed()) if(/variants|transmission|iridescence|volume/.test(e.extensionName)) e.dispose();
for(const n of r.listNodes()) if(/License|Emblem/.test(n.getName())) {n.setMesh(null)}
for(const m of r.listMaterials()) if(/Glass/.test(m.getName())) m.setAlphaMode('BLEND').setBaseColorFactor([.05,.07,.08,.28]).setRoughnessFactor(.03).setMetallicFactor(0);
await d.transform(prune(),dedup(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.3,error:.0012}),textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512]}),prune(),meshopt({encoder:MeshoptEncoder}));
await io.registerDependencies({'meshopt.encoder':MeshoptEncoder}).write('pub/modelos/carro.glb',d);
