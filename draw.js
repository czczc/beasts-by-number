/* Drawing: WebGL2, no library and no picture files. Light has two tones, the ink line is one width,
   and eyes, markings and fur strokes are curves worked out for each pixel. */
(function () {
'use strict';
const { N, mix, clamp, step, vec, random } = CORE;
const { sub, cross, norm, dot } = vec;

const NOISE = `
float hash(vec2 p){ uvec2 q=uvec2(ivec2(floor(p)))*uvec2(1597334673U,3812015801U); uint n=(q.x^q.y)*1597334673U; return float(n>>8)/16777215.; }
float hash3(vec3 p){ uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334673U,3812015801U,2798796415U); uint n=(q.x^q.y^q.z)*1597334673U; return float(n>>8)/16777215.; }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float noise3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1);
 return mix(mix(mix(hash3(i),hash3(i+e.yxx),f.x),mix(hash3(i+e.xyx),hash3(i+e.yyx),f.x),f.y),mix(mix(hash3(i+e.xxy),hash3(i+e.yxy),f.x),mix(hash3(i+e.xyy),hash3(i+e.yyy),f.x),f.y),f.z); }
float fbm(vec2 p){ return noise(p)*.5+noise(p*2.03+7.1)*.27+noise(p*4.1+3.3)*.15+noise(p*8.3+1.7)*.08; }
`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
const WORLD = `
uniform vec3 uTop,uMid,uLow,uCloudA,uCloudB,uHillA,uHillB,uGrassA,uGrassB,uPath,uKeyTint,uShadeTint,uKey; uniform float uNight,uTime,uTravel;
uniform mat4 uView; uniform vec3 uEyeAt; uniform mat4 uSun; uniform sampler2DShadow uShadow; uniform vec4 uSeason; /* autumn, snow, rain, width of the path */
`;
const LAND = `
float trail(vec2 w){ return abs(w.x+(noise(vec2(w.y*.35,2.))-.5)*.35)-uSeason.w; }
float land(vec2 w,float x){ float a=smoothstep(2.2,16.,abs(x)); return a*((noise(w*.045)-.25)*2.6+(noise(w*.13+9.)-.5)*.7)+smoothstep(14.,90.,abs(x))*5.*noise(w*.02+4.); }
float sunlit(vec3 p){ vec4 s=uSun*vec4(p,1.); vec3 q=s.xyz*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.; float e=1./1800.;
 return (texture(uShadow,q+vec3(e,0,0))+texture(uShadow,q-vec3(e,0,0))+texture(uShadow,q+vec3(0,e,0))+texture(uShadow,q-vec3(0,e,0)))*.25; }
vec3 haze(vec3 c,float d){ return mix(c,mix(uLow,uHillA,.35),smoothstep(12.,120.,d)*.92); }
vec3 meadow(vec2 w,float x){ float b=noise(w*.22)*.6+noise(w*.8+4.)*.4; vec3 c=mix(uGrassB,uGrassA,smoothstep(.34,.62,b)); return c; }
float cloudShade(vec2 w){ return smoothstep(.50,.56,noise(w*.055+vec2(uTime*.02,0.))); }
`;

// ------------------------------------------------------------------ the beast
const SKIN = `
uniform sampler2D uBones;
vec3 put(vec4 v){ vec3 o=vec3(0.); for(int i=0;i<4;i++){ float w=aWeight[i]; if(w<=0.) continue; int b=int(aBone[i]); o+=w*vec3(dot(texelFetch(uBones,ivec2(0,b),0),v),dot(texelFetch(uBones,ivec2(1,b),0),v),dot(texelFetch(uBones,ivec2(2,b),0),v)); } return o; }
`;
const BEAST_V = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aPaint; layout(location=3) in uvec4 aBone; layout(location=4) in vec4 aWeight; layout(location=5) in vec4 aMisc;
uniform mat4 uView; uniform vec3 uEyeAt,uAt; uniform float uInk,uPixel; ${SKIN}
out vec3 vAt,vN,vPaint,vRestN; out vec4 vMisc; flat out vec3 vBone;
vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); }
out vec3 vWeight;
void main(){ vec3 p=put(vec4(aPos,1.))+uAt, n=normalize(put(vec4(aNrm,0.)));
 if(uInk>0.){ p+=n*clamp(distance(p,uEyeAt)*uPixel*uInk*(abs(aMisc.x*255.-9.)<.5?.42:1.),.0003,.012); }
 vAt=p; vN=n; vPaint=aPaint; vRestN=aNrm; vMisc=aMisc; vMisc.x=aMisc.x*255.;
 vWeight=vec3(0.); for(int i=0;i<4;i++) vWeight+=aWeight[i]*(.25+.75*hue(fract(float(aBone[i])*.381966))); vBone=vec3(0.);
 gl_Position=uView*vec4(p,1.); }`;
const PAINT = `
uniform vec3 uCoat,uUnder,uMark,uIris; uniform float uSock,uStripe,uGlow,uTuft,uManeMark; uniform float uCat,uPoint,uSpot,uPatch,uWhite; uniform vec3 uNoseInk; uniform float uHappy,uPupil,uDog,uSaddle,uBrow,uDots,uMask; uniform vec4 uLocket; uniform vec4 uFeet[4]; uniform vec4 uToe; uniform vec4 uBody; /* leg, chest, back height, back length */
uniform vec3 uHead; uniform vec2 uHeadTurn; uniform float uHeadSize; uniform vec3 uEyeC,uEyeN,uNose; uniform vec4 uEyeS; /* size, slant, open, gaze */ uniform float uNight; uniform vec2 uGaze;
float fill(float d){ return clamp(.5-d/max(fwidth(d),1e-5),0.,1.); }
vec3 toHead(vec3 p){ p-=uHead; return vec3(p.x,p.y*uHeadTurn.x+p.z*uHeadTurn.y,-p.y*uHeadTurn.y+p.z*uHeadTurn.x)/uHeadSize-vec3(0.,.30,.55); }
float fur(vec3 p,float leg){ vec3 a=mix(vec3(70.,58.,13.),vec3(70.,12.,70.),leg); return noise3(p*a)*.65+noise3(p*a*2.1+3.)*.35-.5; }
/* broken rings, as a bengal wears them: the nearest of many scattered points */
float rosette(vec3 p,float small){ vec3 g=p*mix(vec3(17.,19.,13.),vec3(30.),small),i=floor(g); float best=9.,id=0.; for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec3 c=i+vec3(x,y,z); float r=hash3(c+7.); vec3 o=c+.5+.55*(vec3(hash3(c+1.),hash3(c+2.),hash3(c+3.))-.5); float d=length(g-o); if(d<best){ best=d; id=r; } }
 float a=noise3(p*41.+id*9.); float ring=abs(best-.34)-.135*uSpot+(a-.5)*.20; return mix(ring,best-.36*uSpot+(a-.5)*.16,max(small,step(mix(.72,-.1,uDots),id))); }
/* flat paint; glow comes back as the part that shines at night */
vec3 paint(float mat,vec3 p,vec3 n,vec4 misc,out float glow,out float head){
 float L=uBody.x,c=uBody.y; vec3 col=uCoat; glow=0.; head=0.; float leg=1.-smoothstep(L*.62,L*.80,p.y), f=fur(p,leg);
 if(mat<.5){
  vec3 q=toHead(p); bool isHead=q.z>-1.05&&q.y>-1.25&&p.z>uBody.w*.5; head=isHead?1.:0.;
  if(isHead){
   float low=-.06-q.y+uWhite*.30+smoothstep(.4,1.1,q.z)*.16-smoothstep(-.1,-1.02,q.z)*1.1+f*.13; col=mix(col,uUnder,fill(-low*1.));
   float brow=length((vec2(abs(q.x)-.33,q.y-.52))*vec2(1.,1.5))-.13+f*.04; if(q.z>.2&&uCat<.5) col=mix(col,uUnder,fill(brow)*(uDog>.5?uBrow:1.)); if(uWhite>.02){ float blaze=abs(q.x)-uWhite*mix(.16,.38,uDog)*smoothstep(1.0,.1,q.y)+f*.05; if(q.z>.2&&q.y<.75) col=mix(col,uUnder,fill(blaze)); }
   if(uStripe>.25&&q.y>.40&&q.z<.72){ float m=abs(abs(abs(q.x)-.26)-.0)-.055*smoothstep(.72,.25,q.z); m=min(m,abs(q.x)-.05*smoothstep(.6,.2,q.z)); float k=fill(m+f*.03)*step(-.75,q.z); col=mix(col,uMark,k); glow=k; }
  } else {
   float belly=-n.y*.62+(uBody.z-p.y)/c*.30-.52+f*.42; float front=n.z*.8+(uBody.z-p.y)/c*.25-.62+f*.4; front-=1.5*smoothstep(uBody.w*.46,uBody.w*.20,p.z); if(p.z>uBody.w*.5) front=max(front,-n.y*.9-.05+f*.4+n.z*.2);
   belly+=uWhite*1.15; front+=uWhite*.9; float inner=-sign(p.x)*n.x*.9-.42+f*.3+uWhite*(1.5*smoothstep(L*.85,L*.35,p.y)+uDog*3.2*smoothstep(L*.66,L*.34,p.y)); float u=mix(max(belly,front),inner,smoothstep(L*.75,L*.55,p.y)); col=mix(col,uUnder,fill(-u*.05));
   if(uStripe>.02){ float back=toHead(p).z; float a=p.z*(mix(27.,56.,uCat)/uBody.w*.75)*(1.-.75*leg*uCat)+noise(vec2(p.y*9.,p.z*5.))*2.4+leg*p.y*34.*(1.)/(L/.5); float w=mix(-.2,.62,uStripe)*smoothstep(-.15,.45,n.y*.4+(p.y-uBody.z)/c*.35+.45+leg*.35)*(.75+.5*noise(vec2(p.z*13.,p.y*7.)))*.86*(p.y>L*.8?smoothstep(-1.0,-1.5,back):1.); float s=sin(a)-(1.-w*1.15); float k=fill(-s*.02)*step(.05,w); col=mix(col,uMark,k); glow=k; }
  }
  if(uPatch>.02){ float a=noise3(p*vec3(5.2,5.6,4.6)+vec3(3.1,8.7,1.3))+f*.05, b=noise3(p*vec3(5.6,5.2,4.9)+vec3(21.,2.,14.))+f*.05; col=mix(col,uUnder,fill(mix(1.,.46,uPatch)-a)); col=mix(col,uMark,fill(mix(1.,.60,uPatch)-b)); }
  if(uSpot>.02){ float on=mix(1.,0.,smoothstep(.55,.8,-n.y+uWhite)); float small=max(max(leg,head),smoothstep(.35,.8,n.y)*.0); float d=rosette(p,step(.5,small)); if(head<.5||uDog>.5||toHead(p).y>.25&&toHead(p).z<.55) { vec3 in1=mix(col,uMark,.22); if(small<.5&&uDots<.5) col=mix(col,in1,fill(d-.12)*on); col=mix(col,uMark,fill(d)*on); } }
  if(uSaddle>.02&&head<.5){ float d=max((uBody.z-p.y)/c-mix(-1.,.62,uSaddle)+f*.55,(p.z-uBody.w*.50)*7.+f*.6); col=mix(col,uMark,fill(d*.1)); }
  if(uMask>.02&&head>.5){ vec3 q=toHead(p); float d=length((q-uNose-vec3(0.,-.06,-.36))*vec3(1.,1.02,.72))-.66*uMask+f*.14; col=mix(col,uMark,fill(d)); }
  if(uPoint>.02){ vec3 q=toHead(p); float k=head>.5?smoothstep(1.02,.52,length((q-vec3(0.,-.12,.92))*vec3(1.05,.95,.72))):max(smoothstep(L*.66,L*.18,p.y),smoothstep(.75,1.,n.y)*.10); col=mix(col,uMark,k*uPoint); }
  if(uLocket.w>.02){ vec3 d=p-uLocket.xyz; d=vec3(d.x*.8+d.y*.6,(d.y*.8-d.x*.6)*2.1,d.z*.6); float e=length(d)-uBody.y*.36*uLocket.w+f*.022; col=mix(col,vec3(.95,.92,.86),fill(e)*step(uBody.w*.2,p.z)); }
  float sock=p.y-uSock*L*(1.+f*.55); col=mix(col,uMark,fill(sock)*step(.01,uSock)*(1.-head));
 } else if(mat<1.5){ vec3 m=uCoat*mix(.80,1.05,misc.z); if(uPatch>.3) m=mix(uUnder,m,step(.5,hash(vec2(misc.w*90.,3.)))); col=mix(m,mix(uMark,uMark*1.25+.06,smoothstep(.3,1.,misc.z)),uManeMark); glow=uManeMark*.6*misc.z; }
 else if(mat<2.5){ float e=misc.z-.70-f*.16-.05*sin(p.x*90.+p.y*70.); vec3 tip=mix(uUnder,uMark,max(step(.3,uTuft),step(.3,uSaddle)*step(uWhite,.1))); if(uDog>.5&&uWhite<.1&&uSaddle<.3) tip=uCoat; if(uSaddle>.3) col=mix(col,uMark,fill(-(misc.z-.10-f*.2)*.1)); if(uSpot>.3&&uDots>.5) col=mix(col,uMark,fill(noise(vec2(misc.z*13.,p.x*30.+3.))*-1.+.60)); if(uTuft>.3) e=misc.z-.60-f*.1; if(uCat>.5){ float rings=max(uStripe,uSpot); tip=mix(uCoat,uMark,step(.2,max(rings,uPatch))); tip=mix(tip,uUnder,step(.35,uWhite)*step(uPatch,.3)); e=misc.z-.84-f*.10; if(rings>.2) col=mix(col,uMark,fill(-(sin(misc.z*46.+f*1.6)-.42)*.02)*step(.12,misc.z)); if(uPatch>.3) col=mix(col,uUnder,fill(.30-noise(vec2(misc.z*5.,2.))+.12)); } col=mix(col,tip,fill(-e)); col=mix(col,uMark,uPoint*smoothstep(-.1,.35,misc.z)); glow=step(.3,uTuft)*smoothstep(.62,1.,misc.z); }
 else if(mat<3.5){ float in1=smoothstep(.56,.60,misc.w); col=mix(col,uMark,max(fill(.62-misc.z+f*.10)*step(max(uCat,uDog),.5),uPoint)); if(uDots>.5&&uSpot>.3) col=mix(col,uMark,fill(.52-noise(vec2(misc.z*4.5,p.x*40.)))); if(uMask>.5) col=mix(col,uMark,.55); if(uPatch>.3) col=mix(uCoat,uMark,step(.5,misc.w<.3?1.:0.)*0.+step(0.,p.x)); col=mix(col,mix(uUnder,vec3(.93,.62,.58),mix(.22,.45,smoothstep(.12,.35,dot(uUnder,vec3(.33)))))*mix(.72,1.,misc.z),in1); }
 else if(mat<4.5){ vec3 b=mix(vec3(.90,.83,.70),uMark,.18); col=mix(b*.62,b*1.08,smoothstep(0.,.75,misc.z)); glow=smoothstep(.1,.9,misc.z); }
 else if(mat<5.5){ col=mix(uUnder,uMark,fill(.70-misc.z)); float q=abs(fract(misc.z*9.)-.5); col*=1.-.05*step(.42,q); }
 else if(mat<6.5){ col=mix(uCoat,uCoat*.82+uUnder*.22,step(.5,misc.w)); col=mix(col,uUnder,fill(.86-misc.z)*step(.06,misc.w)); }
 else if(mat<7.5){ col=mix(vec3(.17,.15,.17),uMark*.4,.3); }
 else if(mat<8.5){ col=mix(uUnder,uMark,uPoint*.0); }
 else if(mat<9.5) col=vec3(1.);
 else col=mix(vec3(.95,.50,.52),vec3(.80,.32,.38),fill(abs(p.x)*60.-.10)*step(misc.z,.8));
 return col; }
/* lines between the toes, and the pads underneath */
vec3 feet(vec3 p,vec3 n,vec3 col){ vec4 f=uFeet[0]; float best=9.; for(int i=0;i<4;i++){ float d=length(p.xz-uFeet[i].xy-vec2(0.,uFeet[i].z*.8)); if(d<best){ best=d; f=uFeet[i]; } }
 float R=f.z; if(uToe.w<.5||p.y>R*1.9||best>R*3.4) return col; vec3 q=vec3(p.x-f.x,p.y,(p.z-f.y)/f.w)/R; float g=uToe.x; bool dark=dot(col,vec3(.33))<.2;
 if(n.y<-.55&&q.y<.35){ float pad=length((q.xz-vec2(0.,.42))*vec2(1.,1.25))-.52; pad=max(pad,-(length((q.xz-vec2(0.,-.22))*vec2(1.,1.))-.30)); float x=abs(q.x); pad=min(pad,length((q.xz-vec2(sign(q.x)*g*.5,uToe.y-.42))*vec2(1.25,1.))-.25); pad=min(pad,length((q.xz-vec2(sign(q.x)*g*1.5,uToe.z-.42))*vec2(1.25,1.))-.23); vec3 bean=uCat>.5?uNoseInk:vec3(.20,.16,.17); return mix(col,bean,fill(pad)); }
 float x=min(abs(q.x),abs(abs(q.x)-g)), mid=step(abs(q.x),g*.5), from=mix(.98,.86,mid), w=mix(.008,.032,smoothstep(from,from+.7,q.z)); float d=max(max(x-w,from-q.z),q.y-1.55); return mix(col,dark?col*1.6+.075:col*vec3(.36,.30,.34),fill(d)*.95*step(-.5,n.y)); }
float segment(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-mix(.09,.012,t); }
/* short pen strokes that follow the coat */
float strokes(vec3 p,vec3 n,float leg){ vec2 q=(abs(n.y)>.75?p.zx*vec2(-1.,1.):vec2(-p.z,p.y))*mix(15.,17.,leg); if(leg>.5) q=q.yx*vec2(-1.,1.); q.y+=sin(q.x*.7)*.25; vec2 i=floor(q),f=fract(q); float r=hash(i+31.); if(r>.36) return 0.; float d=segment(f,vec2(.16,.35+r*.7),vec2(.84,.22+r*1.05)); return fill(d*.6); }
vec4 eyes(vec3 p,vec3 n,vec3 col,out float mask){ vec3 q=toHead(p); float s=q.x<0.?-1.:1.; q.x=abs(q.x); vec3 en=normalize(uEyeN), r=normalize(cross(vec3(0,1,0),en)), u=cross(en,r); r=-r; /* r points to the nose */
 vec3 d=q-uEyeC; mask=0.; if(dot(d,en)<-.34||length(d)>.9) return vec4(col,0.);
 vec2 e=vec2(dot(d,r),dot(d,u))/(uEyeS.x*.30); float a=uEyeS.y; e=vec2(e.x*cos(a)+e.y*sin(a),-e.x*sin(a)+e.y*cos(a));
 if(uHappy>.5){ /* shut with pleasure: one arch */ float hx=e.x*.95, hy=.26-.62*hx*hx, w=.085*(1.-.55*hx*hx); float arc=max((abs(e.y-hy)-w)/sqrt(1.+1.5*hx*hx),abs(hx)-.92); mask=0.; vec3 line=dot(col,vec3(.33))<.2?col*1.7+.20:vec3(.06,.035,.06); return vec4(mix(col,line,fill(arc)),0.); }
 float x=e.x*.92, open=uEyeS.z, k=max(0.,1.-x*x); float top=mix(-.34,.80,open)*pow(k,.62)+.04*open, bot=-.62*pow(k,.72);
 float in0=max(max(e.y-top,bot-e.y),abs(x)-1.);
 vec3 c=mix(vec3(.99,.985,.96),vec3(.72,.76,.86),smoothstep(.05,.45,e.y+.12));
 vec2 g=e-vec2(.10+uGaze.x*s*.16,.02+uGaze.y*.10); float iris=length(g*vec2(1.10,.94))-.68; vec3 ic=mix(uIris*1.25+.10,uIris*.42,smoothstep(-.35,.45,g.y)); ic=mix(ic,uIris*1.55+.18,smoothstep(.40,.18,length((g-vec2(0.,-.42))*vec2(1.,1.5)))*.8); ic=mix(ic,uIris*.22,fill((-iris-.09)));
 c=mix(c,ic,fill(iris)); float pupil=length(g*mix(vec2(2.7,1.18),vec2(1.13,1.0),uPupil))-mix(.44,.53,uPupil); c=mix(c,uIris*.06+vec3(.015,.012,.03),fill(pupil));
 c=mix(c,vec3(1.),fill(length((g-vec2(-.24,.27))*vec2(1.,.9))-.17)); c=mix(c,vec3(1.),fill(length(g-vec2(.24,-.27))-.075)*.9);
 col=mix(col,c,fill(in0)); vec3 ink=vec3(.06,.035,.06);
 float lash=abs(e.y-top-.055)-mix(.06,.17,smoothstep(.7,-.9,x)); lash=max(lash,abs(x)-1.16); if(abs(x)>1.) lash=max(abs(e.y-.04-(x<0.?(-x-1.)*1.0:-(x-1.)*1.2))-.10*(1.-(abs(x)-1.)*5.),abs(x)-1.18);
 float under=max(abs(e.y-bot+.02)-.035,abs(x+.15)-.72); col=mix(col,ink,max(fill(lash),fill(under)*.75));
 float fold=max(abs(e.y-top-.34+.1*x)-.022,abs(x-.05)-.62); col=mix(col,dot(col,vec3(.33))<.2?col*1.5+.10:col*.55,fill(fold)*.7*open);
 mask=fill(in0-.12); return vec4(col,fill(max(iris,in0))); }
vec3 muzzle(vec3 p,vec3 col){ vec3 q=toHead(p);
 if(uCat>.5){ /* a small nose, a line down, and the two curves of a cat's mouth */
  if(q.z<uNose.z-.55) return col; float x=abs(q.x),y=q.y-uNose.y; bool dark=dot(col,vec3(.33))<.2; vec3 ink=dark?vec3(.012,.010,.018):vec3(.16,.08,.09); /* on a black face the muzzle is a shade lighter, so the mouth can be seen */
  if(dark) col=mix(col,col*1.35+.035,smoothstep(.34,.10,length((vec2(x,y)-vec2(.10,-.14))*vec2(.9,1.1))));
  float no=max(max(y-.055,x-.125),(x*.72-(y+.085))*.8); no=max(no,length(vec2(x,y-.0))-.13); col=mix(col,uNoseInk,fill(no)); col=mix(col,uNoseInk*1.35+.08,fill(length(vec2(q.x+.035,(y-.028)*2.))-.028)*.8);
  float low=-.185; float stem=max(x-.011,max(y+.07,low-y)); float arc=max(abs(length(vec2(x-.125,y-low))-.125)-.0125,y-low-.03); float m=min(stem,arc); col=mix(col,ink,fill(m)*.92);
  for(int i=0;i<3;i++){ vec2 c=vec2(.15+.055*float(i),low+.075-.018*float(i*i)); col=mix(col,dark?col*.4:col*.55,fill(length(vec2(x,y)-c)-.011)*.7); }
  return col; }
 vec3 d=(q-uNose)*vec3(1.,1.1,.9); float no=length((d-vec3(0.,.05,-.07))*vec3(.92,1.05,1.))-uEyeS.w; col=mix(col,vec3(.085,.06,.075),fill(no)); col=mix(col,vec3(.50,.44,.48),fill(length((q-uNose-vec3(.04,.62*uEyeS.w,.0))*vec3(1.,2.2,1.))-.26*uEyeS.w));
 float back=uNose.z-q.z, reach=(uNose.z-.62)*.86; float line=uNose.y-.17-.055*sin(clamp(back/reach,0.,1.)*3.14)+.06*smoothstep(.7,1.05,back/reach); float m=max(abs(q.y-line)-.015-.010*smoothstep(0.,1.,back),back-reach); if(back>.02) col=mix(col,vec3(.12,.06,.075),fill(m)*.9);
 float mid=max(abs(q.x)-.012,max(q.y-uNose.y+.06,uNose.y-.19-q.y)); if(back<.3) col=mix(col,vec3(.12,.06,.075),fill(mid)*.8); return col; }
`;
const BEAST_F = HEAD + NOISE + `
in vec3 vAt,vN,vPaint,vRestN; in vec4 vMisc; in vec3 vWeight; out vec4 o;
uniform vec3 uKey,uKeyTint,uShadeTint,uEyeAt,uLow; uniform float uInk,uMode; uniform mat4 uSun; uniform sampler2DShadow uShadow; uniform float uCast;
${PAINT}
float sunlit(vec3 p){ vec4 s=uSun*vec4(p,1.); vec3 q=s.xyz*.5+.5; float e=1.3/1800.; return (texture(uShadow,q+vec3(e,0,0))+texture(uShadow,q-vec3(e,0,0))+texture(uShadow,q+vec3(0,e,0))+texture(uShadow,q-vec3(0,e,0)))*.25; }
void main(){ float mat=floor(vMisc.x+.5),glow,head; vec3 n=normalize(vN),v=normalize(uEyeAt-vAt); vec3 base=paint(mat,vPaint,vRestN,vMisc,glow,head);
 if(uMode>1.5&&uMode<2.5){ base=vWeight; glow=0.; }
 if(uMode>2.5){ base=vec3(.80,.80,.78); glow=0.; }
 float light=dot(base,vec3(.3,.59,.11));
 if(uInk>0.){ vec3 ink=base*vec3(.20,.13,.16)+vec3(.018,.012,.028); if(mat>8.5&&mat<9.5) ink=vec3(.42,.38,.42); ink=mix(ink,ink*.6+vec3(.02,.05,.10),uNight*.5); o=vec4(mix(ink,base*1.4+.2,glow*uGlow*uNight),1.); return; }
 if(!gl_FrontFacing) n=-n;
 float leg=1.-smoothstep(uBody.x*.55,uBody.x*.8,vPaint.y), f=mat<.5?fur(vPaint,leg):0.; float em=0.,eyeMask=0.;
 vec3 key=normalize(uKey); float turned=dot(n,key)*.5+.5+(vMisc.y-1.)*.62+f*.10+head*.10+(mat>.5&&mat<2.5||mat>7.5?.05:0.);
 float shadow=uCast>.5?sunlit(vAt+n*.018+key*.012):1.; float lit=smoothstep(.485,.515,turned)*mix(1.,smoothstep(.3,.7,shadow),.85*(1.-head*.6));
 float deep=smoothstep(.27,.24,turned)*.5*(1.-head);
 if(uMode<1.5){
  if(mat<.5&&head<.5){ base=feet(vPaint,vRestN,base); float s=strokes(vPaint,vRestN,leg)*step(uFeet[0].z*2.2,vPaint.y); base=mix(base,dot(base,vec3(.33))<.2?base*1.35+.045:base*.66,s*.55); }
  if(mat<.5&&head>.5){ base=muzzle(vPaint,base); float iris; vec4 e=eyes(vPaint,vRestN,base,eyeMask); base=e.rgb; em=e.a; }
  if(mat>.5&&mat<2.5||mat>7.5){ base*=mix(.90,1.04,smoothstep(.05,.5,vMisc.z*(mat<2.5&&mat>1.5?1.:1.))); }
 }
 vec3 warm=mix(vec3(1.),vec3(1.04,.94,.96),smoothstep(.3,.8,light)); vec3 shade=uShadeTint*warm; shade=mix(shade,shade*.80,deep); vec3 c=base*mix(shade,uKeyTint,max(lit,eyeMask*.72));
 float edge=1.-max(0.,dot(n,v)); float rim=smoothstep(.62,.80,edge)*(1.-eyeMask)*(.4+.6*max(0.,dot(n,normalize(key+vec3(0.,.3,0.)))+.4)); c+=(base*.30+uLow*(.10+.10*smoothstep(.2,.05,light)))*rim*(1.-head*.45);
 if(mat>3.5&&mat<4.5||mat>6.5&&mat<7.5) c+=.22*uKeyTint*smoothstep(.90,.94,dot(n,normalize(v+key)));
 float g=uGlow*uNight; vec3 gc=mix(uMark,vec3(1.),.25)*1.25; c=mix(c,gc,clamp(glow*g,0.,1.)); c+=uIris*em*uNight*.45;
 o=vec4(c,1.); }`;
const CAST_V = HEAD + `layout(location=0) in vec3 aPos; layout(location=3) in uvec4 aBone; layout(location=4) in vec4 aWeight; uniform mat4 uView; uniform vec3 uAt; ${SKIN} void main(){ gl_Position=uView*vec4(put(vec4(aPos,1.))+uAt,1.); }`;
const CAST_F = HEAD + `void main(){}`;
const LINE_F = HEAD + `out vec4 o; uniform vec4 uColor; void main(){ o=uColor; }`;
const BONE_V = HEAD + `layout(location=0) in vec3 aPos; uniform mat4 uView; uniform float uDot; void main(){ gl_Position=uView*vec4(aPos,1.); gl_PointSize=uDot; }`;
const BONE_F = HEAD + `out vec4 o; uniform vec4 uColor; uniform float uDot; void main(){ if(uDot>0.){ float d=length(gl_PointCoord-.5); if(d>.5) discard; o=d>.32?vec4(.08,.07,.12,1.):uColor; } else o=uColor; }`;

// ------------------------------------------------------------------ the world
const QUAD_V = HEAD + `out vec2 uv; void main(){ vec2 p=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*4.-1.; uv=p; gl_Position=vec4(p,1.,1.); }`;
// clouds: heaps of noisy balls, drawn once into a long picture of the horizon
const PUFF_V = HEAD + `layout(location=0) in vec4 aPuff; layout(location=1) in vec4 aMore; out vec2 q; flat out vec4 vMore; flat out vec4 vPuff; void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; q=c*1.25; vMore=aMore; vPuff=aPuff; vec2 p=aPuff.xy+q*vec2(aPuff.z*.21,aPuff.z); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const PUFF_F = HEAD + NOISE + `in vec2 q; flat in vec4 vMore; flat in vec4 vPuff; out vec4 o; void main(){ float a=(fbm(q*2.3+vMore.xy*31.)-.5)*.75+(noise(q*9.+vMore.xy*17.)-.5)*.10; float r=length(q)+a*.55; if(r>1.) discard; if(vPuff.y+q.y*vPuff.z<vPuff.w-.012+.02*noise(q*5.+vMore.xy*9.)) discard; float z=sqrt(max(0.,1.-r*r)); vec2 g=q+vec2(dFdx(a),dFdy(a))*0.; vec3 n=normalize(vec3(g*1.0,z+.15)); float up=vMore.w; float l=dot(n,normalize(vec3(-.45,.72,.52)))*.62+up*.46+a*.34+.04; gl_FragDepth=clamp(vMore.z-z*vPuff.z*.35,0.,1.); o=vec4(l,smoothstep(0.,.22,z),up,1.); }`;
const SKY_F = HEAD + NOISE + `in vec2 uv; out vec4 o; uniform mat4 uBack; ${WORLD} uniform sampler2D uClouds; uniform vec2 uShift;
void main(){ vec4 h=uBack*vec4(uv,1.,1.); vec3 d=normalize(h.xyz/h.w-uEyeAt); float y=d.y, az=atan(d.x,d.z)/6.2831853+.5;
 vec3 c=mix(uMid,uTop,smoothstep(.10,.62,y)); c=mix(uLow,c,smoothstep(-.02,.24,y));
 vec3 k=normalize(uKey*vec3(1.,.55,1.)); float s=dot(d,k); vec3 sunc=mix(vec3(1.,.95,.80),vec3(.93,.96,1.),uNight);
 if(uNight>.01){ vec2 g=vec2(az*260.,y*90.); vec2 i=floor(g),f=fract(g)-.5; float r=hash(i); float st=(1.-max(uSeason.y*.8,uSeason.z))*step(.955,r)*smoothstep(.16*r,.0,length(f+vec2(r-.97,.0)*3.))*(.6+.4*sin(uTime*2.+r*400.)); c+=st*uNight*smoothstep(.05,.3,y); }
 c+=uLow*pow(max(0.,s),18.)*.28; float disc=smoothstep(.9962,.9966,s)*(1.-uSeason.z)*(1.-uSeason.y*.6); c=mix(c,sunc,disc); if(uNight>.3){ float cr=fbm(d.xy*34.+d.z*20.); c=mix(c,sunc*.86,disc*smoothstep(.5,.55,cr)*uNight); }
 vec2 cu=vec2(fract(az*2.+uTime*.0012),(y+.02)/.72); if(cu.y>0.&&cu.y<1.){ vec4 t=texture(uClouds,cu); if(t.a>.01){ float l=t.r/t.a; vec3 cc=mix(uCloudB,mix(uCloudB,uCloudA,.55),smoothstep(.40,.43,l)); cc=mix(cc,uCloudA,smoothstep(.62,.65,l)); cc=mix(cc,mix(uLow,uCloudA,.4),smoothstep(.22,.0,y)*.75); c=mix(c,cc,smoothstep(.35,.65,t.a)*smoothstep(.0,.05,y+.01)); } }
 float a=az*6.2831853, m1,m2; float aa=fwidth(y)+.0005;
 /* the ridges are taken round a circle so the ends meet */
 vec2 ring=vec2(cos(a),sin(a)); m1=.018; { float amp=.075,fr=2.6,w=1.; for(int i=0;i<5;i++){ float r=1.-abs(noise(ring*fr+float(i)*7.3+5.)*2.-1.); r*=r; m1+=r*amp*w; w=clamp(r*1.6,.25,1.); amp*=.48; fr*=2.1; } } m2=.004+.062*fbm(ring*3.4+19.);
 vec3 hc=mix(uHillA,uLow,.18+.30*smoothstep(m1,m1-.12,y)); float line=.066-.075*uSeason.y+.020*(noise(vec2(a*60.,y*40.))-.5)+.012*(noise(vec2(a*170.,y*90.))-.5); float snow=smoothstep(-.0012,.0012,y-line); hc=mix(hc,mix(uCloudA,uHillA,.25),snow*.8); c=mix(c,hc,smoothstep(aa,-aa,y-m1));
 float tree=.004*noise(ring*420.)+.003*noise(ring*150.); vec3 h2=mix(uHillB,uLow,.10+.35*smoothstep(m2,m2-.09,y)); c=mix(c,h2,smoothstep(aa,-aa,y-m2-tree));
 o=vec4(c,1.); }`;
const GROUND_V = HEAD + NOISE + `layout(location=0) in vec2 aAt; ${WORLD} ${LAND} out vec3 vAt; out vec2 vW; void main(){ vec2 w=vec2(aAt.x,aAt.y+uTravel); vec3 p=vec3(aAt.x,land(w,aAt.x)-.002,aAt.y); vAt=p; vW=w; gl_Position=uView*vec4(p,1.); }`;
const GROUND_F = HEAD + NOISE + `in vec3 vAt; in vec2 vW; out vec4 o; ${WORLD} ${LAND} void main(){ float d=distance(vAt,uEyeAt); vec3 c=meadow(vW,vAt.x)*.93; float t=trail(vW)+(noise(vW*vec2(7.,3.))-.5)*.28; float path=smoothstep(.50,.44,t)*smoothstep(60.,20.,d); vec3 pc=uPath*(.95+.10*step(.5,noise(vW*vec2(5.,2.2)))); pc=mix(pc,pc*.86,smoothstep(.62,.66,noise(vW*13.))*.7*(1.-uSeason.y)); c=mix(c,pc,path);
 c=mix(c,c*vec3(.93,.95,.99),uSeason.y*smoothstep(.50,.62,noise(vW*vec2(2.4,1.7)+3.)));
 if(uSeason.x>.01){ vec2 g=vW*7.,i=floor(g); float r=hash(i+5.); vec2 f=fract(g)-.5-(vec2(hash(i+9.),hash(i+13.))-.5)*.5; float a=r*6.3; f=mat2(cos(a),sin(a),-sin(a),cos(a))*f; float leaf=length(f*vec2(1.,2.1))-.20; c=mix(c,mix(vec3(.86,.34,.14),vec3(.93,.66,.20),hash(i+17.)),step(r,.34)*smoothstep(.03,.0,leaf)*uSeason.x*smoothstep(26.,8.,d)); }
 float pool=0.; if(uSeason.z>.01){ pool=smoothstep(.60,.63,noise(vW*vec2(1.9,1.1)+21.))*smoothstep(.62,.50,t)*uSeason.z; }
 vec3 n=normalize(cross(dFdx(vAt),dFdy(vAt))); if(n.y<0.) n=-n; float lit=smoothstep(.38,.5,dot(n,normalize(uKey))*.5+.5); lit*=mix(1.,smoothstep(.2,.8,sunlit(vAt+vec3(0.,.004,0.))),1.-uSeason.z*.45); lit*=1.-.75*cloudShade(vW)*smoothstep(5.,9.,abs(vAt.x)); c*=mix(uShadeTint*vec3(.88,.96,.98),uKeyTint,lit);
 if(pool>.01){ vec2 g=vW*5.,i=floor(g),f=fract(g)-.5; float k=hash(i+3.),a=fract(uTime*(.7+k*.6)+k*7.),ring=smoothstep(.05,.0,abs(length(f-(vec2(hash(i+4.),hash(i+6.))-.5)*.5)-a*.42))*(1.-a); vec3 sky=mix(uMid,uLow,.35)*mix(1.,.72,1.-lit); c=mix(c,sky+ring*.22,pool*.86); }
 o=vec4(haze(c,d),1.); }`;
const GRASS_V = HEAD + NOISE + `layout(location=0) in vec4 aSeed; ${WORLD} ${LAND} uniform float uSpan; uniform vec3 uCamWay; out vec3 vC; out float vT; void main(){
 float z=mod(aSeed.y*uSpan-uTravel,uSpan)-uSpan*.5; vec2 at=vec2((aSeed.x-.5)*uSpan,z), w=vec2(at.x,at.y+uTravel); float r=aSeed.z,r2=aSeed.w; float tr=trail(w)+(noise(w*vec2(7.,3.))-.5)*.28; float tall=mix(.05,.34,smoothstep(.45,1.7,tr))*mix(.6,1.25,r)*(.65+.7*noise(w*.5)); tall*=smoothstep(.40,.56,tr)*mix(1.,.66,uSeason.y);
 float toCam=dot(normalize(at+1e-4),uCamWay.xz); tall*=mix(1.,.30,smoothstep(.2,.9,toCam)*smoothstep(3.4+uSeason.w*4.,1.2+uSeason.w*3.,length(at))); tall*=smoothstep(uSpan*.5,uSpan*.42,length(at));
 int id=gl_VertexID; float t=float(id/2)/3.; float s=id==6?0.:float(id&1)*2.-1.; float a=r2*6.283; vec2 side=vec2(cos(a),sin(a)); vec3 toEye=uEyeAt-vec3(at.x,0.,at.y); vec2 face=normalize(vec2(toEye.z,-toEye.x)); side=normalize(mix(side,face,.7));
 float gust=noise(w*.35+vec2(uTime*.9,uTime*.5)); vec2 blow=vec2(.55,-.35)*(gust-.25)*.9+vec2(cos(a),sin(a))*.35; float dist=length(toEye); float wide=(.008+.006*r)*(1.+dist*.10); vec3 p=vec3(at.x,land(w,at.x),at.y); p.xz+=side*s*wide*(1.-t*.85)+blow*tall*t*t; p.y+=tall*t*(1.-.25*t*gust);
 vec3 g=meadow(w,at.x); float lit=smoothstep(.2,.8,sunlit(vec3(at.x,.02,at.y)+vec3(0.,tall*t,0.)))*(1.-.75*cloudShade(w)*smoothstep(5.,9.,abs(at.x))); vec3 tip=mix(uGrassA*1.12+.03,uLow,.10); tip=mix(tip,mix(vec3(.66,.70,.62),vec3(.97,.99,1.),step(.45,r)),uSeason.y); vec3 c=mix(g*.86,mix(g,tip,.65+.35*r),t); c*=.94+.16*smoothstep(.5,.56,gust)*t; vC=haze(c*mix(uShadeTint*vec3(.88,.96,.98),uKeyTint,lit),dist); vT=t; gl_Position=uView*vec4(p,1.); }`;
const GRASS_F = HEAD + `in vec3 vC; in float vT; out vec4 o; void main(){ o=vec4(vC,1.); }`;
const BLOOM_V = HEAD + NOISE + `layout(location=0) in vec4 aSeed; ${WORLD} ${LAND} uniform float uSpan; uniform vec3 uCamWay; out vec2 q; out vec3 vC; flat out float vR; void main(){ float z=mod(aSeed.y*uSpan-uTravel,uSpan)-uSpan*.5; vec2 at=vec2((aSeed.x-.5)*uSpan,z), w=vec2(at.x,at.y+uTravel); float tr=trail(w); float on=(1.-uSeason.y)*(1.-uSeason.x*.8)*smoothstep(.60,.75,tr)*step(.46,noise(w*.42+aSeed.z*.3)); float toCam=dot(normalize(at),uCamWay.xz); float low=mix(1.,.4,smoothstep(.2,.9,toCam)*smoothstep(3.4,1.2,length(at)));
 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; float size=(.020+.020*aSeed.w)*on; vec3 p=vec3(at.x,land(w,at.x)+mix(.07,.30,smoothstep(.45,1.7,tr))*(.8+.5*aSeed.z)*low,at.y); float gust=noise(w*.35+vec2(uTime*.9,uTime*.5)); p.xz+=vec2(.55,-.35)*(gust-.25)*.18; vec3 v=normalize(uEyeAt-p),r=normalize(cross(vec3(0,1,0),v)),u=cross(v,r); u=normalize(u+vec3(0,.0,0)); p+=r*q.x*size+u*q.y*size*.72; vR=aSeed.w;
 vec3 c=aSeed.z<.55?vec3(1.,.98,.93):aSeed.z<.8?vec3(.98,.55,.42):vec3(1.,.82,.32); vC=c*mix(uShadeTint,uKeyTint,smoothstep(.2,.8,sunlit(p))); gl_Position=uView*vec4(p,1.); }`;
const BLOOM_F = HEAD + `in vec2 q; in vec3 vC; flat in float vR; out vec4 o; void main(){ float a=atan(q.y,q.x)+vR*6.,r=length(q); if(r>.55+.42*abs(cos(a*2.5))) discard; o=vec4(r<.26?vec3(.95,.72,.22)*vC:vC*(.86+.14*step(.45,r)),1.); }`;
const DRIFT_V = HEAD + NOISE + `layout(location=0) in vec4 aSeed; ${WORLD} out vec2 q; out float vA; flat out float vR; void main(){ float sp=7.; vec3 p=vec3((aSeed.x-.5)*sp,0.,mod(aSeed.y*sp*1.3-uTravel*1.-uTime*.35,sp*1.3)-sp*.65); float t=uTime*(.25+aSeed.z*.2)+aSeed.w*9.; p.x+=sin(t*1.7)*.5+mod(uTime*.18+aSeed.z*sp,sp)-sp*.5; p.x=mod(p.x+sp*.5,sp)-sp*.5; float fall=mod(aSeed.w*2.6-uTime*.14,2.6); p.y=mix(fall,.25+1.4*aSeed.w+.2*sin(t*2.),uNight)+.05; q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vec3 v=normalize(uEyeAt-p),r=normalize(cross(vec3(0,1,0),v)),u=cross(v,r); float a=t*3.; vec2 k=mat2(cos(a),sin(a),-sin(a),cos(a))*(q*vec2(1.,mix(.25+.75*abs(sin(t*2.3)),1.,uNight))); float s=mix(mix(.020,.036,uSeason.x),.055,uNight)*(1.-max(uSeason.y,uSeason.z)); p+=(r*k.x+u*k.y)*s; vA=.55+.45*sin(uTime*2.2+aSeed.w*40.); vR=aSeed.z; gl_Position=uView*vec4(p,1.); }`;
const DRIFT_F = HEAD + `in vec2 q; in float vA; flat in float vR; out vec4 o; uniform float uNight; uniform vec4 uSeason; uniform vec3 uKeyTint; void main(){ float leaf=length(vec2(q.x*.95,q.y/(max(.02,1.-q.x*q.x*.6))*1.5)); float r=length(q); float day=(1.-smoothstep(.86,.92,leaf))*(1.-smoothstep(.0,.35,uNight)); float g=exp(-r*r*7.)*vA*smoothstep(.45,1.,uNight); vec3 c=mix(mix(vec3(1.,.93,.90),vec3(1.,.70,.62),vR),vR<.33?vec3(.88,.32,.14):vR<.66?vec3(.95,.58,.16):vec3(.76,.22,.16),uSeason.x); o=vec4(c*uKeyTint*day+vec3(.85,1.,.55)*g,day); if(day+g<.01) discard; }`;

// what falls: flakes are solid discs, rain is a thin streak along its own way down
const FALL_V = HEAD + NOISE + `layout(location=0) in vec4 aSeed; ${WORLD} uniform float uRain,uPixel,uTall; out vec2 q; out float vA; void main(){ vec3 box=vec3(9.,5.,9.), c=vec3(uEyeAt.x*.45,2.1,uEyeAt.z*.45);
 vec3 v=uRain>.5?vec3(.35,-7.5-aSeed.w*2.,-.3):vec3(.18+.25*sin(uTime*.6+aSeed.w*20.),-.55-.35*aSeed.w,-.1); vec3 p=aSeed.xyz*box+vec3(uTime*v.x,uTime*v.y,uTime*v.z-uTravel); if(uRain<.5) p.xz+=vec2(sin(uTime*1.3+aSeed.w*40.),cos(uTime*1.1+aSeed.w*31.))*.10; p=mod(p-c,box)-box*.5+c;
 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vec3 e=uEyeAt-p; float d=length(e); vec3 f=e/d, r=normalize(cross(vec3(0,1,0),f)), u=cross(f,r); float near=smoothstep(.7,1.6,d);
 if(uRain>.5){ vec3 l=normalize(v+vec3(0.,0.,-uTall)); vec3 s=normalize(cross(l,f)); p+=l*q.y*.13+s*q.x*max(.0022,d*uPixel*.75); vA=.34*near; } else { float s=(.007+.013*aSeed.w*aSeed.w)*near; p+=(r*q.x+u*q.y)*max(s,d*uPixel*1.1*near); vA=1.; }
 if(p.y<0.) p.y=-9.; gl_Position=uView*vec4(p,1.); }`;
const FALL_F = HEAD + `in vec2 q; in float vA; out vec4 o; uniform float uRain; uniform vec3 uKeyTint,uShadeTint; void main(){ if(uRain>.5){ float a=vA*(1.-q.y*q.y); o=vec4(vec3(.86,.93,1.)*mix(uShadeTint,vec3(1.),.6)*a,a); } else { if(dot(q,q)>1.) discard; o=vec4(vec3(1.)*mix(uKeyTint,vec3(1.),.35),1.); } }`;
// footprints: the sole that made them, pressed into the ground by multiplying what is there
const PRINT_V = HEAD + `layout(location=0) in vec4 aPrint; layout(location=1) in vec2 aKind; uniform mat4 uView; out vec2 q; flat out vec2 vK; void main(){ q=(vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.)*3.6; vK=aKind; gl_Position=uView*vec4(aPrint.x+q.x*aPrint.z,.004,aPrint.y+q.y*aPrint.z,1.); vK.y*=smoothstep(-11.,-6.,aPrint.y); }`;
const PRINT_F = HEAD + `in vec2 q; flat in vec2 vK; out vec4 o; uniform vec3 uTint; float e(vec2 p,vec2 c,vec2 r){ return length((p-c)/r)-1.; } void main(){ vec2 p=vec2(abs(q.x),q.y); float d;
 if(vK.x<1.5){ d=e(q,vec2(0.,.35),vec2(.62,.50)); d=min(d,e(p,vec2(.30,1.38),vec2(.27,.36))); d=min(d,e(p,vec2(.88,1.02),vec2(.25,.34))); if(vK.x>.5) d=min(d,min(e(p,vec2(.32,2.02),vec2(.07,.17)),e(p,vec2(.98,1.58),vec2(.07,.16)))); }
 else if(vK.x<2.5) d=max(e(q,vec2(0.,.5),vec2(.95,1.15)),.16-p.x);
 else { vec2 s=q-vec2(0.,.3); d=e(s,vec2(0.),vec2(.5)); for(int i=0;i<4;i++){ float a=i==3?3.1416:float(i-1)*.62; vec2 h=vec2(sin(a),cos(a)); float t=clamp(dot(s,h),0.,i==3?1.5:3.); d=min(d,(length(s-h*t)-mix(.26,.05,t/3.))*3.); } }
 float k=smoothstep(.12,-.10,d)*vK.y; if(k<.01) discard; o=vec4(mix(vec3(1.),uTint,k),1.); }`;

const hex = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16) / 255);
const HOURS = [
  { top: '#2a7ccb', mid: '#79c3ee', low: '#e9f6ee', cloudA: '#ffffff', cloudB: '#b4cdea', hillA: '#7fb0d6', hillB: '#4f8fa0', grassA: '#a9cf58', grassB: '#7ab84e', path: '#e6d39c', keyT: [1.03, 1.01, .97], shT: [.72, .73, .88], key: [.30, .80, .56], night: 0 },
  { top: '#2f6f9e', mid: '#f3b184', low: '#ffe3ad', cloudA: '#fff0d2', cloudB: '#d98a86', hillA: '#a07f98', hillB: '#5f6585', grassA: '#e0b45a', grassB: '#b58d49', path: '#efc595', keyT: [1.08, .97, .84], shT: [.72, .60, .72], key: [.42, .52, .66], night: 0 },
  { top: '#0a1d3f', mid: '#1b4470', low: '#5f9db0', cloudA: '#8fb4d4', cloudB: '#2b4f7c', hillA: '#2b5078', hillB: '#173557', grassA: '#4a9488', grassB: '#2c6d74', path: '#8aa6b6', keyT: [.70, .84, 1.06], shT: [.34, .42, .68], key: [.36, .75, .55], night: 1 },
];
const hour = h => {
  const i = Math.min(1, h | 0), f = clamp(h - i, 0, 1), a = HOURS[i], b = HOURS[i + 1], o = {};
  for (const k in a) { const A = typeof a[k] === 'string' ? hex(a[k]) : a[k], B = typeof b[k] === 'string' ? hex(b[k]) : b[k]; o[k] = typeof A === 'number' ? mix(A, B, f) : A.map((x, q) => mix(x, B[q], f)); } return o;
};
/** The same hour in another season. w = how much autumn, snow and rain. */
const season = (o, w) => {
  const [a, s, r] = w, L = c => c[0] * .3 + c[1] * .59 + c[2] * .11, to = (k, c, t) => { o[k] = vec.mix(o[k], c, t); }, n = o.night;
  if (a > .001) { const warm = (c, m) => { const l = L(c); return vec.mix([l * 1.36, l * m, l * .36], c, n * .5); }; to('grassA', warm(o.grassA, .96), a); to('grassB', warm(o.grassB, .82), a); to('hillB', warm(o.hillB, .86), a * .72); to('path', vec.mix(o.path, [.86, .68, .46], .5), a * .6); }
  if (s > .001) { to('grassA', [.95, .97, 1], s); to('grassB', [.86, .91, .98], s); to('path', [.90, .93, .985], s); to('hillB', vec.mix(o.hillB, o.low, .55), s * .8); to('hillA', vec.mix(o.hillA, o.cloudA, .35), s); to('top', vec.mix(o.top, o.low, .30), s); to('mid', vec.mix(o.mid, o.low, .35), s); to('keyT', vec.mix(o.keyT, [1, 1, 1], .4), s * (1 - n)); }
  if (r > .001) { const d = mix(1, .34, n), g = [.52 * d, .59 * d, .66 * d]; to('top', vec.mul(g, .82), r * .88); to('mid', vec.mul(g, 1.12), r * .85); to('low', [.76 * d, .81 * d, .84 * d], r * .82); to('cloudA', vec.mul(g, 1.38), r * .85); to('cloudB', vec.mul(g, .92), r * .85); to('hillA', vec.mul(g, .98), r * .75); to('hillB', vec.mul(g, .66), r * .6); to('path', vec.mul(o.path, .74), r); to('grassA', vec.mul(o.grassA, .84), r); to('grassB', vec.mul(o.grassB, .80), r); to('keyT', vec.mix(vec.mul(o.shT, 1.2), o.keyT, .35), r); }
  return o;
};
/** Hue, colour and lightness as the eye sees them (OKLCH), to screen colour. */
const paintOf = (h, s, l) => { const a = h * Math.PI / 180, c = s * .19 * (1 - Math.pow(Math.abs(l * 2 - 1.1), 2.6) * .75), A = c * Math.cos(a), B = c * Math.sin(a), q = l * .86 + .13, x = Math.pow(q + .3963377774 * A + .2158037573 * B, 3), y = Math.pow(q - .1055613458 * A - .0638541728 * B, 3), z = Math.pow(q - .0894841775 * A - 1.291485548 * B, 3); return [4.0767416621 * x - 3.3077115913 * y + .2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - .3413193965 * z, -.0041960863 * x - .7034186147 * y + 1.707614701 * z].map(e => { e = clamp(e, 0, 1); return e <= .0031308 ? 12.92 * e : 1.055 * Math.pow(e, 1 / 2.4) - .055; }); };

const persp = (fov, asp, n, f, sx, sy) => { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, sx, sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
const look = (e, c, u) => { const z = norm(sub(e, c)), x = norm(cross(u, z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };
const mul4 = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) { for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) { s += a[k * 4 + r] * b[c * 4 + k]; } o[c * 4 + r] = s; } } return o; };
const invert = m => { const a = [...m], o = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) { if (Math.abs(a[i * 4 + r]) > Math.abs(a[i * 4 + p])) { p = r; } } for (let c = 0; c < 4; c++) { [a[c * 4 + i], a[c * 4 + p]] = [a[c * 4 + p], a[c * 4 + i]];[o[c * 4 + i], o[c * 4 + p]] = [o[c * 4 + p], o[c * 4 + i]]; } const d = a[i * 4 + i]; for (let c = 0; c < 4; c++) { a[c * 4 + i] /= d; o[c * 4 + i] /= d; } for (let r = 0; r < 4; r++) { if (r !== i) { const k = a[i * 4 + r]; for (let c = 0; c < 4; c++) { a[c * 4 + r] -= k * a[c * 4 + i]; o[c * 4 + r] -= k * o[c * 4 + i]; } } } } return new Float32Array(o); };

class Stage {
  constructor(canvas, opts = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false }); if (!gl) { throw new Error('WebGL2 is not available'); } this.canvas = canvas; this.density = opts.grass || 1;
    const build = (v, f) => {
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p.s = (p.s || []).concat(h); } gl.linkProgram(p); return p;
    };
    const names = { beast: [BEAST_V, BEAST_F], cast: [CAST_V, CAST_F], wire: [CAST_V, LINE_F], bone: [BONE_V, BONE_F], puff: [PUFF_V, PUFF_F], sky: [QUAD_V, SKY_F], ground: [GROUND_V, GROUND_F], grass: [GRASS_V, GRASS_F], bloom: [BLOOM_V, BLOOM_F], drift: [DRIFT_V, DRIFT_F], fall: [FALL_V, FALL_F], print: [PRINT_V, PRINT_F] }, made = {};
    for (const k in names) { made[k] = build(...names[k]); }
    this.p = {}; for (const k in made) { const p = made[k]; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { throw new Error(k + ': ' + p.s.map(s => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p)); } const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = { at: gl.getUniformLocation(p, a.name), type: a.type }; } this.p[k] = { p, u }; }
    // shadow
    this.shadow = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shadow); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048); for (const [a, b] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) { gl.texParameteri(gl.TEXTURE_2D, a, b); }
    this.shadowF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadow, 0); gl.drawBuffers([gl.NONE]);
    // ground, denser near the beast
    const g = [], gi = [], R = 46, A = 72; for (let r = 0; r <= R; r++) { const d = r === 0 ? 0 : .4 * Math.pow(420, (r - 1) / (R - 1)); for (let a = 0; a < A; a++) { g.push(Math.cos(a / A * 6.28318) * d, Math.sin(a / A * 6.28318) * d); if (r < R) { const q = r * A + a, n = r * A + (a + 1) % A; gi.push(q, n, q + A, n, n + A, q + A); } } }
    this.ground = this.mesh([[0, 2, new Float32Array(g)]], new Uint32Array(gi));
    const rnd = random(3), seeds = n => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) { a[i] = rnd(); } return a; };
    this.span = 19; this.blades = Math.round(42000 * this.density); this.grass = this.mesh([[0, 4, seeds(this.blades), 1]]); this.blooms = 900; this.bloom = this.mesh([[0, 4, seeds(this.blooms), 1]]); this.drifts = 70; this.drift = this.mesh([[0, 4, seeds(this.drifts), 1]]); this.falls = Math.round(2600 * Math.max(.5, this.density)); this.fall = this.mesh([[0, 4, seeds(this.falls), 1]]);
    this.prints = []; this.printVao = gl.createVertexArray(); gl.bindVertexArray(this.printVao); this.printB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.printB); gl.bufferData(gl.ARRAY_BUFFER, 240 * 24, gl.DYNAMIC_DRAW); for (const [l, n, o] of [[0, 4, 0], [1, 2, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 24, o); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null);
    this.empty = gl.createVertexArray(); this.clouds(rnd);
    this.boneVao = gl.createVertexArray(); gl.bindVertexArray(this.boneVao); this.boneB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.boneB); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    this.yaw = -.88; this.pitch = .035; this.zoom = 1; this.shift = [0, 0]; this.fit = null; this.night = 0; this.mode = 1; this.scale = 1; this.wide = 0;
  }
  mesh(list, index) {
    const gl = this.gl, vao = gl.createVertexArray(), buffers = []; gl.bindVertexArray(vao);
    for (const [loc, n, data, div, kind] of list) { const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); if (kind === 'int') { gl.vertexAttribIPointer(loc, n, gl.UNSIGNED_BYTE, 0, 0); } else { gl.vertexAttribPointer(loc, n, data instanceof Float32Array ? gl.FLOAT : gl.UNSIGNED_BYTE, !(data instanceof Float32Array), 0, 0); } if (div) { gl.vertexAttribDivisor(loc, div); } }
    let count = 0; if (index) { const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); count = index.length; }
    gl.bindVertexArray(null); return { vao, buffers, count };
  }
  beast(m) { const b = this.mesh([[0, 3, m.pos], [1, 3, m.nrm], [2, 3, m.paint], [3, 4, m.bone, 0, 'int'], [4, 4, m.weight], [5, 4, m.misc]], m.index); b.info = m.info; b.index = m.index; const gl = this.gl; b.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 3, N.count); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return b; }
  free(b) { const gl = this.gl; b.buffers.forEach(x => gl.deleteBuffer(x)); gl.deleteVertexArray(b.vao); gl.deleteTexture(b.tex); if (b.lines) { gl.deleteBuffer(b.lines); } }
  bones(b, data) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3, N.count, gl.RGBA, gl.FLOAT, data); }
  use(name, values) {
    const gl = this.gl, { p, u } = this.p[name]; gl.useProgram(p); let unit = 0;
    for (const k in u) { const v = values[k], { at, type } = u[k]; if (v === undefined) { continue; }
      if (type === gl.FLOAT) { gl.uniform1f(at, v); } else if (type === gl.FLOAT_VEC2) { gl.uniform2fv(at, v); } else if (type === gl.FLOAT_VEC3) { gl.uniform3fv(at, v); } else if (type === gl.FLOAT_VEC4) { gl.uniform4fv(at, v); } else if (type === gl.FLOAT_MAT4) { gl.uniformMatrix4fv(at, false, v); } else { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(at, unit++); } }
  }
  clouds(rnd) {
    const gl = this.gl, W = 4096, H = 640, puffs = []; let depth = .95;
    const heap = (x, y, w, h, n) => { depth -= .03; const lean = rnd() - .5; for (let i = 0; i < n; i++) { const a = rnd() * 2 - 1, body = Math.pow(1 - Math.pow(Math.abs(a - lean * .5) / 1.25, 1.5), 1.2) * (.72 + .28 * Math.sin(a * 7 + x * 40)), v = Math.pow(rnd(), .8) * Math.max(.05, body), r = h * mix(.24, .13, v) * mix(.6, 1.2, rnd()); const px = x + a * w, py = y + v * h, n1 = rnd(), n2 = rnd(); for (const o of [-1, 0, 1]) { if (px + o > -.1 && px + o < 1.1) { puffs.push(px + o, py, r, y, n1, n2, depth, v); } } } };
    for (let i = 0; i < 9; i++) { heap((i + rnd() * .6) / 9, .16 + rnd() * .03, .03 + rnd() * .03, .06 + rnd() * .06, 60); }
    for (const [x, y, w, h] of [[.03, .20, .055, .30], [.17, .19, .035, .20], [.30, .20, .050, .34], [.44, .19, .04, .22], [.56, .20, .055, .33], [.70, .19, .035, .20], [.84, .20, .05, .30]]) { heap(x, y, w, h, 190); }
    for (let i = 0; i < 6; i++) { heap((i + rnd()) / 6, .58 + rnd() * .25, .025 + rnd() * .03, .035 + rnd() * .03, 30); }
    const d = new Float32Array(puffs), n = d.length / 8, vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); gl.vertexAttribDivisor(l, 1); }
    const rb = f => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, f, W, H); return r; }, c = rb(gl.RGBA8), z = rb(gl.DEPTH_COMPONENT24), F = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.use('puff', {}); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    this.cloud = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.cloud); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const F2 = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.cloud, 0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(F); gl.deleteFramebuffer(F2); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(z); gl.deleteBuffer(b); gl.deleteVertexArray(vao);
  }
  colours(g, info, live) {
    const c = Math.cos(info.headPitch), s = Math.sin(info.headPitch);
    return { uCoat: paintOf(g.hue, g.sat, g.light), uUnder: paintOf(g.hue2, g.sat2 * .55, g.light2), uMark: paintOf(g.hue3, g.sat3, g.light3), uIris: paintOf(g.iris, 1, .62), uSock: g.sock, uStripe: g.stripe, uGlow: g.glow, uTuft: g.tuft, uManeMark: step(.17, .27, g.mane) * step(.3, .6, g.sat3) * (1 - g.cat), uCat: g.cat, uPoint: g.point, uSpot: g.spot, uPatch: g.patch, uWhite: g.white, uHappy: live.happy ? 1 : 0, uPupil: g.pupil, uDog: g.dog, uSaddle: g.saddle, uBrow: g.brow, uDots: g.dots, uMask: g.mask, uLocket: [...info.spot, g.locket], 'uFeet[0]': info.feet, uToe: info.toe, uNoseInk: g.light < .25 && g.point < .3 ? paintOf(300, .14, .40) : g.point > .3 || g.light < .42 ? paintOf(g.hue3, g.sat3 * .5, .20) : paintOf(18, .55, .72), uBody: [info.legRaw, info.cRaw, info.backRaw, info.BRaw], uHead: info.headO, uHeadTurn: [c, s], uHeadSize: info.hRaw, uEyeC: info.eye, uEyeN: info.eyeN, uNose: info.nose, uEyeS: [g.eye * mix(1.16, 1, g.age), g.slant * Math.PI / 180, live.open, mix(mix(.115, .172, step(.2, .9, g.snout)), .205, g.dog)], uGaze: live.gaze };
  }
  /** Finds the camera that shows everyone. Each of `all` is {body, genes, mover, open, gaze, at}. */
  aim(w, h, all, dt) {
    let F = 0, K = 0, tall = 0, wing = 0, left = 0, right = 0, first = true;
    for (const a of all) {
      const info = a.body.info, sit = a.mover.sit || 0, z = a.at[2], f = Math.max(info.front, .5) * mix(1, .9, sit) + z, b = mix(info.B / 2 + Math.min(info.tail * .75, .8), info.B * .32 + Math.min(info.tail * .55, .5), sit) - z;
      F = first ? f : Math.max(F, f); K = first ? b : Math.max(K, b); wing = Math.max(wing, info.wing); tall = Math.max(tall, Math.max(info.top, info.wing ? info.B * .5 + info.L + info.wing * .55 : 0, .56) * mix(1, 1.06, sit)); left = Math.min(left, a.at[0]); right = Math.max(right, a.at[0]); first = false;
    }
    const wide = F + K + wing * .45, aspect = w / h, fov = .52, c = { y: tall * (all.length > 3 ? .42 : .56), z: (F - K) * (all.length > 3 ? .5 : .42), need: 0 }, usable = Math.max(.3, 1 - Math.abs(this.shift[0]) * 1.0), usableY = Math.max(.35, 1 - Math.abs(this.shift[1]));
    const S = Math.abs(Math.sin(this.yaw)), X = Math.abs(Math.cos(this.yaw)), across = all.length > 3 ? Math.max(.75, (S * (F + K) + X * (right - left)) * .5 + .30) : Math.max(.75, X * .55 + S) * wide * .5 + X * (right - left) * .5; c.need = Math.max(tall * .69 / usableY, across * 1.12 / (aspect * usable)) / Math.tan(fov / 2) + (right - left) * .4 * S + (all.length > 3 ? X * (F + K) * .22 : 0);
    if (!this.fit) { this.fit = Object.assign({}, c); } const k = 1 - Math.exp(-dt * 3.2); for (const q in c) { this.fit[q] += (c[q] - this.fit[q]) * k; }
    const f = this.fit, d = f.need * this.zoom, at = [0, f.y, f.z], cp = Math.cos(this.pitch); let eye = [at[0] - Math.sin(this.yaw) * cp * d, at[1] + Math.sin(this.pitch) * d, at[2] + Math.cos(this.yaw) * cp * d]; eye[1] = Math.max(.16, eye[1]);
    this.eye = eye; this.view = mul4(persp(fov, aspect, .1, 400, -this.shift[0], -this.shift[1]), look(eye, at, [0, 1, 0])); this.pixel = 2 * Math.tan(fov / 2) / h; return this.view;
  }
  drawBeast(b, u, ink) {
    const gl = this.gl; gl.bindVertexArray(b.vao); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    this.use('beast', Object.assign(u, { uBones: b.tex, uInk: 0 })); gl.disable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_INT, 0);
    if (ink > 0) { this.use('beast', Object.assign(u, { uInk: ink })); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_INT, 0); gl.disable(gl.CULL_FACE); }
  }
  /** One picture. live = {hour, season: [autumn, snow, rain], time, travel, speed}. `to` = {f, w, h, ink} draws somewhere other than the screen. */
  frame(all, live, dt, to) {
    const gl = this.gl, C = this.canvas; let w, h, ink = 1.7;
    if (to) { w = to.w; h = to.h; ink *= to.ink; } else { const box = C.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(3.5e6 / Math.max(1, box.width * box.height)), 2) * this.scale; w = Math.max(2, Math.round(box.width * dpr)); h = Math.max(2, Math.round(box.height * dpr)); if (C.width !== w || C.height !== h) { C.width = w; C.height = h; } }
    const H = season(hour(live.hour), live.season), key = norm(H.key), view = this.aim(w, h, all, dt), R = Math.max(...all.map(a => Math.max(1.3, a.body.info.top * .75, a.body.info.tail + .6, a.body.info.wing * 1.3) + Math.max(Math.abs(a.at[0]), Math.abs(a.at[2])) * .8)), top = Math.max(...all.map(a => a.body.info.top)), at = [0, top * .4, 0], sun = mul4([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -.12, 0, 0, 0, -1, 1], look([at[0] + key[0] * 8, at[1] + key[1] * 8, at[2] + key[2] * 8], at, [0, 1, 0]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowF); gl.viewport(0, 0, 2048, 2048); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    for (const a of all) { this.bones(a.body, a.mover.data); gl.bindVertexArray(a.body.vao); this.use('cast', { uView: sun, uBones: a.body.tex, uAt: a.at }); gl.drawElements(gl.TRIANGLES, a.body.count, gl.UNSIGNED_INT, 0); } gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, w, h); gl.clearColor(...H.low, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const way = norm([this.eye[0], 0, this.eye[2]]), [autumn, snow, rain] = live.season; this.wide += ((all.length > 1 ? Math.max(.22, Math.max(...all.map(a => Math.abs(a.at[0]))) - .16) : 0) - this.wide) * (1 - Math.exp(-dt * 3));
    const U = { uTop: H.top, uMid: H.mid, uLow: H.low, uCloudA: H.cloudA, uCloudB: H.cloudB, uHillA: H.hillA, uHillB: H.hillB, uGrassA: H.grassA, uGrassB: H.grassB, uPath: H.path, uKeyTint: H.keyT, uShadeTint: H.shT, uKey: key, uNight: H.night, uTime: live.time, uTravel: live.travel % 4096, uView: view, uEyeAt: this.eye, uSun: sun, uShadow: this.shadow, uSpan: this.span, uCamWay: way, uPixel: this.pixel, uCast: 1, uMode: this.mode, uSeason: [autumn, snow, rain, this.wide] };
    for (const a of all) { this.drawBeast(a.body, Object.assign({}, U, { uAt: a.at }, this.colours(a.genes, a.body.info, a)), this.mode === 3 ? 0 : ink); if (this.mode === 3) { this.wire(a.body, view, a.at); } }
    if (this.mode === 2) { for (const a of all) { this.skeleton(a.body, a.mover, view, a.at); } }
    gl.bindVertexArray(this.ground.vao); this.use('ground', U); gl.drawElements(gl.TRIANGLES, this.ground.count, gl.UNSIGNED_INT, 0);
    this.stamps(live, view, snow, rain);
    gl.bindVertexArray(this.grass.vao); this.use('grass', U); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 7, Math.round(this.blades * Math.min(1, this.scale * 1.1)));
    if (snow < .98) { gl.bindVertexArray(this.bloom.vao); this.use('bloom', U); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.blooms); }
    gl.bindVertexArray(this.empty); gl.depthFunc(gl.LEQUAL); this.use('sky', Object.assign({ uBack: invert(view), uClouds: this.cloud }, U)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
    if (snow > .02) { gl.bindVertexArray(this.fall.vao); this.use('fall', Object.assign({ uRain: 0, uTall: 0 }, U)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(this.falls * snow)); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); if (Math.max(snow, rain) < .98) { gl.bindVertexArray(this.drift.vao); this.use('drift', U); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.drifts); }
    if (rain > .02) { gl.bindVertexArray(this.fall.vao); this.use('fall', Object.assign({ uRain: 1, uTall: live.speed }, U)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(this.falls * .55 * rain)); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  /** Feet that came down since the last picture leave their mark; the ground carries the marks away. */
  tread(all, travel) { for (const a of all) { const p = a.body.info.print; for (const [x, z, s] of a.mover.steps.splice(0)) { this.prints.push([x + a.at[0], z + a.at[2] + travel, p[1] * s, p[0]]); } } while (this.prints.length > 240) { this.prints.shift(); } }
  stamps(live, view, snow, rain) {
    const gl = this.gl, deep = Math.max(snow, rain * .55); if (deep < .02 || !this.prints.length) { return; } const d = new Float32Array(this.prints.length * 6); let n = 0;
    for (const [x, z, s, k] of this.prints) { const at = z - live.travel; if (at > -12) { d.set([x, at, s, 0, k, deep], n * 6); n++; } } if (!n) { return; }
    gl.bindVertexArray(this.printVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.printB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, n * 6)); this.use('print', { uView: view, uTint: snow > rain ? [.66, .75, .90] : [.66, .62, .60] });
    gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.depthMask(false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** The same picture, larger than the screen, as a 2D canvas. */
  photo(all, live, W, H, seen) {
    const gl = this.gl, most = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), k = Math.min(1, most / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k), made = [], rb = (f, m) => { const r = gl.createRenderbuffer(); made.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, m, f, w, h); return r; }, F = [gl.createFramebuffer(), gl.createFramebuffer()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, F[0]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(gl.RGBA8, 4)); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb(gl.DEPTH_COMPONENT24, 4)); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, F[1]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(gl.RGBA8, 0)); let c = null;
    if (ok) {
      this.frame(all, live, 0, { f: F[0], w, h, ink: h / seen }); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F[0]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F[1]); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, F[1]);
      const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h); for (let y = 0; y < h; y++) { im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); } for (let i = 3; i < im.data.length; i += 4) { im.data[i] = 255; } x.putImageData(im, 0, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); F.forEach(f => gl.deleteFramebuffer(f)); made.forEach(r => gl.deleteRenderbuffer(r)); return c;
  }
  /** Where a point of the scene falls on the canvas, in its own CSS pixels, and how many of those a metre is there. */
  spot(p) { const m = this.view, C = this.canvas, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, W = C.clientWidth, H = C.clientHeight; return { x: (x + 1) / 2 * W, y: (1 - y) / 2 * H, scale: 1 / (w * 2 * Math.tan(.26) / H), ahead: w > 0 }; }
  wire(b, view, at) {
    const gl = this.gl; if (!b.lines) { const n = b.index.length, l = new Uint32Array(n * 2); for (let i = 0, o = 0; i < n; i += 3) { const [x, y, z] = [b.index[i], b.index[i + 1], b.index[i + 2]]; l[o++] = x; l[o++] = y; l[o++] = y; l[o++] = z; l[o++] = z; l[o++] = x; } gl.bindVertexArray(null); b.lines = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.lines); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l, gl.STATIC_DRAW); b.lineCount = l.length; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); }
    gl.bindVertexArray(b.vao); const was = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.lines); gl.depthFunc(gl.LEQUAL); const v = new Float32Array(view); for (const c of [0, 1, 2, 3]) { v[c * 4 + 2] -= v[c * 4 + 3] * .0006; } this.use('wire', { uView: v, uBones: b.tex, uAt: at, uColor: [.05, .10, .19, .42] }); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawElements(gl.LINES, b.lineCount, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND); gl.depthFunc(gl.LESS); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, was);
  }
  skeleton(b, mover, view, at) {
    const gl = this.gl, P = mover.P, l = [], join = (a, c) => { if (P[a] && P[c]) { l.push(P[a][0] + at[0], P[a][1], P[a][2] + at[2], P[c][0] + at[0], P[c][1], P[c][2] + at[2]); } }; join(0, 1); join(1, 2); join(2, 3); join(3, 4); join(4, 5);
    for (let i = 0; i < 4; i++) { const q = N.legs + i * 4; join(i < 2 ? 2 : 0, q); join(q, q + 1); join(q + 1, q + 2); join(q + 2, q + 3); } for (const i of [0, 2]) { join(5, N.ears + i); join(N.ears + i, N.ears + i + 1); } for (let i = 0; i < b.info.tails; i++) { const q = N.tails + i * 8; join(0, q); for (let j = 0; j < 7; j++) { join(q + j, q + j + 1); } } if (b.info.wing > .05) { for (const i of [0, 19]) { join(2, N.wings + i); join(N.wings + i, N.wings + i + 1); join(N.wings + i + 1, N.wings + i + 2); } }
    gl.bindVertexArray(this.boneVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.boneB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.DYNAMIC_DRAW); gl.disable(gl.DEPTH_TEST); this.use('bone', { uView: view, uColor: [.08, .07, .12, 1], uDot: 0 }); gl.drawArrays(gl.LINES, 0, l.length / 3); this.use('bone', { uDot: 11 * Math.min(2, window.devicePixelRatio || 1), uColor: [1, 1, 1, 1] }); gl.drawArrays(gl.POINTS, 0, l.length / 3); gl.enable(gl.DEPTH_TEST);
  }
  /** A small portrait on a clear ground, as a 2D canvas. */
  portrait(b, g, mover, size) {
    const gl = this.gl, S = size; if (!this.pf) { const rb = (f, m) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, m, f, S, S); return r; }; this.pf = [gl.createFramebuffer(), gl.createFramebuffer()]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.pf[0]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(gl.RGBA8, 4)); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb(gl.DEPTH_COMPONENT24, 4)); gl.bindFramebuffer(gl.FRAMEBUFFER, this.pf[1]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(gl.RGBA8, 0)); }
    this.bones(b, mover.data); const H = hour(0), i = b.info, back = -(i.B / 2 + Math.min(i.tail * .8, .75)), z = (i.front + back) / 2, half = Math.max(i.top * .54, (i.front - back) * .47), yaw = -.95, fov = .3, d = half / Math.tan(fov / 2), at = [0, i.top * .49, z], eye = [-Math.sin(yaw) * d, at[1] + d * .10, z + Math.cos(yaw) * d];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pf[0]); gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawBeast(b, Object.assign({ uView: mul4(persp(fov, 1, .5, 40, 0, 0), look(eye, at, [0, 1, 0])), uEyeAt: eye, uKey: norm(H.key), uKeyTint: H.keyT, uShadeTint: H.shT, uLow: H.low, uNight: 0, uPixel: 2 * Math.tan(fov / 2) / S, uCast: 0, uMode: 1, uAt: [0, 0, 0], uShadow: this.shadow, uSun: new Float32Array(16) }, this.colours(g, i, { open: 1, gaze: [0, 0] })), 1.5);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.pf[0]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.pf[1]); gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.pf[1]); const px = new Uint8Array(S * S * 4); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S); for (let y = 0; y < S; y++) { for (let q = 0; q < S; q++) { const s = ((S - 1 - y) * S + q) * 4, t = (y * S + q) * 4, a = px[s + 3] || 1; for (let e = 0; e < 3; e++) { im.data[t + e] = px[s + e] * 255 / a; } im.data[t + 3] = px[s + 3]; } } x.putImageData(im, 0, 0); return c;
  }
}
window.DRAW = { Stage, paintOf };
})();
