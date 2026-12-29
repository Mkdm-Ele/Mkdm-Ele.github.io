import {smoothStep} from './go2-motion.js';

// Presentation gestures, separate from the recorded locomotion clips.
export const greetingDuration=2.9;
const envelope=(t,start,up,down,end)=>smoothStep((t-start)/(up-start))*smoothStep((end-t)/(end-down));

export function greetGo2(t,root,angles){
 const lean=envelope(t,0,.56,2.34,greetingDuration);
 const lift=envelope(t,.32,.89,2.10,2.58);
 const wave=envelope(t,.89,1.08,1.90,2.10)*Math.sin((t-.89)*Math.PI*4/1.21);
 const back=.049*lean,side=.036*lean;
 root.position.x=-back;
 root.position.z=-side;
 // Inverse kinematics keeps the three supporting pads planted during the shift.
 for(let i=0;i<4;i++){
  const hip=i%2?-.0955:.0955;
  const x=back;
  const y=hip-side;
  const depth=.426*Math.cos(.7)-.018*lean;
  const length=Math.sqrt(y*y+depth*depth-hip*hip);
  const bend=Math.acos(Math.min(1,Math.hypot(x,length)/.426));
  angles[3*i]=Math.atan2(y,depth)-Math.atan2(hip,length);
  angles[3*i+1]=bend-Math.atan2(x,length);
  angles[3*i+2]=-2*bend;
  if(i===1){
   // Hold the hip and thigh still at the top. Only the calf swings.
   angles[3]+=(-.18-angles[3])*lift;
   angles[4]+=(-.12-angles[4])*lift;
   angles[5]+=(-2.05-angles[5])*lift+.52*wave;
  }
 }
}

export function greetG1(t,rest,out){
 const raise=envelope(t,.08,.89,2.06,2.84);
 const wave=envelope(t,.71,1,1.96,2.18)*Math.sin((t-.92)*11.2);
 out.set(rest);
 out[12]-=.18*envelope(t,0,.7,2.1,greetingDuration);
 out[17]-=1.33*raise;
 out[18]-=.65*raise+.09*wave;
 out[19]-=.6*raise+.33*wave;
 out[20]-=1.28*envelope(t,.2,.92,2.,2.68)+.12*wave;
 return raise;
}
