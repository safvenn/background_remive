/* Spherical capture: inverse projection with overlap feathering. */
(function(g){"use strict";
const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI;
function mul(a,b){return a.map(row=>b[0].map((_,j)=>row.reduce((s,x,k)=>s+x*b[k][j],0)))}
function sensorPose(alpha,beta,gamma){
  if(![alpha,beta,gamma].every(Number.isFinite))return null;
  const a=rad(alpha),b=rad(beta),c=rad(gamma),ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cc=Math.cos(c),sc=Math.sin(c);
  const device=mul(mul([[ca,-sa,0],[sa,ca,0],[0,0,1]],[[1,0,0],[0,cb,-sb],[0,sb,cb]]),[[cc,0,sc],[0,1,0],[-sc,0,cc]]);
  // W3C earth east/north/up -> panorama east/down/north; rear camera in portrait.
  return mul(mul([[1,0,0],[0,0,-1],[0,1,0]],device),[[1,0,0],[0,-1,0],[0,0,-1]]);
}
function manualPose(yaw,pitch){const a=rad(yaw),b=rad(pitch),c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),e=Math.sin(b);return [[c,s*e,s*d],[0,d,-e],[-s,c*e,c*d]]}
function direction(p){return [p[0][2],p[1][2],p[2][2]]}
function angles(p){const d=direction(p);return {yaw:(deg(Math.atan2(d[0],d[2]))+360)%360,pitch:deg(Math.atan2(-d[1],Math.hypot(d[0],d[2])))}}
function distance(a,b){return deg(Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2]))))}
function grid(fov,aspect){
  const vf=deg(2*Math.atan(Math.tan(rad(fov)/2)/aspect)),dy=Math.min(45,Math.max(12,fov*.60)),dp=Math.min(45,Math.max(12,vf*.60)),rows=Math.ceil(180/dp),out=[];
  for(let row=0;row<=rows;row++){const pitch=-90+180*row/rows,n=Math.max(1,Math.ceil(360*Math.cos(rad(pitch))/dy));for(let col=0;col<n;col++)out.push({yaw:Math.round(360*col/n)%360,pitch:Math.round(pitch)})}
  return out.sort((a,b)=>Math.abs(a.pitch)-Math.abs(b.pitch)||a.pitch-b.pitch||a.yaw-b.yaw);
}
class Stitcher{
  constructor(w=1024,h=512){this.width=w;this.height=h;this.count=0;this.covered=0;this.rgb=new Float32Array(w*h*3);this.weights=new Float32Array(w*h);this.rays=new Float32Array(w*h*3);
    for(let y=0;y<h;y++){const lat=(.5-(y+.5)/h)*Math.PI,cl=Math.cos(lat),sl=Math.sin(lat);for(let x=0;x<w;x++){const lon=((x+.5)/w-.5)*2*Math.PI,k=(y*w+x)*3;this.rays[k]=cl*Math.sin(lon);this.rays[k+1]=-sl;this.rays[k+2]=cl*Math.cos(lon)}}}
  add(image,pose,fov){const w=image.width,h=image.height,src=image.data,f=w/(2*Math.tan(rad(fov)/2)),cx=(w-1)/2,cy=(h-1)/2;
    if(w<2||h<2||!Number.isFinite(f)||f<=0)throw Error("Invalid capture");
    for(let i=0;i<this.weights.length;i++){const k=i*3,x=this.rays[k],y=this.rays[k+1],z=this.rays[k+2],dx=pose[0][0]*x+pose[1][0]*y+pose[2][0]*z,dy=pose[0][1]*x+pose[1][1]*y+pose[2][1]*z,dz=pose[0][2]*x+pose[1][2]*y+pose[2][2]*z;if(dz<=0)continue;
      const u=f*dx/dz+cx,v=f*dy/dz+cy;if(u<0||v<0||u>w-1||v>h-1)continue;
      const edge=Math.min(u,w-1-u,v,h-1-v),weight=Math.max(.01,Math.min(1,edge/(Math.min(w,h)*.15)))*dz*dz;
      const x0=Math.floor(u),y0=Math.floor(v),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),a=u-x0,b=v-y0;
      const i0=(y0*w+x0)*4,i1=(y0*w+x1)*4,i2=(y1*w+x0)*4,i3=(y1*w+x1)*4;
      if(this.weights[i]===0)this.covered++;
      this.weights[i]+=weight;
      for(let c=0;c<3;c++)this.rgb[k+c]+=weight*((1-b)*((1-a)*src[i0+c]+a*src[i1+c])+b*((1-a)*src[i2+c]+a*src[i3+c]));
    }this.count++;
  }
  coverage(){return this.covered/this.weights.length*100}
  pixels(){const out=new Uint8ClampedArray(this.weights.length*4);for(let i=0;i<this.weights.length;i++){const weight=this.weights[i];if(weight){for(let c=0;c<3;c++)out[i*4+c]=this.rgb[i*3+c]/weight;out[i*4+3]=255}}return out}
}
const api={Stitcher,sensorPose,manualPose,direction,angles,distance,grid};if(typeof module!=="undefined")module.exports=api;else g.OCapture=api;
})(globalThis);