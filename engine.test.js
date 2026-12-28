const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('./engine.js');
test('90 degree demo cross section detects 24 mm cantilever',()=>{
  const p=S.plan(S.demo(),{z:12.1,height:.2,spacing:1});
  assert.equal(p.stats.supported,288);
  assert.equal(p.stats.candidate,576);
  assert.equal(p.stats.unanchored,0);
  assert.equal(p.stats.maxOverhang,24);
  assert(p.paths.filter(x=>x.kind==='candidate').every(x=>x.points[0][0]===12 && x.points.at(-1)[0]===36));
});
test('flat box has no overhang',()=>{
  const p=S.plan(S.box(0,0,0,10,10,10),{z:5,height:.2});
  assert.equal(p.stats.supported,100);assert.equal(p.stats.candidate,0);
});
test('first layer treated as bed-supported',()=>{
  const p=S.plan(S.box(0,0,0,10,10,10),{z:.1,height:.2});
  assert.equal(p.stats.supported,100);assert.equal(p.stats.unanchored,0);
});
test('floating region is flagged, not treated as candidate',()=>{
  const p=S.plan([...S.box(0,0,0,10,10,4),...S.box(20,0,4,30,10,6)],{z:4.1,height:.2});
  assert.equal(p.stats.unanchored,100);assert.equal(p.stats.candidate,0);
});
test('wave amplitude and endpoints bounded',()=>{
  const points=S.wave(12,36,0,5,.5,3);
  assert(points.every(p=>p[2]>=5&&p[2]<=5.5));assert.equal(points[0][0],12);assert.equal(points.at(-1)[0],36);
});
test('invalid inputs rejected',()=>assert.throws(()=>S.plan(S.demo(),{spacing:0})));
test('binary STL parses and normalizes',()=>{
  const mesh=S.box(4,5,6,14,15,16),buf=new ArrayBuffer(84+mesh.length*50),view=new DataView(buf);
  view.setUint32(80,mesh.length,true);
  mesh.forEach((tri,i)=>tri.forEach((v,j)=>v.forEach((c,k)=>view.setFloat32(84+i*50+12+j*12+k*4,c,true))));
  const b=S.bounds(S.parseSTL(buf));assert.deepEqual(b.min,[0,0,0]);assert.deepEqual(b.size,[10,10,10]);
});
test('ASCII STL parses',()=>{
  let t='solid box\n'+S.box(2,3,4,4,6,8).map(tri=>'facet normal 0 0 0\nouter loop\n'+tri.map(v=>'vertex '+v.join(' ')).join('\n')+'\nendloop\nendfacet').join('\n')+'\nendsolid box';
  assert.deepEqual(S.bounds(S.parseSTL(new TextEncoder().encode(t).buffer)).size,[2,3,4]);
});
test('basic G-code exports whole model with temperatures and speeds',()=>{
 const r=S.gcode(S.box(0,0,0,10,10,1),{height:.2,printSpeed:40,travelSpeed:100,nozzleTemp:205,bedTemp:60,infill:15});
 assert.equal(r.stats.layers,5);assert(r.stats.paths>5);assert(r.stats.filamentMm>0);
 assert(r.text.includes('M109 S205'));assert(r.text.includes('M190 S60'));assert(r.text.includes('F2400'));assert(r.text.includes('F6000'));assert(r.text.includes('M104 S0'));
 assert(!r.text.includes('NaN'));assert(r.text.includes('M83'));
});
test('G-code warns on the cantilever and rejects an oversized model',()=>{
 assert(S.gcode(S.demo()).stats.overhangRows>0);
 assert.throws(()=>S.gcode(S.demo(),{bedX:25}),/does not fit/);
});
test('infill changes amount of extrusion for tall box',()=>{
 const m=S.box(0,0,0,10,10,3);
 assert(S.gcode(m,{infill:80}).stats.filamentMm > S.gcode(m,{infill:10}).stats.filamentMm);
});
