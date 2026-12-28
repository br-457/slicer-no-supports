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
  return {box,demo,bounds,parseSTL,cut,spans,wave,plan};
});
