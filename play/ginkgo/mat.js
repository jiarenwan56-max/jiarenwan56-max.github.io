'use strict';
/* 材质：把 UE 里石头、木头、瓦、泥土的材质公式搬进网页。光分两层：漫射光 + 直射太阳（烘好的），凹凸、粗糙、高光每个像素现算 */
const YXM = (() => {
// 顶点：位置、材质号、每块料的随机数、贴图坐标、法线、木纹方向
const VS = `layout(location=0)in vec3 p;layout(location=1)in vec2 t;layout(location=2)in vec2 mv;layout(location=3)in vec4 nv;layout(location=4)in vec2 gv;
uniform vec3 O,S;uniform mat4 VP;uniform vec4 BL,TP,TQ;uniform vec3 TT,RP[7];uniform vec2 WF;out vec3 w,w0;out vec2 uv;out vec3 nn;flat out int mi;flat out vec2 vc;flat out vec3 gr;
vec3 oct(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.);return normalize(v);}
void main(){w=O+S*p;w0=w;   // w0：没动之前的位置，花纹按它取，才不会在动的东西上滑

if(TP.w>1.5){float t=(TP.z-w.z)/.0783333;if(t<=0.)w+=RP[0]-TP.xyz;else{t=min(t,6.);int i=min(int(t),5);float f=t-float(i);vec3 a=i>0?RP[i-1]:RP[0]+vec3(0.,0.,.0783333),b=RP[i],c=RP[i+1],e=i<5?RP[i+2]:2.*c-b;   // 麻绳：沿着 6 节的曲线弯
vec3 C=.5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-e)*f*f+(3.*b-a-3.*c+e)*f*f*f),T=normalize((c-a)+2.*(2.*a-5.*b+4.*c-e)*f+3.*(3.*b-a-3.*c+e)*f*f),v=vec3(w.xy-TP.xy,0.);vec4 r=normalize(vec4(T.y,-T.x,0.,1.-T.z));w=C+v+2.*cross(r.xyz,cross(r.xyz,v)+r.w*v);}}
else if(TP.w>.5){vec3 v=w-TP.xyz;v+=2.*cross(TQ.xyz,cross(TQ.xyz,v)+TQ.w*v);w=TP.xyz+v+TT;}   // 碰得动的小东西
else if(BL.w>.5&&w.x>8.4){const vec2 d=vec2(.6,-.8);vec2 q=w.xy-vec2(8.99,9.62),c=w.xy-vec2(10.18,8.03);float s=dot(q,d),e=dot(q,vec2(.8,.6));   // 铜钟晃、撞木荡
if(abs(e)<.13&&s>-.35&&s<1.30&&w.z>.44&&w.z<1.96){float k=clamp((1.80-w.z)/1.11,0.,1.);w.xy+=d*BL.x*k;w.z+=BL.x*BL.x*.37*k;}
else if(dot(c,c)<.40&&w.z>.14&&w.z<1.87){float a=dot(c,d),h=w.z-1.87,cs=cos(BL.y),sn=sin(BL.y);w.xy+=d*(a*cs-h*sn-a);w.z=1.87+a*sn+h*cs;}}
uv=t;nn=oct(nv.xy);gr=oct(gv);mi=int(mv.x+.5);if(mi==int(WF.x)&&abs(w.x)<8.&&w.y>-9.&&w.y<-.5&&w.z>-1.2&&w.z<4.5&&max(abs(nn.x),abs(nn.y))>.965)mi=int(WF.y);vc=vec2(mv.y/255.,max(nv.z,0.));gl_Position=VP*vec4(w,1.);}`;
const HEAD = `precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler3D;precision highp sampler2DShadow;
in vec3 w,w0;in vec2 uv;in vec3 nn;flat in int mi;flat in vec2 vc;flat in vec3 gr;out vec4 o;
uniform highp vec4 TP,TQ;uniform sampler2D TA,TS,GR,MT,K;uniform sampler2DArray TD,TN;uniform sampler3D LU;uniform sampler2DShadow H;uniform mat4 SM;uniform vec4 C;uniform float CS,BK;uniform vec3 SC;uniform float SK,DB,BI,SB;
#if defined(PROP)||defined(RELIEF)
uniform sampler2D PA,PN;
#endif
vec3 X,Y;vec4 FT=vec4(1.,1.,1.,0.);   // 贴金、釉面：反光的颜色和强弱（只有新神龛的贴图带）
#ifdef LITE
#define DET 0.
#else
#define DET 1.
#endif
#define M(i) texelFetch(MT,ivec2(i,mi),0)
float L3(vec3 c){return dot(c,vec3(.33,.5,.17));}
vec3 wt(vec3 n,float k){vec3 b=pow(abs(n),vec3(k));b/=b.x+b.y+b.z+1e-5;b=max(b-.03,0.);return b/(b.x+b.y+b.z);}
vec3 td(float l,vec2 q,vec2 a,vec2 b){return textureGrad(TD,vec3(q,l),a,b).rgb;}
vec2 tn(float l,vec2 q,vec2 a,vec2 b){return textureGrad(TN,vec3(q,l),a,b).rg*2.-1.;}
vec3 triC(float l,vec3 p,vec3 b,float s){vec3 r=vec3(0.);
if(b.x>0.)r+=b.x*td(l,vec2(p.y,-p.z),vec2(X.y,-X.z)*s,vec2(Y.y,-Y.z)*s);
if(b.y>0.)r+=b.y*td(l,vec2(p.x,-p.z),vec2(X.x,-X.z)*s,vec2(Y.x,-Y.z)*s);
if(b.z>0.)r+=b.z*td(l,p.xy,X.xy*s,Y.xy*s);return r;}
vec3 triN(float l,vec3 p,vec3 b,float s){vec3 r=vec3(0.);vec2 t;
if(b.x>0.){t=tn(l,vec2(p.y,-p.z),vec2(X.y,-X.z)*s,vec2(Y.y,-Y.z)*s);r+=b.x*vec3(0.,t.x,-t.y);}
if(b.y>0.){t=tn(l,vec2(p.x,-p.z),vec2(X.x,-X.z)*s,vec2(Y.x,-Y.z)*s);r+=b.y*vec3(t.x,0.,-t.y);}
if(b.z>0.){t=tn(l,p.xy,X.xy*s,Y.xy*s);r+=b.z*vec3(t.x,t.y,0.);}return r;}
float gr1(vec2 q,vec2 a,vec2 b){return textureGrad(GR,q,a,b).r;}
float triG(vec3 p,vec3 b,float s){float r=0.;
if(b.x>0.)r+=b.x*gr1(vec2(p.y,-p.z),vec2(X.y,-X.z)*s,vec2(Y.y,-Y.z)*s);
if(b.y>0.)r+=b.y*gr1(vec2(p.x,-p.z),vec2(X.x,-X.z)*s,vec2(Y.x,-Y.z)*s);
if(b.z>0.)r+=b.z*gr1(p.xy,X.xy*s,Y.xy*s);return r;}
#define sat(x) clamp(x,0.,1.)
`;
const SURF = `vec3 mat(vec3 p,vec3 n,vec3 fn,float L,out vec3 nd,out float ro,out float sp){
vec4 A=M(0),Ti=M(1),Pt=M(2),Tp=M(3),B=M(4),R=M(5),Fo=M(6),Fc=M(7),I=M(8);sp=I.w;vec3 b=wt(n,6.);
float g1=triG(p/A.w,b,1./A.w),g2=triG(p/(A.w*.23)+.37,b,1./(A.w*.23)),g3=triG(p/(A.w*4.1)+.71,b,1./(A.w*4.1));vec3 c,dn;
if(A.y>.5){vec3 g=normalize(vec3(gr.x,-gr.y,gr.z)),a=normalize(cross(abs(g.z)>.8?vec3(1.,0.,0.):vec3(0.,0.,1.),g)),d=cross(g,a),x,y;
if(abs(dot(fn,g))>.72){x=a;y=d;}else{float q=atan(dot(fn,d),dot(fn,a));q=floor(q/.19635+.5)*.19635;x=g;y=cross(a*cos(q)+d*sin(q),g);}
float s=1./A.x;vec2 q=vec2(dot(p,x),dot(p,y))*s+vc.x*vec2(7.1,3.3),q1=vec2(dot(X,x),dot(X,y))*s,q2=vec2(dot(Y,x),dot(Y,y))*s;c=td(I.x,q,q1,q2);vec2 t=tn(I.y,q,q1,q2);dn=t.x*x+t.y*y;}
else{float s=1./A.x;vec3 po=p;if(mod(floor(vc.x*255.+.5),2.)>.5)po+=vc.x*vec3(37.1,23.7,51.3);c=triC(I.x,po*s,b,s);dn=triN(I.y,po*s,b,s);
if(DET>0.&&A.x>2.&&L<14.){float f=(1.-smoothstep(5.,14.,L)),s2=s*4.3;vec3 e=triC(I.x,po.yxz*s2+.41,b.yxz,s2);c*=mix(1.,sat(L3(e)/R.z*.75+.25)*1.05,f*.28);dn+=triN(I.y,po*s2+.41,b,s2)*f*.42;}}
float l=L3(c)/R.z;vec3 k=mix(c,Ti.rgb*l,Ti.a);
float pm=smoothstep(0.,.10,Pt.a+(g2-.5)*.9+(g1-.5)*.9+(l-1.)*.22+(vc.x-.5)*.35-vc.y*vc.y*.10-.5)*step(.01,Pt.a);
k=mix(k,Pt.rgb*mix(.62,1.18,sat(l*.55))*mix(.7,1.15,g2),pm);ro=mix(R.x,R.y,pm)+(g2-.5)*.22-(l-1.)*.05;k*=mix(1.-B.w,1.+B.w,vc.x);
if(B.z>0.){vec2 q=vec2((p.x+p.y)/1.9,p.z/11.);float st=gr1(q,vec2((X.x+X.y)/1.9,X.z/11.),vec2((Y.x+Y.y)/1.9,Y.z/11.));k*=mix(1.,sat(.35+st*1.25),B.z*(1.-abs(n.z)));}
k*=mix(1.,mix(.55,1.35,g3),R.w*.8);k*=mix(1.,mix(.72,1.14,g1),.5);
float tm=Tp.a<.01?0.:smoothstep(0.,.14,sat((n.z-B.x)*3.)*Tp.a+(g1-.5)*.9+(g2-.5)*.5-.5);
if(tm>0.){float s=1./B.y;k=mix(k,td(I.z,p.xy*s,X.xy*s,Y.xy*s)*Tp.rgb,tm);ro=mix(ro,.92,tm);}
if(Fo.z>.01){float fm=smoothstep(0.,.22,sat((Fo.x+Fo.y-p.z)/Fo.y)*Fo.z+(g1-.5)*.9+(g2-.5)*.6+(l-1.)*.25-.42);if(fm>0.){float s=1./max(Fo.w,.1);vec3 m=triC(I.z,p*s,b,s)*Fc.rgb;float hh=sat((p.z-Fo.x)/Fo.y+(g1-.5)*.7+(g2-.5)*.4),e=sat(smoothstep(.22,.42,hh)*(1.-smoothstep(.55,.8,hh))*.75+smoothstep(.25,.8,vc.x)*.5);m*=mix(vec3(1.),vec3(.50,1.05,.30),e);m*=mix(1.,.38,smoothstep(.2,.75,vc.x));k=mix(k,m,fm);ro=mix(ro,.95,fm);}}
ro=sat(ro);nd=normalize(n+dn*A.z*mix(1.,.35,pm)*(1.-.5*tm));return sat(k);}`;
const TERR = `vec3 un2(float l,vec2 q,float s,float m){vec2 a=X.xy*s,b=Y.xy*s;mat2 r=mat2(.809,.588,-.588,.809)*.77;return mix(td(l,q,a,b),td(l,r*q+.31,r*a,r*b),m);}
vec2 un3(float l,vec2 q,float s,float m){vec2 a=X.xy*s,b=Y.xy*s;mat2 r=mat2(.809,.588,-.588,.809)*.77;return mix(tn(l,q,a,b),tn(l,r*q+.31,r*a,r*b),m);}
vec3 mat(vec3 p,vec3 n,vec3 fn,float L,out vec3 nd,out float ro,out float sp){
vec4 So=M(0),Ne=M(1),Li=M(2),Mo=M(3),Ro=M(4),Sl=M(5),Fa=M(6),I=M(8),I2=M(9);sp=.22;vec3 b=wt(n,5.);
float g1=triG(p/2.3,b,1./2.3),g2=triG(p/9.+.37,b,1./9.),g3=triG(p/41.+.71,b,1./41.),g4=gr1(p.xy/170.,X.xy/170.,Y.xy/170.),fr=smoothstep(45.,130.,L);g1=mix(g1,.5,fr*.75);g2=mix(g2,gr1(p.yx/29.+.2,X.yx/29.,Y.yx/29.),fr);float m2=smoothstep(.35,.65,g2),sl=n.z+(g2-.5)*.30+(g1-.5)*.16,rock=1.-smoothstep(Sl.x,Sl.y,sl);
float s=1./1.7;vec3 so=un2(I.x,p.xy*s,s,m2);so=dot(so,vec3(.3,.5,.2))/.30*So.rgb;vec2 sn=un3(I2.x,p.xy*s,s,m2);
s=1./1.3;vec3 ne=un2(I.y,p.xy*s,s,m2)*Ne.rgb;vec2 nn_=un3(I2.y,p.xy*s,s,m2);s=1./1.5;vec3 li=un2(I.z,p.xy*s,s,m2)*Li.rgb;vec2 ln=un3(I2.z,p.xy*s,s,m2);
float kn=smoothstep(0.,.20,(g3-.5)*1.5+(g1-.5)*.9+Ne.a-.5),kl=smoothstep(0.,.16,(.5-g3)*1.3+(g2-.5)*1.1+(g1-.5)*.7+Li.a-.5);vec3 c=mix(mix(so,ne,kn),li,kl);vec2 d=mix(mix(sn,nn_,kn),ln,kl);
s=1./1.1;vec3 mo=td(I.w,p.xy*s,X.xy*s,Y.xy*s)*Mo.rgb;float km=smoothstep(0.,.22,(g4-.5)*1.3+(g2-.5)*1.1+(g1-.5)*.8+Mo.a-.5);c=mix(c,mo,km);c*=mix(.62,1.28,g3)*mix(.74,1.18,g1);
s=1./Sl.z;vec3 rc=triC(I2.w,p*s,b,s);float rl=L3(rc)/.20;vec3 r3=mix(rc,Ro.rgb*rl,Ro.a);float cr=smoothstep(.30,.62,g1*.55+g2*.45);r3*=mix(.42,1.22,cr)*mix(.66,1.3,g3);vec3 dr=triN(M(7).x,p*s,b,s);
float wd=Fa.a*smoothstep(260.,900.,L)*(1.-rock*.75),cn=gr1(p.xy/19.+.13,X.xy/19.,Y.xy/19.)*.6+gr1(p.xy/7.3,X.xy/7.3,Y.xy/7.3)*.4;c=mix(c,Fa.rgb*mix(.35,1.55,smoothstep(.32,.68,cn))*mix(.7,1.25,g4),wd);
ro=mix(.95,.86,rock);nd=normalize(n+mix(vec3(d,0.)*Sl.w,dr*1.3,rock));c=mix(c,r3,rock);float sh=smoothstep(42.,80.,L)*(1.-smoothstep(500.,900.,L))*smoothstep(.75,.35,rock);if(sh>.01){vec2 q=p.xy/3.3,ic=floor(q);float bm=0.;vec3 bn=n,bc=c;for(int j=0;j<9;j++){vec2 g=ic+vec2(j%3-1,j/3-1),h=fract(sin(vec2(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3))))*43758.5453),e=(q-g-.15-.7*h)/(.3+.34*fract(h.x*17.3));float z=1.-dot(e,e)*mix(.75,1.5,g2)-.35*(gr1(p.xy/5.+h,X.xy/5.,Y.xy/5.)-.5);if(z>bm&&fract(h.y*31.7)<.25+.75*smoothstep(.3,.6,g3)){bm=z;float k=fract(h.x*53.1);bc=(k<.45?vec3(.27,.115,.03):k<.7?vec3(.32,.185,.05):k<.86?vec3(.13,.065,.03):vec3(.055,.068,.026))*mix(.7,1.25,fract(h.y*7.7));bn=normalize(vec3(e*1.1,.35+sqrt(z)));}}bm=smoothstep(.0,.12,bm)*sh;c=mix(c,bc*mix(.48,1.0,smoothstep(.0,.6,bn.z)),bm);nd=normalize(mix(nd,bn,bm*.9));}return sat(c);}`;
const PROP = `vec3 mat(vec3 p,vec3 n0,vec3 fn,float L,out vec3 nd,out float ro,out float sp){
vec4 Ti=M(0),D=M(1),R=M(2),Tp=M(3),I=M(8);sp=.35;vec3 n=texture(PN,uv).rgb*2.-1.;n=normalize(vec3(n.x,-n.y,n.z));vec3 b=wt(n,6.);
float g1=triG(p/D.w,b,1./D.w),g2=triG(p/(D.w*.23)+.37,b,1./(D.w*.23));vec4 pa=texture(PA,uv);float sh=1.-pa.a;vec3 c=pa.rgb;c*=c;c=mix(vec3(L3(c)),c,Ti.a)*Ti.rgb;
float s=1./D.x;vec3 dc=triC(I.x,p*s,b,s);float dl=L3(dc)/D.z;c*=mix(1.,sat(dl*.9+.1)*1.1,D.y);c*=mix(.72,1.2,g1);vec3 dn=triN(I.y,p*s,b,s);
float s2=s/.29;float d2=L3(triC(I.x,p.yxz*s2+.41,b.yxz,s2))/D.z;c*=mix(1.,sat(d2*.9+.1)*1.1,D.y*.75);dn+=.6*triN(I.y,p*s2+.41,b,s2);
ro=sat(.8*R.x+R.y+(g2-.5)*.2);if(sh>.02){ro=mix(ro,.34+(g2-.5)*.18,sh);sp=mix(sp,5.2,sh);float gt=smoothstep(.28,.37,sh);vec3 gq=c/max(max(c.r,c.g),max(c.b,.02));FT=vec4(mix(vec3(1.),pow(gq,vec3(mix(.8,.52,gt)))*vec3(1.02,.82,.72)*mix(.7,1.,gt),smoothstep(.02,.30,sh)),sh);c*=1.-.25*sh;}float tm=Tp.a<.01?0.:smoothstep(0.,.16,sat((n.z-R.z)*2.6)*Tp.a+(g1-.5)*.9+(g2-.5)*.55-.5);
if(tm>0.){float q=1./max(R.w,.1);c=mix(c,triC(I.z,p*q,b,q)*Tp.rgb,tm);ro=mix(ro,.93,tm);}nd=normalize(n+dn*max(D.y,.18)*(1.-.5*tm));return sat(c);}`;
// 线性亮度 -> UE 的调色和胶片曲线（从 UE 出的图里量出来的三维表）
const LUTF = `vec3 lut(vec3 c){vec3 x=clamp((log2(max(c,0.)+.0009765625)+10.)/16.,0.,1.);return texture(LU,x*(32./33.)+.5/33.).rgb;}`;
const PLIT = `uniform vec4 PL[4];uniform vec3 PW;vec3 plit(vec3 w,vec3 n){vec3 s=vec3(0.);for(int i=0;i<4;i++){float I=PL[i].w;if(I<=0.)continue;vec3 d=PL[i].xyz-w;float q=dot(d,d),k=max(1.-q/12.,0.);if(k<=0.)continue;float sh=d.z>0.?mix(.10,1.,smoothstep(.25,1.15,length(d.xy)/(d.z+.02))):1.;s+=PW*I*sh*k*k/(q+.02)*(max(dot(n,d)/sqrt(q+1e-5),0.)*.8+.2);}return s;}
`;
const MAIN = fog => `${LUTF}${fog}${PLIT}void main(){vec3 v3=w-E;float L=length(v3);vec3 V=-v3/L,dx=dFdx(w),dy=dFdy(w),rx=dFdx(w0),ry=dFdy(w0);X=vec3(rx.x,-rx.y,rx.z);Y=vec3(ry.x,-ry.y,ry.z);
if(BK>.5&&!gl_FrontFacing){o=vec4(fog(vec3(.05,.04,.034),w),0.);return;}
vec3 f=normalize(cross(dx,dy)),f0=normalize(cross(rx,ry));if(dot(f,V)<0.){f=-f;f0=-f0;}vec3 n0=normalize(nn),n=n0;if(TP.w>.5)n+=2.*cross(TQ.xyz,cross(TQ.xyz,n)+TQ.w*n);if(dot(n,f)<0.){n=-n;n0=-n0;}n=normalize(mix(n,f,.12));n0=normalize(mix(n0,f0,.12));
vec3 p=vec3(w0.x,-w0.y,w0.z),nu=vec3(n0.x,-n0.y,n0.z),fu=vec3(f0.x,-f0.y,f0.z),nd;float ro,sp;vec3 al=mat(p,nu,fu,L,nd,ro,sp);nd.y=-nd.y;if(TP.w>.5)nd+=2.*cross(TQ.xyz,cross(TQ.xyz,nd)+TQ.w*nd);vec3 nb=n;
#ifdef RELIEF
vec3 B=normalize(gr),t1=normalize(cross(abs(B.z)>.8?vec3(1.,0.,0.):vec3(0.,0.,1.),B)),t2=cross(B,t1);vec2 ab_=(vec2(texture(PA,uv).r,texture(PN,uv).r)*255.-128.)/127.;vec3 nr=normalize(t1*ab_.x+t2*ab_.y+B*sqrt(max(1.-dot(ab_,ab_),.02)));bool sb=abs(float(mi)-SB)<.5;nd=normalize(nr+(nd-n)*(sb?.08:.75));n=nr;
#endif
vec3 ea=texture(TA,uv).rgb;ea=pow(ea,vec3(2.5))*8.45;float es=texture(TS,uv).r;es*=es*11.*smoothstep(-.12,.10,dot(n,SUN));
#ifdef RELIEF
if(sb){float e2=textureLod(TS,uv,3.5).r;es=max(es,e2*e2*11.*.36);}
#endif

vec3 h=(SM*vec4(w,1.)).xyz;if(all(greaterThan(h,vec3(0.)))&&all(lessThan(h,vec3(1.)))){float s=0.;for(int i=0;i<4;i++)s+=texture(H,vec3(h.xy+vec2(i&1,i>>1)*.003-.0015,h.z-.004));es*=s*.25;}
float bl=length(w.xy-C.xy);if(bl<.55&&abs(w.z-C.z)<.3)ea*=mix(CS,1.,smoothstep(.05,.55,bl));
float g=max(dot(normalize(mix(n,nb,.6)),SUN),0.),d=max(dot(nd,SUN),0.),q=clamp((d+.05)/(g+.05),0.,2.2);vec3 dd=nd-mix(n,nb,.6);
#ifdef RELIEF
dd=nd-nb;float am=clamp(1.+dot(dd,normalize(vec3(0.,0.,.9)+SUN*.5))*.85+dot(dd,f)*.3,.35,1.7);
if(sb){q=.34+.66*pow(min(q,1.5),1.4);am=max(am,.66);al=mix(vec3(0.1181,0.1012,0.0796)*1.04,al,.24);}   // 台阶中间的石板：凹处留一点暖光，石纹不抢，斜着看才不像长毛
#else
float am=clamp(1.+dot(dd,normalize(vec3(0.,0.,.8)+f*.25))*.46+dot(dd,f)*.25,.5,1.4);
#endif
float l0=dot(ea,vec3(.3,.6,.1)),fr;ea*=pow(vec3(max(l0/.42,1.)),vec3(.27,.41,.37));   // 打包时压过的亮处还回来，颜色才不会发粉
bool bk=abs(float(mi)-BI)<.5;if(bk){   // 银杏树干：UE 里有三盏补光灯直接照它，要按灯的方向算树皮的沟，亮的地方也不压
fr=smoothstep(.45,2.2,l0);ea*=mix(vec3(1.),vec3(1.38,1.12,1.0),fr);vec3 D=vec3(0.),a;float d2;
a=vec3(.53,38.5,6.22)-w;d2=dot(a,a);D+=a*1100./(d2*sqrt(d2));a=vec3(2.49,39.5,8.82)-w;d2=dot(a,a);D+=a*420./(d2*sqrt(d2));a=vec3(-.71,32.6,1.35)-w;d2=dot(a,a);D+=a*170./(d2*sqrt(d2));D=normalize(D);
am=mix(am,clamp((max(dot(nd,D),0.)+.04)/(max(dot(n,D),0.)+.12),.12,1.8),fr);}
vec3 li=ea*am+SC*es*q;float lm=dot(li,vec3(.3,.6,.1));li*=lm>2.&&!bk?(2.+(lm-2.)*.45)/lm:1.;vec3 c=al*(li+plit(w,nd));
float r=max(ro,.28),a=r*r,nv=max(dot(nd,V),.02),vis=clamp(es/(max(g,.12)*SK),0.,1.);vec3 hv=normalize(V+SUN);float nh=max(dot(nd,hv),0.),vh=max(dot(V,hv),0.),a2=a*a,dn=nh*nh*(a2-1.)+1.,D=a2/(3.14159*dn*dn),k=a*.5,G=.25/((nv*(1.-k)+k)*(max(d,.02)*(1.-k)+k)),F0=.08*sp,Fr=F0+(1.-F0)*pow(1.-vh,5.);c+=SC*SK*(min(D*G*Fr*3.14159,6.)*d*vis);
vec3 rv=reflect(-V,nd);vec4 e=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(e.x*e.x,exp2(-9.28*nv))*e.x+e.y;vec2 ab=vec2(-1.04,1.04)*a4+e.zw;float up=smoothstep(-.25,.7,rv.z);c+=ea*FT.rgb*mix(mix(vec3(.55),vec3(1.5,1.62,1.8),up),vec3(.30)+vec3(4.4,3.9,3.3)*pow(max(dot(rv,vec3(.30,-.93,.21)),0.),3.),FT.w)*(F0*ab.x+ab.y)*clamp(1.+dot(rv,f)*2.,0.,1.);
if(DB>.5){vec3 z=DB<1.5?al:DB<2.5?nd*.5+.5:DB<3.5?ea*al*3.:DB<4.5?vec3(es):DB<5.5?vec3(ro):ea;o=vec4(DB<1.5||DB>2.5?pow(z,vec3(.4545)):z,0.);return;}
o=vec4(fog(lut(c*pow(EX,2.4))/EX,w),0.);}`;
return {VS, HEAD, SURF, TERR, PROP, MAIN, LUTF, PLIT};
})();
