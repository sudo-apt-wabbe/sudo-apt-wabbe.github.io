import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {weld,simplify,prune,dedup,meshopt} from '@gltf-transform/functions';import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read('dl/CarConcept.glb');await MeshoptSimplifier.ready;await MeshoptEncoder.ready;const r=d.getRoot();
for(const n of r.listNodes())if(/^Interior|Wipers|Engine|HoodInterior|HoodUnder|License|Emblem|BrakePad|BrakeDisc|Axles|Gasket|InteriorCage/.test(n.getName()))n.setMesh(null);
for(const m of r.listMaterials()){for(const s of['BaseColor','Normal','MetallicRoughness','Occlusion','Emissive'])m['set'+s+'Texture'](null);for(const e of m.listExtensions())m.setExtension(e.extensionName,null)}
for(const m of r.listMeshes())for(const p of m.listPrimitives())for(const s of p.listSemantics())if(!/POSITION|NORMAL/.test(s))p.setAttribute(s,null);
await d.transform(prune(),dedup(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.1,error:.006}),prune(),meshopt({encoder:MeshoptEncoder}));await io.registerDependencies({'meshopt.encoder':MeshoptEncoder}).write('pub/modelos/transito.glb',d);
let t=0;for(const m of r.listMeshes())for(const p of m.listPrimitives())t+=p.getIndices().getCount()/3;console.log('tri',t)
