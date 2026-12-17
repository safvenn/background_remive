const assert=require("node:assert/strict"),P=require("./pano-core.js"),C=require("./core.js");
const s=new P.Stitcher(128,64),data=new Uint8ClampedArray(64*64*4);
for(let i=0;i<data.length;i+=4){data[i]=120;data[i+1]=30;data[i+2]=80;data[i+3]=255}
s.add({width:64,height:64,data},P.manualPose(0,0),90);assert.ok(s.coverage()>5&&s.coverage()<50);
const p=s.pixels(),center=(32*128+64)*4;assert.equal(p[center],120);assert.equal(p[center+3],255);assert.equal(p[3],0);
const rendered=C.render({width:128,height:64,data:p},32,32,60,C.rotation(180,0));assert.equal(rendered[3],0);
for(const pose of [P.manualPose(90,0),P.manualPose(180,0),P.manualPose(270,0),P.manualPose(0,90),P.manualPose(0,-90)])s.add({width:64,height:64,data},pose,100);
assert.ok(s.coverage()>99);assert.equal(s.count,6);
const d=P.angles(P.sensorPose(0,90,0));assert.ok(Math.abs(d.pitch)<1e-6);assert.ok(P.distance(P.direction(P.manualPose(0,0)),P.direction(P.manualPose(90,0)))>89);
assert.equal(P.sensorPose(null,90,0),null);assert.ok(P.grid(65,.75).length>12);console.log("Panorama projection, coverage, sensor orientation and transparent gaps passed");