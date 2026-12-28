/* 画面：一条河的剖面。上面是天和山，下面是水、河床、水草、鱼，中间吊着装水样的圆玻璃瓶。
 * 全部用 WebGL 实时画，没有图片。水色按判定结果变，只是示意，不是真实水色。 */
(function (g) {
  var COMMON = `
precision highp float;
uniform vec2 R; uniform float yw, T, C, Br, Clr; uniform vec3 Bc, Kd;
const float D = .98;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n=h2(p); return vec2(n,h2(p+n+7.7)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(17.3,9.1); a*=.5; } return s; }
float caus(vec2 p,float t){ p=mod(p*6.28318,6.28318)-250.; vec2 i=p; float c=1.; for(int n=0;n<4;n++){ float tt=t*(1.-3.5/float(n+1)); i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x)); c+=1./length(vec2(p.x/(sin(i.x+tt)/.005),p.y/(cos(i.y+tt)/.005))); } c/=4.; c=1.17-pow(c,1.4); return pow(abs(c),8.); }
/* 看向远处时水本身的颜色，越深越暗 */
vec3 inf(float py){ return Bc*Br*(exp(-Kd*py*1.35)+.30*exp(-py*13.)); }
vec3 thru(float z){ return exp(-C*(z-.8)*(.55+Kd*.45)); }
`;
  var VQ = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0,1); }`;
  var BG = `#version 300 es
${COMMON}
uniform sampler2D wv, bedT; uniform float px, pan; uniform vec3 S0,S1,M; out vec4 o;
float ridge(float x,float s){ float a=.5,v=0.; for(int i=0;i<5;i++){ float n=vn(vec2(x,s)); v+=a*(1.-abs(2.*n-1.)); x=x*2.07+3.1; s+=5.; a*=.48; } return v; }
vec3 sky(vec2 p){
  float v=clamp(p.y/yw,0.,1.), x=(p.x-.5*R.x)/R.y;
  vec3 c=mix(S0,S1,pow(v,.8));
  float cl=fbm(vec2(x*1.25+T*.004,v*3.4+3.)+fbm(vec2(x*2.6,v*5.))*.35); c=mix(c,vec3(1.,.995,.98),smoothstep(.46,.80,cl)*.62*(1.-v*.55));
  vec2 sd=vec2(x-.33,(p.y-yw*.30)/R.y); float sr=length(sd*vec2(1.,1.15)); /* 照片里的太阳：白得看不清边，光一路化进天里 */ c=mix(c,vec3(1.,.975,.915),1.-(1.-.93*exp(-sr*15.))*(1.-.50*exp(-sr*5.)));
  for(int i=0;i<5;i++){
    float f=float(i), k=f/4., fr=.62+f*.40, ph=f*7.3+1.7, se=f*3.1+2.;
    float rr=ridge(x*fr+ph,se), hh=max(rr-.34,0.)*(1.08-k*.80)*(1.+.45*sin(x*1.4+f*2.2));
    hh+=k*k*.012*vn(vec2(x*150.,f)); /* 近处的树梢 */
    float y=yw*(.985-hh*1.02), d=(p.y-y), m=smoothstep(-px*.8,px*.8,d);
    float lit=clamp((ridge(x*fr+ph+.02,se)-rr)*9.,-1.,1.); /* 朝太阳的一面亮 */
    float mist=smoothstep(0.,1.,clamp(d/max(yw*.985-y+6.,8.),0.,1.));
    vec3 mc=mix(S1*.98,M,.10+k*.66); mc*=1.+lit*.10*(.4+k)-.10*k*vn(vec2(p.x*.07,p.y*.16)+f*9.);
    c=mix(c,mix(mc,mix(S1,vec3(1.,.97,.92),.25),mist*(.86-.42*k)),m);
  }
  /* 远处一线水面，太阳底下有碎光 */
  float hy=yw-R.y*.018; if(p.y>hy){ float q=clamp((p.y-hy)/(yw-hy),0.,1.); float st=vn(vec2(x*18./(q+.12),p.y*1.1-T*.7)); vec3 w=mix(S1*.92,mix(S0*.78,Bc*1.15,.5),q*.9); w+=.13*smoothstep(.70,.95,st)*(1.-q*.4); w+=vec3(1.,.92,.74)*.75*smoothstep(.58,.9,vn(vec2(x*60./(q+.2),p.y*1.7-T*1.3)))*exp(-pow((x-.33)*7.,2.)); c=mix(c,w,smoothstep(0.,.12,q)); }
  return c;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,0.)*px; p.y=R.y-gl_FragCoord.y*px;
  float s=yw+texture(wv,vec2(p.x/R.x,.5)).r;
  float under=smoothstep(-px*.7,px*.7,p.y-s); vec3 c=vec3(0);
  if(under<1.) c=sky(p);
  if(under>0.){
    float py=max(p.y-s,0.)/R.y, x=(p.x-.5*R.x)/R.y;
    /* 水团慢慢涌动，越浑越明显 */
    float mk=fbm(vec2(x*2.2-T*.03,py*3.1+T*.014)+fbm(vec2(x*1.3+T*.02,py*1.7))*1.2);
    vec3 w=inf(py)*(1.+(mk-.47)*(1.5-Clr*1.1));
    /* 光柱 */
    float a=(x-.33)/(py+.42); float r=vn(vec2(a*7.+T*.035,T*.05))*vn(vec2(a*17.-T*.05,4.+T*.03)); r=smoothstep(.16,.72,r);
    w+=(Bc*.55+vec3(.18,.2,.16))*r*exp(-py*(1.6+C*1.4))*(.20+.62*Clr);
    float pan2=smoothstep(pan-200.,pan+260.,p.x);
    /* 河床 */
    float z=D/(py+.02); vec2 b=vec2(x*z,z); b.y+=.05*sin(b.x*2.3);
    vec3 tr=thru(z)*smoothstep(9.,4.,z);
    if(max(tr.g,tr.r)>.004){
      vec3 bc=texture(bedT,vec2(p.x/R.x,1.-(p.y-s+yw)/R.y)).rgb;
      bc=mix(vec3(.30,.33,.31),bc,.76)*.94;
      float silt=clamp(1.-Clr*1.15,0.,1.); bc=mix(bc,vec3(.33,.27,.19)*(.8+.4*fbm(b*6.)),silt*.85);
      float cs=caus(b*.85+vec2(T*.01,0.),T*.42);
      bc*=mix(vec3(1),exp(-Kd*.62)*1.75,.85)*(.70+.95*cs*Clr); w=mix(w,bc*Br,tr*(1.-.34*pan2));
    }
    /* 水面底下那一条亮边 */
    float dpx=p.y-s; float sh=vn(vec2(p.x*.018+T*.25,dpx*.09-T*.35));
    w+=(S1*.55+Bc*.5)*exp(-dpx/9.)*(.25+.75*sh)*.75; w=mix(w,w*.62,exp(-pow((dpx-3.)/2.2,2.))*.7);
    w+=vec3(.95)*exp(-pow(dpx/1.15,2.))*.55;
    c=mix(c,w,under);
  }
  c*=1.-.30*smoothstep(R.y-260.,R.y-110.,p.y);
  c+=(h2(gl_FragCoord.xy+fract(T)*61.)-.5)/160.;
  o=vec4(c,1);
}`;
  /* 河床的石头不动，只在窗口大小变时画一次，存成贴图 */
  var BED = `#version 300 es
${COMMON}
uniform float px; out vec4 o;
vec3 stones(vec2 p,float sc,float fade,out float edge){
  p*=sc; vec2 ip=floor(p), fp=fract(p); float a=9.,b=9.; vec2 id=vec2(0),of=vec2(0);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),r=g+h22(ip+g)*.82+.09-fp; float an=h2(ip+g+3.)*6.28; vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*r; q.x*=.72+.5*h2(ip+g+9.); float d=dot(q,q); if(d<a){b=a;a=d;id=ip+g;of=r;}else if(d<b)b=d; }
  a=sqrt(a);b=sqrt(b); edge=smoothstep(.03,.09,b-a)*smoothstep(.53,.47,a);
  float t=h2(id+1.3), u=h2(id+8.1);
  vec3 c=mix(vec3(.36,.38,.38),vec3(.62,.60,.54),t); c=mix(c,vec3(.55,.43,.31),step(.78,u)*.8); c=mix(c,vec3(.24,.30,.33),step(u,.2)*.8); c=mix(c,vec3(.78,.77,.72),step(.93,t));
  float dm=a/.52; vec3 n=normalize(vec3(-of.x*2.1,.30+1.1*sqrt(max(0.,1.-dm*dm)),-of.y*2.1)); float l=clamp(dot(n,normalize(vec3(.35,.85,-.42))),0.,1.);
  c*=(.34+.86*l)*(.88+.24*vn(p*9.+id)); float ao=smoothstep(.0,.30,b-a)*smoothstep(.56,.30,a); return mix(c*(.45+.65*ao),c*.8,fade);
}
void main(){ vec2 p=vec2(gl_FragCoord.x*px,R.y-gl_FragCoord.y*px); float py=max(p.y-yw,0.)/R.y,x=(p.x-.5*R.x)/R.y,z=D/(py+.02); vec2 b=vec2(x*z,z); b.y+=.05*sin(b.x*2.3);
  float e1,e2,e3,e4,fd=smoothstep(2.2,5.5,z); vec3 g=stones(b+9.,30.,fd,e3)*.62; g=mix(vec3(.20,.20,.17),g,.35+.65*e3); vec3 m=stones(b+4.,11.,fd,e2), m2=stones(b*mat2(.8,-.6,.6,.8)+2.7,17.,fd,e4), st=stones(b,4.3,fd,e1);
  float big=smoothstep(.40,.50,fbm(b*1.5+2.)); vec3 c=mix(g,m2*.82,e4); c=mix(c,m*.95,e2); c=mix(c,st,e1*big); o=vec4(mix(c,c*vec3(1.04,1.,.94),.6),1); }`;
  var BLIT = `#version 300 es
precision highp float; uniform sampler2D t; uniform vec2 V; out vec4 o; void main(){ o=texture(t,gl_FragCoord.xy/V); }`;

  /* 水草、鱼：世界坐标 (X, 离河床高, z) */
  var VG = `#version 300 es
${COMMON}
in vec4 r; in vec3 l; in vec3 q; uniform float G; out vec3 vq; out float z,py; flat out float sp;
/* r: 根X, z, 叶长, 随机  l: 倾斜, 半宽, 种类（0 苦草，1 轮叶黑藻） */
void main(){ float t=q.x,H=r.z*(.35+.65*G); z=r.y; sp=l.z; float hh=t*H*(1.-.24*abs(l.x)*t);
  float sw=(sin(T*.55+r.w*3.+t*1.9+r.x*1.1)*.55+.22*sin(T*1.25+r.w*20.+t*4.)+.38)*t*t*.34; float X=r.x+H*(l.x*(.42*t+.62*t*t)+sw);
  float wd=l.y*(sp<.5?(1.-pow(t,5.))*(.55+.45*smoothstep(0.,.22,t))*(.84+.16*sin(t*5.+r.w*30.)):(1.-.62*t)*smoothstep(-.02,.08,t)); X+=q.y*wd; hh+=q.y*wd*-.5*l.x;
  py=(D-hh)/z; vq=vec3(t,q.y,r.w); vec2 s=vec2(.5*R.x+X/z*R.y,yw+py*R.y); gl_Position=vec4(s.x/R.x*2.-1.,1.-s.y/R.y*2.,0,1); }`;
  var FG = `#version 300 es
${COMMON}
in vec3 vq; in float z,py; flat in float sp; uniform float G; out vec4 o;
void main(){ float t=vq.x,u=vq.y,se=vq.z,a=1.; vec3 c;
  if(sp<.5){ c=mix(vec3(.075,.20,.10),vec3(.33,.50,.20),smoothstep(0.,1.,t)*.85+.15*se); c*=.86+.30*sin(t*4.+se*22.+T*.35)*u*.8; c+=vec3(.05,.07,.02)*exp(-u*u*30.); c*=1.+.05*sin(u*15.); c=mix(c,vec3(.45,.36,.17),smoothstep(.80,1.,t)*step(.55,se)*.7); a*=smoothstep(1.,.80,abs(u)); }
  else { float n=18.+8.*se; float k=fract(t*n-abs(u)*.95); float m=smoothstep(.36*(1.-abs(u)*.9)+.05,.24*(1.-abs(u)*.9),abs(k-.5)); float st=smoothstep(.12,.06,abs(u)); a=max(m,st); c=mix(vec3(.10,.24,.11),vec3(.36,.52,.22),.3*se+.5*abs(u)+.25*t); c*=.80+.35*smoothstep(-.3,.6,u); }
  c=mix(vec3(.30,.25,.13)*(.6+t*.5),c,smoothstep(.2,.75,G));
  c*=mix(vec3(1),exp(-Kd*py*.9)*1.5,.85)*(.72+.8*pow(vn(vec2(t*5.+se*40.,T*.7+se*9.)),3.)*Clr+.30*t); vec3 th=thru(z); c=mix(inf(py),c*Br,th); a*=smoothstep(0.,.05,t)*clamp(dot(th,vec3(.33))*2.2,0.,1.); o=vec4(c*a,a); }`;
  var VF = `#version 300 es
${COMMON}
in vec4 f; in vec4 k; in vec2 q; out vec2 u; out float z,py,vs; flat out float se;
/* f: X, 深, z, 朝向  k: 体长, 随机, 俯仰, 摆尾相位 */
void main(){ float L=k.x; z=f.z; se=k.y; float am=.012+.085*q.x*q.x; float ph=k.w-q.x*4.4; float sw=sin(ph)*am; vs=cos(ph)*(.25+.75*q.x);
  u=vec2(q.x*1.04-.02,q.y*.24); float dx=(.45-u.x)*L*f.w*(1.-.10*(1.-vs*vs)*u.x)+sw*L*.22; float dy=u.y*L+sw*L*.10;
  float ca=cos(k.z),sa=sin(k.z); vec2 w=vec2(dx*ca-dy*sa*sign(f.w),dy*ca+dx*sa*sign(f.w));
  py=(f.y+w.y)/z; vec2 s=vec2(.5*R.x+(f.x+w.x)/z*R.y,yw+py*R.y); gl_Position=vec4(s.x/R.x*2.-1.,1.-s.y/R.y*2.,0,1); }`;
  var FF = `#version 300 es
${COMMON}
in vec2 u; in float z,py,vs; flat in float se; out vec4 o;
float body(float x){ x=clamp(x,0.,.86); return pow(x,.60)*pow(1.-x/.86,.95)*.355+.024*smoothstep(0.,.35,x); }
float fin(float p,float h){ return p<=0.||p>=1.?-1.:h*smoothstep(0.,.20,p)*pow(1.-p,.80); }
void main(){ float x=u.x,y=u.y,w=max(fwidth(y),.0012)*1.1, B=x<0.||x>.86?0.:body(x), tp=B*(.98+.06*se), bt=B*(.86+.08*se);
  float d=y<0.?-y-tp:y-bt; float ab=smoothstep(w,-w,d)*step(0.,x)*step(x,.845);
  float t=clamp((y+tp)/max(tp+bt,.001),0.,1.);
  vec3 back=mix(vec3(.17,.23,.17),vec3(.20,.22,.24),se),side=mix(vec3(.60,.64,.56),vec3(.64,.69,.70),se),bel=vec3(.90,.90,.83);
  vec3 c=mix(back,side,smoothstep(.10,.44,t)); c=mix(c,bel,smoothstep(.58,.96,t));
  vec2 s=vec2(x*44.,y*135.); s.x+=.5*mod(floor(s.y),2.); vec2 fr=fract(s)-.5; float sc=smoothstep(.60,.18,length(fr-vec2(.12,0.))); c*=mix(1.,.86+.20*sc,smoothstep(.19,.24,x)*smoothstep(.80,.70,x)*smoothstep(1.,.6,t));
  c+=vec3(.34,.36,.34)*pow(max(0.,1.-abs(t-.36+vs*.16)*2.7),3.)*smoothstep(.10,.25,x);        /* 侧身的银光，跟着摆动闪 */
  c*=1.-.22*smoothstep(.0045,.0,abs(y+.006-.02*(x-.45)*(x-.45)))*smoothstep(.2,.26,x)*step(x,.8);  /* 侧线 */
  float g=length(vec2(x-.085,(y-.004)*.95))-.105; c*=1.-.40*smoothstep(.007,.0,abs(g))*step(.12,x)*smoothstep(1.,.85,t); c=mix(c,c*1.07+.02,step(g,0.)*.6); /* 鳃盖 */
  c*=1.-.45*smoothstep(.004,.0,abs(y-.010-x*.12))*step(x,.042);
  float e=length(vec2(x-.070,y+.014)); c=mix(c,vec3(.84,.74,.46),smoothstep(.0175,.0145,e)); c=mix(c,vec3(.02,.03,.03),smoothstep(.0115,.0085,e)); c+=smoothstep(.005,.002,length(vec2(x-.066,y+.019)))*.8;
  /* 鳍：半透明，带鳍条 */
  float fa=0.; vec3 fc=mix(back*1.35,vec3(.62,.55,.42),.35);
  float h=fin((x-.35)/.24,.086); if(h>0.) fa=max(fa,smoothstep(w,-w,-y-tp-h)*step(y,0.));
  h=fin((x-.60)/.16,.052); if(h>0.) fa=max(fa,smoothstep(w,-w,y-bt-h)*step(0.,y));
  h=fin((x-.42)/.11,.046); if(h>0.) fa=max(fa,smoothstep(w,-w,y-bt-h)*step(0.,y));
  float v=abs(y); if(x>.775){ float ou=.022+pow(max(x-.775,0.),.92)*.60, tr=.880+v*.92; fa=max(fa,smoothstep(w,-w,v-ou)*smoothstep(w,-w,x-min(tr,.995))); }
  float ray=.80+.20*sin(x>.775?atan(y,x-.70)*95.:(x*1.-y*.55)*230.);
  vec2 pc=vec2(x-.262,y-.036); pc=mat2(.88,-.47,.47,.88)*pc; float pf=smoothstep(1.,.85,length(pc/vec2(.055,.017))); c=mix(c,fc*1.25,pf*.55);
  float a=max(ab,fa*.72); if(a<.01) discard; c=mix(fc*ray,c,ab/max(a,.001)*step(.001,ab));
  c*=mix(vec3(1),exp(-Kd*py*.9)*1.55,.85)*(1.18-.42*t)*(.86+.5*pow(vn(vec2(x*5.+se*30.,T*.9)),2.)*Clr); vec3 th=thru(z); c=mix(inf(py),c*Br,th); a*=clamp(dot(th,vec3(.33))*2.6,0.,1.); o=vec4(c*a,a); }`;
  /* 浮尘 */
  var VP = `#version 300 es
${COMMON}
in vec4 s; uniform float dpr; out float a; out float py;
void main(){ float z=.45+s.z*1.6; float x=fract(s.x+T*.0035*(1.+s.w)/z+.01*sin(T*.3+s.w*40.)); float y=fract(s.y+T*.0022*(s.w-.35)+.012*sin(T*.4+s.w*90.)); py=y*.84; vec2 p=vec2(x*R.x,yw+4.+y*(R.y-yw)); gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1); gl_PointSize=dpr*(1.1+2.4*s.w*s.w)/z*(z<.6?1.9:1.); a=(z<.6?.10:.34)*(.4+.6*s.w)*step(s.z*.0+fract(s.w*13.),.30+.7*(1.-Clr)); }`;
  var FP = `#version 300 es
${COMMON}
in float a,py; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=a*smoothstep(1.,.1,d); vec3 c=inf(py)*1.6+vec3(.22,.21,.17)*exp(-py*2.2); o=vec4(c*k,k); }`;
  /* 屏幕坐标的东西：绳、浮子、采样瓶、罗马数字 */
  var VS = `#version 300 es
${COMMON}
in vec2 q; uniform vec4 box; out vec2 p; void main(){ p=mix(box.xy,box.zw,q); gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1); }`;
  var FD = `#version 300 es
${COMMON}
in vec2 p; uniform vec4 d; uniform vec4 e; uniform vec3 col; uniform vec4 fl; uniform float dpr; out vec4 o;
/* d: x,y,r,旋转  e: 亮度,是否重点,摆动,线透明  fl: 浮子x,y,大小,绳子起点偏移 */
void over(inout vec4 b,vec3 c,float a){ b=vec4(mix(b.rgb,c*a,0.)*0.+c*a+b.rgb*(1.-a),a+b.a*(1.-a)); }
void main(){ vec4 b=vec4(0); float w=.75/dpr; float py=max(p.y-yw,0.)/R.y; vec3 I=inf(py); float vis=e.x;
  float r=d.z;
  /* 绳 */
  float top=fl.y,bot=d.y-r*1.60; if(p.y>top&&p.y<bot){ float t=(p.y-top)/max(bot-top,1.); float xx=mix(fl.x,d.x,t)+e.z*sin(t*3.14159)*.5; float l=smoothstep(.62+w,.62-w,abs(p.x-xx)); over(b,mix(I,vec3(1.),.72),l*e.w); }
  if(e.y>.01){ float gl=exp(-max(length((p-d.xy)/r)-.9,0.)*2.3); over(b,mix(col,vec3(1),.55),gl*.42*e.y); }
  if(r>.5){ /* 圆玻璃采样瓶，里面的水样是类别的颜色 */
    vec2 q=(p-d.xy)/r; float aa=w*1.3/r, tilt=clamp(e.z*.012,-.22,.22); q=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*q;
    float rr=length(q), z=sqrt(max(0.,1.-rr*rr)); vec3 deep=col*col*.62, glass=mix(I*1.25+.10,vec3(1),.22);
    /* 瓶颈和木塞 */
    float nk=smoothstep(aa,-aa,max(abs(q.x)-.25,max(-1.34-q.y,q.y+.86))); float nx=q.x/.25; over(b,mix(I,mix(glass,vec3(1),.55*smoothstep(.62,.95,abs(nx))+.35*smoothstep(.22,.0,abs(nx+.45))),vis),nk*.72);
    float lip=smoothstep(aa,-aa,length(vec2(max(abs(q.x)-.27,0.),q.y+1.32))-.065); over(b,mix(I,vec3(.93,.98,.98),vis),lip*.92);
    float ck=smoothstep(aa,-aa,max(abs(q.x)-.21-.03*(-1.36-q.y),max(-1.64-q.y,q.y+1.36))); vec3 cc=vec3(.80,.60,.38)*(1.12-.55*abs(q.x/.24+.2))*(.93+.12*vn(p*1.3)); over(b,mix(I,cc,vis),ck);
    float ba=smoothstep(aa,-aa,rr-1.);
    if(ba>0.){
      float lv=-.28+q.x*(tilt*1.6+.035*sin(T*1.7+d.w))+.012*sin(q.x*7.+T*2.6+d.w), in_=smoothstep(aa,-aa,rr-.90);
      vec3 c=glass; float al=.34+.50*pow(1.-z,2.2);                      /* 空的玻璃：中间透、边上亮 */
      float lq=smoothstep(-aa,aa,q.y-lv)*in_; float dn=clamp((q.y-lv)/(1.1-lv),0.,1.);
      vec3 lc=mix(col*1.10,deep,.18+.50*dn); lc=mix(lc,deep*.8,.55*pow(1.-z,2.));
      lc+=(col*.75+.25)*pow(max(dot(vec3(q,z),normalize(vec3(.34,.72,.52))),0.),7.)*.85;   /* 光穿过瓶子，在对面聚成亮斑 */
      lc*=.94+.22*pow(vn(q*3.+vec2(T*.5,-T*.3)+d.w),2.);
      c=mix(c,lc,lq); al=mix(al,.97,lq);
      float hw=sqrt(max(.81-lv*lv,.01)); float me=length(vec2(q.x/hw,(q.y-lv)/.13))-1.; float ma=smoothstep(aa*5.,-aa*5.,me)*in_; c=mix(c,mix(col,vec3(1),.45),ma*.85); al=max(al,ma*.92);   /* 水面 */
      float ed=smoothstep(.86,.985,rr); c=mix(c,mix(glass,vec3(1),.35+.45*smoothstep(.2,-.8,q.y)),ed*.80); al=max(al,ed*.88);
vec2 qd=q/max(rr,.01); float an=dot(qd,vec2(-.80,-.60)), tp=smoothstep(.80,.95,an); float h=smoothstep(.072*tp+aa,.045*tp,abs(rr-.745))*tp; h=max(h,smoothstep(.055+aa,.03,length(q-vec2(-.20,-.71)))); /* 贴着瓶壁的弯月反光 */
      c=mix(c,vec3(1),h*.95); al=max(al,h*.95);
      float h2_=smoothstep(.05,.0,abs(rr-.80))*smoothstep(.80,.97,dot(q/max(rr,.01),vec2(.80,.60))); c=mix(c,vec3(1),h2_*.55);
      over(b,mix(I,c,vis),ba*al);
    }
  }
  /* 浮子 */
  if(fl.z>.05){ vec2 c=(p-vec2(fl.x,fl.y-1.*fl.z))/fl.z; float k=length(c/vec2(4.6,6.4))-1.; float a=smoothstep(.16,-.16,k*1.); vec3 fc=c.y<-.6?vec3(.86,.24,.17):vec3(.97,.96,.92); fc*=.82+.3*smoothstep(3.5,-3.5,c.x+c.y*.4); over(b,mix(fc,fc*.6+Bc*.3,smoothstep(1.,4.,c.y)),a); float s=smoothstep(.75+w,.75-w,abs(c.x*fl.z))*step(-11.,c.y)*step(c.y,-5.5); over(b,vec3(.2,.25,.27),s); }
  o=b; }`;
  var FN = `#version 300 es
${COMMON}
in vec2 p; uniform vec4 n; uniform vec2 b0,b1,b2; uniform vec3 nw,st,sb; uniform float dpr, na; out vec4 o; /* n: 中心x, 顶y, 高, 笔画半宽 */
void main(){ float py=max(p.y-yw,0.)/R.y; vec2 q=vec2(p.x-n.x,p.y-n.y)/n.z; float wob=(vn(vec2(q.y*2.2,T*.45))-.5)*.013+(vn(vec2(q.y*8.,T*.8+5.))-.5)*.004; q.x+=wob; q.y+=(vn(vec2(q.x*4.+3.,T*.5))-.5)*.012;
  float w=.9/dpr/n.z; float v=smoothstep(-w,w,q.y)*smoothstep(1.+w,1.-w,q.y); float t=clamp(q.y,0.,1.);
  float a=0.; vec2 bb[3]=vec2[3](b0,b1,b2); for(int i=0;i<3;i++){ float s=abs(bb[i].y-bb[i].x), hw=nw[i]*sqrt(1.+s*s), cx=mix(bb[i].x,bb[i].y,t); /* 粗细对比 + 细衬线，衬线和笔画之间带一点弧 */ hw+=.074*(st[i]*(exp(-t/.013)+step(t,.013)*.0)+sb[i]*exp(-(1.-t)/.013)); a=max(a,smoothstep(hw+w,hw-w,abs(q.x-cx))); float ends=max(st[i]*smoothstep(.013+w,.013-w,t),sb[i]*smoothstep(.013+w,.013-w,1.-t)); a=max(a,ends*smoothstep(nw[i]+.076+w,nw[i]+.076-w,abs(q.x-cx))); } a*=v;
  float cs=caus(p/R.y*1.15+3.,T*.4); vec3 c=mix(vec3(.93,.96,.95),inf(py)*1.4+.12,.03+.10*q.y*(1.2-Clr))*(.92+.35*cs*(.35+Clr)); a*=na; o=vec4(c*a,a); }`;

  function Scene(cv) {
    var gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    function prog(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
      return { p: p, u: u };
    }
    function vao(P, list) { /* list: [名字, 数据, 分量, 每个实例前进] */
      var a = gl.createVertexArray(), bufs = {}; gl.bindVertexArray(a);
      list.forEach(function (l) { var b = gl.createBuffer(), k = gl.getAttribLocation(P.p, l[0]); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, l[1], l[4] ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, l[2], gl.FLOAT, false, 0, 0); if (l[3]) gl.vertexAttribDivisor(k, 1); bufs[l[0]] = b; });
      gl.bindVertexArray(null); return { a: a, b: bufs };
    }
    var bed = prog(VQ, BED), bg = prog(VQ, BG), blit = prog(VQ, BLIT), gr = prog(VG, FG), fi = prog(VF, FF), pa = prog(VP, FP), di = prog(VS, FD), nu = prog(VS, FN);
    var F = Float32Array, tri = new F([-1, -1, 3, -1, -1, 3]), quad = new F([0, 0, 1, 0, 0, 1, 1, 1]);
    var vBg = vao(bg, [['a', tri, 2]]), vBl = vao(blit, [['a', tri, 2]]), vD = vao(di, [['q', quad, 2]]), vN = vao(nu, [['q', quad, 2]]);
    var seed = 11; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    /* 水草：一丛一丛长。大丛在两角，中间远处只有矮的，右边写字的地方后面不长 */
    var NB = 0, SEG = 18, gs = []; for (var i = 0; i <= SEG; i++) gs.push(i / SEG, -1, 0, i / SEG, 1, 0);
    var vG = vao(gr, [['q', new F(gs), 3], ['r', new F(4 * 900), 4, 1, 1], ['l', new F(3 * 900), 3, 1, 1]]);
    function plant() {
      seed = 23; var as = W / H * .5, sm = W < 821, tuft = [], bl = [], lim = panX / W * 2 - 1;
      function add(sx, z, h, n, k) { tuft.push([sx, z, h, n, k]); }
      add(-.98, 1.30, .23, 13, 0); add(-.80, 1.42, .15, 10, 0); add(-.94, 1.62, .20, 6, 1); add(.97, 1.34, .22, 12, 0); add(.86, 1.48, .15, 9, 0); add(.92, 1.60, .15, 6, 1);
      if (sm) tuft = tuft.slice(0, 3); else for (i = 0; i < 11; i++) { var z = 1.75 + rnd() * 1.0; add(-.92 + rnd() * (lim + .84), z, .09 + rnd() * .08, 5 + Math.floor(rnd() * 5), rnd() < .3 ? 1 : 0); }
      tuft.forEach(function (t) { for (var j = 0; j < t[3]; j++) { var f = t[3] > 1 ? j / (t[3] - 1) - .5 : 0, k = t[4]; bl.push([t[0] * as * t[1] + f * (k ? .16 : .05) + (rnd() - .5) * .02, t[1] + (rnd() - .5) * .10, t[2] * (k ? .75 + rnd() * .5 : .55 + rnd() * .6) * (1.1 - Math.abs(f) * .5), rnd(), (k ? f * .35 : f * 1.5) + (rnd() - .5) * .25, k ? .026 + rnd() * .010 : .0062 + rnd() * .0036, k]); } });
      bl.sort(function (a, b) { return b[1] - a[1]; }); NB = Math.min(900, bl.length); var A = new F(NB * 4), B = new F(NB * 3); bl.slice(0, NB).forEach(function (b, q) { A.set(b.slice(0, 4), q * 4); B.set(b.slice(4), q * 3); });
      gl.bindBuffer(gl.ARRAY_BUFFER, vG.b.r); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A); gl.bindBuffer(gl.ARRAY_BUFFER, vG.b.l); gl.bufferSubData(gl.ARRAY_BUFFER, 0, B);
    }
    /* 鱼 */
    var NF = 17, FS = 26, fs = []; for (i = 0; i <= FS; i++) fs.push(i / FS, -1, i / FS, 1);
    var fA = new F(NF * 4), fK = new F(NF * 4), fish = []; for (i = 0; i < NF; i++) { var sc = i < 11 ? 0 : 1; fish.push({ s: sc, ox: (((i * 4) % 11) / 10 - .5) * (sc ? 1.2 : 1.15) + rnd() * .10, oy: (((i * 3) % 11) / 10 - .5) * .34 + rnd() * .03, z: (sc ? 2.5 : 1.75) + rnd() * .5, L: (sc ? .25 : .165) * (.78 + rnd() * .45), tail: rnd() * 6, ph: rnd(), dir: 1, x: null, lag: rnd() }); }
    fish.sort(function (a, b) { return b.z - a.z; });
    var vF = vao(fi, [['q', new F(fs), 2], ['f', fA, 4, 1, 1], ['k', fK, 4, 1, 1]]);
    var NP = 420, ps = new F(NP * 4); for (i = 0; i < NP * 4; i++) ps[i] = rnd(); var vP = vao(pa, [['s', ps, 4]]);
    /* 水面：真的波动方程，鼠标划过、盘子入水都会起波纹 */
    var NW = 256, wh = new F(NW), wvv = new F(NW), out = new F(NW), wt = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, wt); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
    var bt = gl.createTexture(), bedDirty = true, ft = gl.createTexture(), fb = gl.createFramebuffer(), bw = 0, bh = 0;
    var W = 0, H = 0, dpr = 1, q = 1, amb = 1, panX = 1e4;
    function resize(w, h, px) {
      W = w; H = h; panX = px; plant(); dpr = Math.min(g.devicePixelRatio || 1, 2); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); bedDirty = true; fbo();
    }
    function fbo() {
      var k = Math.min(1.15, 1250 / Math.max(W, H * .8)) * q; bw = Math.max(2, Math.round(W * k)); bh = Math.max(2, Math.round(H * k));
      gl.bindTexture(gl.TEXTURE_2D, ft); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ft, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function poke(x, f) { var c = x / W * (NW - 1); for (var i = Math.max(1, Math.floor(c - 6)); i < Math.min(NW - 1, c + 7); i++) wvv[i] += f * Math.exp(-Math.pow((i - c) / 2.4, 2)); }
    function surf(x) { var c = Math.max(0, Math.min(NW - 1.001, x / W * (NW - 1))), i = Math.floor(c), f = c - i; return out[i] * (1 - f) + out[i + 1] * f; }
    function waves(t, dt) {
      var n = Math.max(1, Math.min(4, Math.round(dt * 120)));
      while (n--) { for (var i = 1; i < NW - 1; i++) wvv[i] = (wvv[i] + .22 * (wh[i - 1] + wh[i + 1] - 2 * wh[i])) * .988; for (i = 1; i < NW - 1; i++) wh[i] = (wh[i] + wvv[i]) * .9985; }
      for (i = 0; i < NW; i++) { var x = i / NW * W; out[i] = Math.max(-22, Math.min(22, wh[i])) + amb * (2.6 * Math.sin(x * .0061 + t * .62) + 1.7 * Math.sin(x * .0137 - t * .81 + 1) + .8 * Math.sin(x * .031 + t * 1.5)); }
    }
    function common(P, s) { gl.useProgram(P.p); var u = P.u; u.R && gl.uniform2f(u.R, W, H); u.yw && gl.uniform1f(u.yw, s.yw); u.T && gl.uniform1f(u.T, s.t); u.C && gl.uniform1f(u.C, s.pal.c); u.Br && gl.uniform1f(u.Br, 1); u.Clr && gl.uniform1f(u.Clr, s.pal.clr); u.Bc && gl.uniform3fv(u.Bc, s.pal.b); u.Kd && gl.uniform3fv(u.Kd, s.pal.k); u.dpr && gl.uniform1f(u.dpr, dpr); }
    function moveFish(s, dt) {
      var asp = W / H * .5;
      fish.forEach(function (f, i) {
        /* 鱼的多少跟标准里的功能对应：Ⅰ、Ⅱ类两群，Ⅲ类还剩一群，Ⅳ类起游走 */
        var stay = f.s ? s.score < 1.9 : s.score < 2.95, tt = s.t * (f.s ? .055 : .075) + f.s * 2.4;
        var lo = -asp * f.z * .92, hi = (panX / W * 2 - 1) * asp * f.z - .12, cx = (lo + hi) / 2 + Math.sin(tt * 1.7) * (hi - lo) * .30, cy = .60 * f.z * .56 + Math.sin(tt * 2.9 + 1) * .07;
        var tx = stay ? Math.max(lo, Math.min(hi, cx + f.ox + .06 * Math.sin(s.t * .4 + f.ph * 9))) : -(asp * f.z + 1.1), ty = Math.min(cy + f.oy + .03 * Math.sin(s.t * .7 + f.ph * 20), D0 - .1);
        if (f.x === null) { f.x = tx; f.y = ty; f.vx = 0; f.vy = 0; }
        var k = stay ? .9 : .55; f.vx += ((tx - f.x) * k - f.vx) * Math.min(1, dt * (1.2 + f.lag)); f.vy += ((ty - f.y) * .8 - f.vy) * Math.min(1, dt * 1.5);
        var sp = Math.min(1.1, Math.abs(f.vx)); f.vx = sp * Math.sign(f.vx || 1); f.x += f.vx * dt; f.y += f.vy * dt;
        var want = Math.abs(f.vx) > .012 ? Math.sign(f.vx) : Math.sign(f.dir || 1); f.dir += (want - f.dir) * Math.min(1, dt * 3.2);
        var d = Math.abs(f.dir) < .12 ? .12 * (f.dir < 0 ? -1 : 1) : f.dir; fA.set([f.x, f.y, f.z, d], i * 4); f.tail += dt * (3.2 + 16 * sp); fK.set([f.L, f.ph, Math.max(-.4, Math.min(.4, f.vy * 1.3)), f.tail], i * 4);
      });
    }
    var D0 = .98;
    function bakeBed(s) {
      bedDirty = false; var k = Math.min(dpr, 2400 / W), w = Math.round(W * k), h = Math.round(H * k); gl.bindTexture(gl.TEXTURE_2D, bt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
      var f = gl.createFramebuffer(); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bt, 0); gl.viewport(0, 0, w, h); common(bed, s); gl.uniform1f(bed.u.px, W / w); gl.bindVertexArray(vBg.a); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    }
    function draw(s, dt) {
      if (bedDirty) bakeBed(s);
      gl.bindTexture(gl.TEXTURE_2D, wt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, NW, 1, 0, gl.RED, gl.FLOAT, out);
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, bw, bh); common(bg, s);
      gl.uniform1i(bg.u.wv, 0); gl.uniform1i(bg.u.bedT, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bt); gl.activeTexture(gl.TEXTURE0); gl.uniform1f(bg.u.px, W / bw); gl.uniform1f(bg.u.pan, panX); gl.uniform3fv(bg.u.S0, s.sky[0]); gl.uniform3fv(bg.u.S1, s.sky[1]); gl.uniform3fv(bg.u.M, s.sky[2]);
      gl.bindVertexArray(vBg.a); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.bindTexture(gl.TEXTURE_2D, ft); gl.useProgram(blit.p); gl.uniform1i(blit.u.t, 0); gl.uniform2f(blit.u.V, cv.width, cv.height); gl.bindVertexArray(vBl.a); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, cv.width, Math.max(0, Math.round((H - s.yw - 6) * dpr)));
      moveFish(s, dt); common(fi, s); gl.bindVertexArray(vF.a); gl.bindBuffer(gl.ARRAY_BUFFER, vF.b.f); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fA); gl.bindBuffer(gl.ARRAY_BUFFER, vF.b.k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fK); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (FS + 1) * 2, NF);
      common(gr, s); gl.uniform1f(gr.u.G, s.pal.g); gl.bindVertexArray(vG.a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, NB);
      common(pa, s); gl.bindVertexArray(vP.a); gl.drawArrays(gl.POINTS, 0, NP);
      var n = s.num; if (n.a > .01) { common(nu, s); gl.uniform4f(nu.u.box, n.x - n.h * .8, n.y - 12, n.x + n.h * .8, n.y + n.h + 12); gl.uniform4f(nu.u.n, n.x, n.y, n.h, 0); gl.uniform3f(nu.u.nw, n.b[6], n.b[7], n.b[8]); gl.uniform3f(nu.u.st, n.b[9], n.b[10], n.b[11]); gl.uniform3f(nu.u.sb, n.b[12], n.b[13], n.b[14]); gl.uniform2f(nu.u.b0, n.b[0], n.b[1]); gl.uniform2f(nu.u.b1, n.b[2], n.b[3]); gl.uniform2f(nu.u.b2, n.b[4], n.b[5]); gl.uniform1f(nu.u.na, n.a); gl.bindVertexArray(vN.a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.disable(gl.SCISSOR_TEST);
      common(di, s); gl.bindVertexArray(vD.a);
      s.discs.forEach(function (d) {
        var pad = d.r * 2.9 + 12, x0 = Math.min(d.x, d.fx) - pad, x1 = Math.max(d.x, d.fx) + pad;
        gl.uniform4f(di.u.box, x0, Math.min(d.fy - 24, d.y - pad), x1, d.y + pad); gl.uniform4f(di.u.d, d.x, d.y, d.r, d.rot); gl.uniform4f(di.u.e, d.vis, d.hot, d.bend, d.line); gl.uniform3fv(di.u.col, d.col); gl.uniform4f(di.u.fl, d.fx, d.fy, d.fs, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    }
    return { resize: resize, waves: waves, surf: surf, poke: poke, draw: draw, calm: function (v) { amb = v ? 0 : 1; }, quality: function (v) { if (v !== q) { q = v; fbo(); } return q; }, gl: gl };
  }
  g.WQ.Scene = Scene;
})(window);
