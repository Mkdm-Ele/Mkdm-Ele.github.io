varying vec2 coord;
uniform sampler2D oldColor,newColor,oldNormal,newNormal;
uniform vec2 pixel;
uniform float time,aspect;

const vec3 steel=vec3(.60,.69,.76);
const vec3 ivory=vec3(1.,.954,.864);
const vec3 copper=vec3(.84,.57,.37);

float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float pulse(float a,float b,float c,float d){
 return smoothstep(a,b,time)*(1.-smoothstep(c,d,time));
}
float line(float distance,float radius){
 return 1.-smoothstep(radius,radius+pixel.y,abs(distance));
}

// Aspect-correct coordinates in units of viewport height.
vec3 consoleGrid(vec2 p,float phase){
 float r=length(p);
 vec3 bg=mix(vec3(.103,.12,.137),vec3(.19,.225,.25),exp(-4.5*r*r));
 vec2 cell=abs(fract(p*12.+.5)-.5)/12.;
 bg+=steel*(.028*line(min(cell.x,cell.y),.0003)+.105*line(max(cell.x,cell.y),.002));
 vec2 base=(p+vec2(0.,.34))*vec2(1.,3.8);
 float radius=length(base);
 float angle=atan(base.y,base.x);
 float ring=.32+.12*phase;
 float sector=step(.52,sin(angle*3.-time*13.));
 float marks=step(.4,sin(angle*104.+time*9.));
 bg+=steel*(line(radius-ring,.002)*(.13+.46*sector)+line(radius-ring-.028,.006)*.37*marks);
 bg+=copper*line(radius-ring+.022,.004)*smoothstep(.89,.99,cos(angle+time*8.));
 return bg;
}

// Use the actual mesh normals for contour, rim light and the etched seams.
vec4 decode(sampler2D colors,sampler2D normals,vec2 uv,vec2 p,float strength,float split,float power,float activation){
 vec4 color=texture2D(colors,uv);
 vec4 n=texture2D(normals,uv);
 // Suppress the photographed grid while the holographic dial is visible.
 color*=mix(1.,n.a,power);
 vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
 float edge=max(length(texture2D(normals,uv+dx)-texture2D(normals,uv-dx)),
                length(texture2D(normals,uv+dy)-texture2D(normals,uv-dy)));
 vec2 normalXY=2.*n.xy/max(n.a,.001)-1.;
 float rim=pow(1.-sqrt(max(0.,1.-dot(normalXY,normalXY))),2.);
 float phase=n.b/max(n.a,.001);
 float delta=phase-mix(-.07,1.15,smoothstep(.42,.96,time));
 float reveal=smoothstep(-.065,.018,delta);
 strength=mix(strength,reveal,activation);
 float bands=.91+.09*sin(p.y*510.);
 float ink=smoothstep(.12,.85,edge);
 vec3 light=vec3(.16,.205,.24)+steel*(.23*n.g+.46*rim);
 light=mix(light,vec3(.88,.90,.91),ink)*bands;
 vec4 draft=vec4(light,1.)*max(n.a,ink);
 // Color-separated afterimages only on the breaking contours.
 vec2 shift=vec2(.029*split/aspect,0.);
 float red=texture2D(normals,uv-shift).a;
 float blue=texture2D(normals,uv+shift).a;
 draft.rgb+=(copper*red+steel*blue)*(.28+.32*split)*(1.-n.a);
 draft.a=max(draft.a,.65*max(red,blue));
 vec4 result=mix(color,draft,strength);
 // Run the light along the shell and joint seams. The front arrives at
 // the silhouette first and leaves a warm afterglow on the solid material.
 float wave=delta-.055*rim;
 float trail=exp(-abs(wave+.065)*6.5);
 float core=exp(-abs(wave)*72.);
 float seam=max(ink,.83*rim);
 float energy=activation*n.a*pulse(.43,.51,.86,.96);
 vec3 arc=vec3(.72,.65,.53)*(.85*trail+1.35*core)*seam;
 arc+=ivory*(.055*trail+.21*core)+ivory*core*(.26+seam);
 result.rgb=mix(result.rgb,ivory,1.-exp(-energy*arc*1.7));
 return result;
}

// Sample only nearby silhouette pixels for a soft, local corona. A blank
// gap between limbs stays dark outside this few-pixel falloff.
float corona(vec2 uv,float progress){
 vec4 n=texture2D(newNormal,uv);
 return n.a*exp(-abs(n.b/max(n.a,.001)-progress)*9.);
}

void main(){
 vec2 p=(coord-.5)*vec2(aspect,1.);
 float power=pulse(.0,.19,.78,1.);
 float burst=pulse(.19,.36,.38,.56);
 float swap=smoothstep(.29,.48,time);
 // Break the silhouettes into addressable rows. A fixed seed lets the
 // incoming pieces travel back along their paths without random flicker.
 float row=floor(p.y*105.);
 float seed=hash(vec2(row,8.));
 float jitter=(seed-.5)*step(.57,hash(vec2(row,4.)));
 float tear=jitter*.38*burst;
 vec2 offset=vec2(tear/aspect,0.);
 vec2 source=.5+(coord-.5)*(1.+.085*swap)+offset;
 vec2 target=.5+(coord-.5)*(1.+.10*(1.-swap))-offset;
 vec4 a=decode(oldColor,oldNormal,source,p,smoothstep(0.,.17,time),burst,power,0.);
 vec4 b=decode(newColor,newNormal,target,p,1.,burst,power,1.);
 vec4 model=mix(a,b,smoothstep(.29,.48,time+.085*(seed-.5)*burst));
 vec3 bg=consoleGrid(p,swap);
 // Shards originate on the real silhouettes and scatter out along the rows.
 vec2 cells=vec2(110.,150.);
 vec2 id=floor(p*cells);
 float noise=hash(id);
 vec2 origin=(id+.5)/cells;
 origin.x/=1.+1.85*burst*noise;
 vec2 sampleUV=origin/vec2(aspect,1.)+.5;
 float hit=mix(texture2D(oldNormal,sampleUV).a,texture2D(newNormal,sampleUV).a,swap);
 float bits=step(.72,noise)*hit*burst*(1.-smoothstep(.35,.49,abs(p.x)/aspect));
 bg=mix(bg,mix(steel,copper,step(.96,noise)),bits*.84);
 vec4 result=model+vec4(bg,1.)*power*(1.-model.a);
 float charge=pulse(.45,.54,.85,.96);
 if(charge>0. && model.a<1.){
  float progress=mix(-.07,1.15,smoothstep(.42,.96,time));
  vec2 r=vec2(.010/aspect,.010);
  float glow=corona(target+vec2(r.x,0.),progress)+corona(target-vec2(r.x,0.),progress)
            +corona(target+vec2(0.,r.y),progress)+corona(target-vec2(0.,r.y),progress);
  result.rgb+=ivory*glow*charge*(1.-model.a)*.145;
 }
 // Match the resting viewport's feathered edges when the panel fades away.
 float mask=smoothstep(0.,.1,min(coord.x,1.-coord.x));
 gl_FragColor=result*mix(mask,1.,max(power,step(aspect,1.5)));
}
