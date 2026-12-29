import * as THREE from 'three';

// One fine ground ring with a short travelling copper accent.
export function createTurntable(grid,key,fill,ground){
 const clock={value:0};
 const material=new THREE.ShaderMaterial({
  uniforms:{clock},transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:`
   varying vec2 point;
   void main(){
    point=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }
  `,
  fragmentShader:`
   varying vec2 point;
   uniform float clock;
   void main(){
    float radius=length(point);
    float pixel=max(fwidth(radius),.0001);
    float angle=atan(point.y,point.x)+.65+.26*clock;
    float accent=smoothstep(.955,.993,cos(angle));
    float width=mix(.0015,.0038,accent);
    float coverage=clamp(.5+(width-abs(radius-.405))/pixel,0.,1.)*min(1.,2.*width/pixel);
    vec3 color=mix(vec3(.41,.50,.57),vec3(.86,.40,.19),accent);
    gl_FragColor=vec4(color,coverage*mix(.47,.92,accent));
   }
  `
 });
 const plate=new THREE.Mesh(new THREE.PlaneGeometry(.86,.86),material);
 plate.rotation.x=-Math.PI/2;
 plate.position.y=.0015;
 grid.add(plate);

 const cool=new THREE.Color(0xf2f7ff),warm=new THREE.Color(0xfff2df);
 let seconds=0;
 function update(dt,nav,reduced){
  if(!nav&&!reduced)seconds+=Math.min(.1,dt);
  const t=reduced?0:seconds;
  clock.value=t;
  // The navigation recording keeps its original fixed lighting.
  if(nav){
   key.position.set(7,9,3);
   key.color.set(0xffffff);
   key.intensity=2;
   fill.intensity=.6;
   ground.material.opacity=.09;
   return;
  }
  const phase=t*Math.PI*2/32;
  const sweep=Math.sin(phase);
  key.position.set(1+.90*sweep,2.5,1.5+.42*Math.cos(phase));
  key.color.lerpColors(cool,warm,.5+.5*sweep);
  key.intensity=2.08+.14*sweep;
  fill.intensity=.63-.08*sweep;
  ground.material.opacity=.10+.016*Math.sin(phase+.8);
 }
 return update;
}
