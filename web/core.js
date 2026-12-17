/* Pure geometry shared by worker, UI and Node tests. Camera axes: x right, y down, z forward. */
(function(g){
"use strict";
const rad=x=>x*Math.PI/180, dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
unit=a=>{const n=Math.hypot(...a);return n>1e-9?a.map(x=>x/n):null},
mul=(m,v)=>[dot(m[0],v),dot(m[1],v),dot(m[2],v)];
function rotation(yaw,pitch){const a=rad(yaw),b=rad(pitch),c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),e=Math.sin(b);return [[c,s*e,s*d],[0,d,-e],[-s,c*e,c*d]]}
function ray(x,y,w,h,fov){const f=w/(2*Math.tan(rad(fov)/2));return unit([(x-(w-1)/2)/f,(y-(h-1)/2)/f,1])}
function basis(a,b){const z=unit(cross(a,b));return z?[a, cross(z,a),z]:null}
function poseFromPair(l1,l2,r1,r2){const l=basis(l1,l2),r=basis(r1,r2);if(!l||!r)return null;return [0,1,2].map(i=>[0,1,2].map(j=>r[0][i]*l[0][j]+r[1][i]*l[1][j]+r[2][i]*l[2][j]))}
function render(p,w,h,fov,m){const out=new Uint8ClampedArray(w*h*4),f=w/(2*Math.tan(rad(fov)/2));const pw=p.width,ph=p.height,data=p.data;
for(let y=0;y<h;y++){const yy=(y-(h-1)/2)/f;for(let x=0;x<w;x++){const xx=(x-(w-1)/2)/f,dx=m[0][0]*xx+m[0][1]*yy+m[0][2],dy=m[1][0]*xx+m[1][1]*yy+m[1][2],dz=m[2][0]*xx+m[2][1]*yy+m[2][2];const sx=((Math.atan2(dx,dz)/(2*Math.PI)+.5)*pw-.5+pw)%pw,sy=Math.max(0,Math.min(ph-1,(.5-Math.atan2(-dy,Math.hypot(dx,dz))/Math.PI)*ph-.5));const x0=Math.floor(sx),x1=(x0+1)%pw,y0=Math.floor(sy),y1=Math.min(y0+1,ph-1),a=sx-x0,b=sy-y0,k=(y*w+x)*4;const i0=(y0*pw+x0)*4,i1=(y0*pw+x1)*4,i2=(y1*pw+x0)*4,i3=(y1*pw+x1)*4;const a0=(1-b)*(1-a)*data[i0+3],a1=(1-b)*a*data[i1+3],a2=b*(1-a)*data[i2+3],a3=b*a*data[i3+3],alpha=a0+a1+a2+a3;for(let c=0;c<3;c++)out[k+c]=alpha?(a0*data[i0+c]+a1*data[i1+c]+a2*data[i2+c]+a3*data[i3+c])/alpha:0;out[k+3]=alpha}}
return out}
function hull(points){const p=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(p.length<3)return [];const a=[],b=[];for(const q of p){while(a.length>1&&turn(a[a.length-2],a[a.length-1],q)<=0)a.pop();a.push(q)}for(const q of p.slice().reverse()){while(b.length>1&&turn(b[b.length-2],b[b.length-1],q)<=0)b.pop();b.push(q)}return a.slice(0,-1).concat(b.slice(0,-1))}
function area(p){return Math.abs(p.reduce((s,q,i)=>{const n=p[(i+1)%p.length];return s+q[0]*n[1]-q[1]*n[0]},0))/2}
function inside(p,x,y){if(p.length<3)return false;let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!=(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes}
function coverCrop(sw,sh,dw,dh){if(![sw,sh,dw,dh].every(v=>Number.isFinite(v)&&v>0))throw new Error("Invalid image dimensions");const scale=Math.max(dw/sw,dh/sh),w=dw/scale,h=dh/scale;return {x:(sw-w)/2,y:(sh-h)/2,w,h}}
const api={dot,cross,unit,mul,rotation,ray,poseFromPair,render,hull,area,inside,coverCrop};if(typeof module!=="undefined")module.exports=api;else g.OC=api;
})(globalThis);