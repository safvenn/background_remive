const assert=require("node:assert/strict"),C=require("./core.js");
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
const m=C.rotation(37,12),a=C.ray(100,50,320,240,65),b=C.ray(230,170,320,240,65),pose=C.poseFromPair(a,b,C.mul(m,a),C.mul(m,b));
m.forEach((row,i)=>row.forEach((v,j)=>close(v,pose[i][j])));
const p=C.hull([[0,0],[10,10],[0,10],[10,0]]);
assert.equal(C.area(p),100);assert.equal(C.inside(p,5,5),true);assert.equal(C.inside(p,15,5),false);
const data=new Uint8ClampedArray(32*16*4).fill(120);
for(let i=3;i<data.length;i+=4)data[i]=255;
const r=C.render({width:32,height:16,data},16,12,65,C.rotation(180,0));
assert.equal(r.length,16*12*4);assert.equal(r[0],120);assert.equal(r[3],255);
console.log("Geometry, rotation recovery, polygon and projection tests passed");

assert.deepEqual(C.coverCrop(1920,1080,640,480),{x:240,y:0,w:1440,h:1080});
assert.deepEqual(C.coverCrop(480,640,480,640),{x:0,y:0,w:480,h:640});
assert.throws(()=>C.coverCrop(0,640,480,640));
console.log("Fixed background aspect-ratio checks passed");
