/* Regression tests for native photo picker visibility changes. */
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const handlers={},winHandlers={},elements=new Map();
const context={drawImage(){},clearRect(){},save(){},restore(){},beginPath(){},arc(){},fill(){},stroke(){},translate(){},scale(){}};
function element(id){if(!elements.has(id))elements.set(id,{id,style:{},hidden:false,width:640,height:480,readyState:2,videoWidth:640,videoHeight:480,paused:false,getContext:()=>context,addEventListener(n,fn){this[n]=fn},removeAttribute(){},play:async()=>{},getTracks:()=>[]});return elements.get(id)}
const document={hidden:false,getElementById:element,createElement:()=>element("canvas"),addEventListener:(n,f)=>handlers[n]=f};
const window={OC:require("./core.js"),addEventListener:(n,f)=>winHandlers[n]=f};
let stopped=0,played=0;
const sandbox={document,window,console,performance:{now:()=>100},setTimeout:()=>1,clearTimeout(){},requestAnimationFrame(){},navigator:{},URL:{},Image:function(){},Promise};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(__dirname+"/app.js","utf8"),sandbox);
const run=s=>vm.runInContext(s,sandbox);
sandbox.testStream={getTracks:()=>[{stop:()=>stopped++}],getVideoTracks:()=>[{readyState:"live",muted:false}]};
element("video").play=async()=>{played++};
(async()=>{
run("active=true;stream=testStream");element("fixedFile").click();document.hidden=true;handlers.visibilitychange();
assert.equal(stopped,0);assert.equal(run("active"),true);
document.hidden=false;handlers.visibilitychange();element("fixedFile").cancel();await Promise.resolve();await Promise.resolve();assert.equal(played,1);assert.equal(run("active"),true);
document.hidden=true;handlers.visibilitychange();assert.equal(stopped,1);assert.equal(run("active"),false);
document.hidden=false;run("active=true;stream=testStream;fixedSource={width:640,height:480};fixedKind='upload'");run("stop()");assert.ok(run("fixedSource"));assert.equal(stopped,2);
console.log("Photo picker camera lifecycle and retained background regression tests passed");
})().catch(e=>{console.error(e);process.exitCode=1});
