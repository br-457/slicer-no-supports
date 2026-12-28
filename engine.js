/* Printer-independent geometry and experimental toolpath preview. */
(function(root,factory){
  const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api; else root.SlicerLab=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const EPS=1e-7, LIMIT=50000;
  function box(x0,y0,z0,x1,y1,z1){
    const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
    return [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]].map(t=>t.map(i=>p[i]));
  }
  function demo(){return [...box(0,0,0,12,24,12),...box(0,0,12,36,24,15)];}
  function bounds(mesh){
    if(!mesh.length)throw Error('Empty mesh');
    let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const tri of mesh)for(const p of tri)for(let k=0;k<3;k++){
      if(!Number.isFinite(p[k]))throw Error('Invalid vertex');
      min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);
    }
    return {min,max,size:max.map((v,k)=>v-min[k])};
  }
  function parseSTL(buffer){
    const dv=new DataView(buffer); let mesh=[];
    const count=buffer.byteLength>=84?dv.getUint32(80,true):0;
    if(count>0 && 84+count*50===buffer.byteLength){
      if(count>LIMIT)throw Error('STL exceeds '+LIMIT+' triangles');
      for(let i=0;i<count;i++){
        const start=84+i*50+12,tri=[];
        for(let v=0;v<3;v++)tri.push([0,1,2].map(k=>dv.getFloat32(start+v*12+k*4,true)));
        mesh.push(tri);
      }
    }else{
      const data=new TextDecoder().decode(buffer);
      const pattern=/\bvertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/gi;let m,tri=[];
      while((m=pattern.exec(data))){
        tri.push(m.slice(1).map(Number));if(tri.length===3){mesh.push(tri);tri=[];}
        if(mesh.length>LIMIT)throw Error('STL exceeds '+LIMIT+' triangles');
      }
      if(tri.length)throw Error('Incomplete STL facet');
    }
    const b=bounds(mesh);
    if(b.size.some(n=>n<EPS))throw Error('Model must have nonzero X, Y and Z dimensions');
    if(b.size.some(n=>n>10000))throw Error('Model exceeds 10,000 mm preview limits');
    return mesh.map(tri=>tri.map(p=>p.map((v,k)=>v-b.min[k])));
  }
  function cut(mesh,z){
    let segments=[];
    for(const tri of mesh){
      let pts=[];
      for(let i=0;i<3;i++){
        let a=tri[i],b=tri[(i+1)%3];
        if((a[2]<=z&&b[2]>z)||(b[2]<=z&&a[2]>z)){
          let f=(z-a[2])/(b[2]-a[2]);pts.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1]),z]);
        }
      }
      if(pts.length===2&&Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])>EPS)segments.push(pts);
    }return segments;
  }
  function spans(segments,y){
    let hits=[];
    for(const [a,b] of segments){
      if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y)){
        hits.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
      }
    }
    hits.sort((a,b)=>a-b);let list=[];
    for(let i=0;i+1<hits.length;i+=2)if(hits[i+1]-hits[i]>EPS)list.push([hits[i],hits[i+1]]);
    return {list,open:hits.length%2!==0};
  }
  function wave(start,end,y,z,a,w){
    const len=Math.abs(end-start),n=Math.max(2,Math.min(400,Math.ceil(len/w*12)));
    return Array.from({length:n+1},(_,i)=>{
      let t=i/n;return [start+(end-start)*t,y,z+a*Math.sin(Math.PI*len*t/w)**2];
    });
  }
  function plan(mesh,opts={}){
    const b=bounds(mesh),h=Number(opts.height??.2),z=Number(opts.z??12.1),spacing=Number(opts.spacing??1),amplitude=Number(opts.amplitude??.45),wavelength=Number(opts.wavelength??3);
    if(![h,z,spacing,amplitude,wavelength].every(Number.isFinite)||h<=0||spacing<=0||amplitude<0||wavelength<=0)throw Error('Invalid slicing parameters');
    if(z<=b.min[2]||z>=b.max[2])throw Error('Choose a layer within the model');
    const current=cut(mesh,z),bed=z-h<=b.min[2]+EPS,previous=bed?[]:cut(mesh,z-h);
    const step=Math.max(spacing,b.size[1]/180),paths=[],stats={supported:0,candidate:0,unanchored:0,openRows:0,maxOverhang:0,rows:0};
    const add=(kind,x0,x1,y,points)=>{if(Math.abs(x1-x0)<=EPS)return;paths.push({kind,points:points||[[x0,y,z],[x1,y,z]]});stats[kind]+=Math.abs(x1-x0)*step;};
    for(let y=b.min[1]+step/2;y<b.max[1];y+=step){
      stats.rows++;
      const cur=spans(current,y),prev=bed?cur:spans(previous,y);
      if(cur.open||prev.open){stats.openRows++;continue;}
      for(const [lo,hi] of cur.list){
        const anchors=prev.list.map(([a,c])=>[Math.max(a,lo),Math.min(c,hi)]).filter(([a,c])=>c-a>EPS);
        if(!anchors.length){add('unanchored',lo,hi,y);continue;}
        let last=lo;
        for(const [a,c] of anchors){
          if(a-last>EPS){
            // Preview a candidate only if directly adjacent to a supported span.
            let start=a,end=last;
            stats.maxOverhang=Math.max(stats.maxOverhang,a-last);
            add('candidate',start,end,y,wave(start,end,y,z,amplitude,wavelength));
          }
          add('supported',a,c,y);last=c;
        }
        if(hi-last>EPS){stats.maxOverhang=Math.max(stats.maxOverhang,hi-last);add('candidate',last,hi,y,wave(last,hi,y,z,amplitude,wavelength));}
      }
    }
    return {z,height:h,spacing:step,amplitude,wavelength,bounds:b,current,previous,paths,stats,simulationOnly:true};
  }
  // Join plane/triangle intersection segments into closed perimeter loops.
  function contours(segments){
    const key=p=>p.slice(0,2).map(v=>Math.round(v*100000)).join(',');
    const adjacency=new Map(),edges=segments.map((p,i)=>({p,i,key:p.map(key)})),used=new Set();
    for(const e of edges)for(const k of e.key){if(!adjacency.has(k))adjacency.set(k,[]);adjacency.get(k).push(e);}
    const loops=[];
    for(const e of edges){
      if(used.has(e.i))continue;
      used.add(e.i);const points=[e.p[0],e.p[1]],start=e.key[0];let end=e.key[1];
      while(end!==start){
        const next=(adjacency.get(end)||[]).find(x=>!used.has(x.i));
        if(!next)throw Error('Open mesh contour. Repair STL before G-code export.');
        used.add(next.i);const k=next.key[0]===end?1:0;points.push(next.p[k]);end=next.key[k];
      }
      if(points.length>=4){points[points.length-1]=points[0];loops.push(points);}
    }return loops;
  }
  function gcode(mesh,config={}){
    const defaults={height:.2,width:.42,filament:1.75,printSpeed:45,travelSpeed:120,nozzleTemp:200,bedTemp:55,infill:20,bedX:220,bedY:220,bedZ:250,skins:3};
    const o={...defaults,...config};
    for(const [k,v] of Object.entries(defaults))if(!Number.isFinite(o[k]))throw Error('Invalid '+k);
    const limits={height:[.08,.4],width:[.2,.9],filament:[1.5,3],printSpeed:[5,120],travelSpeed:[10,200],nozzleTemp:[170,250],bedTemp:[0,100],infill:[0,100],bedX:[20,500],bedY:[20,500],bedZ:[10,500],skins:[1,6]};
    for(const [k,[a,b]] of Object.entries(limits))if(o[k]<a||o[k]>b)throw Error(k+' outside prototype limits');
    const b=bounds(mesh),margin=5,n=Math.ceil(b.size[2]/o.height);
    if(b.size[0]+2*margin+o.width>o.bedX||b.size[1]+2*margin+o.width>o.bedY||b.size[2]+.3>o.bedZ)throw Error('Model does not fit configured build volume with margins');
    if(n>2000)throw Error('Too many layers for this prototype');
    if(b.size[2]<.08)throw Error('Model is too thin for this prototype');
    const f=v=>Number(v.toFixed(5)).toString(),area=Math.PI*(o.filament/2)**2;
    const out=['; slicer-no-supports — GENERIC MARLIN-STYLE PLANAR PROTOTYPE','; Not tested on a physical printer. Review in a G-code viewer and adapt to the target machine.','; No supports generated. Wave preview is not exported.','; model: '+b.size.map(v=>f(v)).join(' x ')+' mm','G21 ; millimeters','G90 ; absolute XYZ','M83 ; relative extrusion','M140 S'+f(o.bedTemp),'M104 S'+f(o.nozzleTemp),'G28 ; home','M190 S'+f(o.bedTemp),'M109 S'+f(o.nozzleTemp),'G92 E0'];
    let paths=0,extruded=0,seconds=0,previous=null,overhangRows=0;
    for(let i=0;i<n;i++){
      const low=i*o.height,high=Math.min(b.size[2],low+o.height),lh=high-low,z=high+b.min[2],mid=(low+high)/2+b.min[2];
      if(lh<1e-8)continue;
      const segments=cut(mesh,mid),loops=contours(segments),pathsForLayer=[];
      for(const points of loops)pathsForLayer.push({kind:'WALL',points});
      const dense=i<o.skins||i>=n-o.skins,density=dense?100:o.infill;
      if(density>0){
        const flip=i%2===1,exchange=p=>flip?[p[1],p[0],p[2]]:p;
        const scan=segments.map(seg=>seg.map(exchange)),min=flip?b.min[0]:b.min[1],max=flip?b.max[0]:b.max[1],spacing=o.width*100/density;
        let row=0;
        for(let y=min+spacing/2;y<max;y+=spacing,row++){
          const slice=spans(scan,y);if(slice.open)throw Error('Open mesh scanline');
          for(const [a,c] of slice.list){
            let start=a+o.width*.5,end=c-o.width*.5;if(end-start<.05)continue;
            let points=[[start,y,mid],[end,y,mid]].map(exchange);if(row%2)points.reverse();
            pathsForLayer.push({kind:dense?'SKIN':'INFILL',points});
          }
        }
      }
      // Sample prior nominal layer for a conservative overhang warning.
      if(i>0){
        const prior=cut(mesh,Math.max(b.min[2]+EPS,mid-o.height));
        const step=Math.max(o.width,b.size[1]/100);
        for(let y=b.min[1]+step/2;y<b.max[1];y+=step){
          const a=spans(segments,y).list,p=spans(prior,y).list;
          if(a.some(([lo,hi])=>!p.some(([l,r])=>lo>=l-o.width*.55&&hi<=r+o.width*.55)))overhangRows++;
        }
      }
      out.push(';LAYER:'+i,';Z:'+f(z));
      for(const path of pathsForLayer){
        if(++paths>250000)throw Error('Toolpath limit exceeded');
        const toBed=p=>[p[0]-b.min[0]+margin,p[1]-b.min[1]+margin,z];
        const pts=path.points.map(toBed),start=pts[0];
        // Small Z lift during travel; no printer-specific retraction or firmware macros.
        const lift=z+.2;
        if(lift>o.bedZ)throw Error('Travel exceeds build height');
        out.push(';TYPE:'+path.kind,'G0 Z'+f(lift)+' F'+f(Math.min(600,o.travelSpeed*60)),'G0 X'+f(start[0])+' Y'+f(start[1])+' F'+f(o.travelSpeed*60),'G0 Z'+f(z)+' F'+f(Math.min(600,o.travelSpeed*60)));
        if(previous)seconds+=Math.hypot(start[0]-previous[0],start[1]-previous[1])/o.travelSpeed;
        let last=start;
        for(const p of pts.slice(1)){
          const d=Math.hypot(p[0]-last[0],p[1]-last[1]);if(d<EPS)continue;
          const e=d*o.width*lh/area;extruded+=e;seconds+=d/o.printSpeed;
          out.push('G1 X'+f(p[0])+' Y'+f(p[1])+' E'+f(e)+' F'+f(o.printSpeed*60));last=p;
        }
        previous=last;
      }
    }
    out.push('M104 S0','M140 S0','M107','M84','; END');
    return {text:out.join('\n')+'\n',stats:{layers:n,paths,filamentMm:extruded,estimatedMotionSeconds:seconds,overhangRows}};
  }
  return {box,demo,bounds,parseSTL,cut,spans,wave,plan,contours,gcode};
});
