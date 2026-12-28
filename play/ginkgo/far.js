'use strict';
/* 银杏古寺 · 远山。山体是侵蚀算法算出来的真高度场（环形网格），光、影子、环境遮蔽离线烘在贴图里；近处和山脊线上的树是实例；雾和流云在着色器里动。
   接口：YXF.init / YXF.skip / YXF.draw（app.js 里已经留好）。生成脚本在 17_远山/脚本 */
window.YXF = (() => {
  const Y = {on: false, tree: 1, mist: 1}; let gl, J, LOW, G = {}, NT, NJ;
  // 远处的空气：近处（90 米内）跟主程序的雾一样，往外换成自己的：越远越蓝越淡，朝太阳那边亮而浓，背着太阳清楚一些。v=视线方向 L=距离 c=显示颜色
  const AIR = `uniform sampler2D NO;uniform float MS;
vec3 airc(vec3 v,float s){return mix(vec3(.400,.470,.560),vec3(.610,.654,.702),s)+vec3(.05,.045,.035)*smoothstep(.02,.30,v.z)*s;}
vec3 air(vec3 c,vec3 w,vec3 base){vec3 v=w-E;float L=length(v);v/=L;float x=dot(v,SUN)*.5+.5,s=smoothstep(.50,.90,x);
float T0=mix(.86*exp(-L/1650.),.39*exp(-pow(L/1450.,1.7))+.02,s);vec3 A=airc(v,s),T=pow(vec3(T0),vec3(.94,1.,1.10));
float hz=0.;if(MS>0.){vec2 q=w.xy/520.;float n1=texture(NO,q+t*vec2(.0011,.0006)).r,n2=texture(NO,q*2.7+vec2(.3,.7)-t*vec2(.0017,.0009)).r,n=n1*.65+n2*.35;
float z1=max(E.z,-60.),z2=max(w.z,-110.),d=(z2-z1)/42.;float od=L/470.*exp(-(z1+70.)/42.)*(abs(d)<.02?1.:(1.-exp(-d))/d);hz=1.-exp(-od*(.35+2.6*smoothstep(.36,.68,n))*MS);
float az=atan(v.x,v.y)*1.9099,k=0.;for(int i=0;i<3;i++){float R=i==0?mix(430.,300.,s):i==1?820.:1500.,g=smoothstep(R,R*1.22,L);if(g<=0.)break;float zz=E.z+v.z/max(length(v.xy),.1)*R,h=i==0?mix(-14.,-22.,s):i==1?mix(28.,62.,s):mix(110.,250.,s),th=i==0?mix(30.,38.,s):i==1?mix(46.,62.,s):mix(85.,110.,s);vec2 p=vec2(az*R/430.*.55,zz/(R*.42))+vec2(t*(i==1?-.0021:.0026),float(i)*.37);float m=texture(NO,p).r*.62+texture(NO,p*2.9+vec2(t*.003,.2)).r*.38;m=mix(smoothstep(.44,.70,m),.18+.75*m,.8*s)*exp(-pow((zz-h)/th,2.));k=1.-(1.-k)*(1.-m*g*(i==1?.62:.80));}hz=1.-(1.-hz)*(1.-k*MS);}
vec3 f=c*T+A*(1.-T);f=mix(f,mix(A*vec3(.77,.785,.795),A*1.06+vec3(.035,.022,.0)*s,mix(1.,smoothstep(-25.,70.,w.z),s)),hz*.85);return mix(base,f,smoothstep(mix(70.,52.,s),mix(190.,125.,s),L));}`;
  // 深度：700 米内和主画面一样，再远的压在剩下那一点里
  const DEP = `vec4 dep(vec4 p){if(p.w>700.){float a=1.0001667-.2000167/700.*1.,b=(1.-700./p.w)/(1.-700./6000.);p.z=(a+(1.-a)*.98*b)*p.w;}return p;}`;
  Y.skip = c => c.fs;
  Y.init = async o => {
    ({gl, LOW} = o); const {prog, buf, tex, upload, img, bin, FOG, LUTF, M, D} = o, s = LOW ? '_s' : ''; J = await (await fetch('data/far.json')).json(); const m = J.m[LOW ? 'lo' : 'hi']; NT = m.nt; NJ = m.nj;
    const [mb, tb, ti, ai] = await Promise.all([bin(`data/far_mesh${s}.bin`, 1), bin('data/far_tree.bin', 1), img(`data/far_tex${s}.webp`), img('data/far_atlas.webp')]), kb = new Uint8Array(await bin('data/far_kill.bin', 1));
    // 网格：每个顶点 列、行、log 距离、高度
    const b = new Uint8Array(mb), n = NT * NJ, q = [0, 1].map(k => { const a = new Uint16Array(n), lo = k * 2 * n, hi = lo + n; for (let j = 0; j < NJ; j++) { let p = 0, d = 0; for (let i = 0; i < NT; i++) { const e = j * NT + i, z = b[lo + e] | b[hi + e] << 8, v = z >> 1 ^ -(z & 1); if (i === 0) p = v; else { d = i === 1 ? v : d + v; p += d; } a[e] = p & 65535; } } return a; });
    // 每棵树落到实际画出来的网格上（网格比高度场粗，不这样山脊上的树会悬空）
    { const v = new Int16Array(tb), [R, Z] = q, zc = (i, a) => { let l = 0, h = NJ - 1; while (h - l > 1) { const c = l + h >> 1; if (R[c * NT + i] <= a) l = c; else h = c; } const r0 = R[l * NT + i], r1 = R[h * NT + i]; return Z[l * NT + i] + (Z[h * NT + i] - Z[l * NT + i]) * Math.min(Math.max((a - r0) / Math.max(r1 - r0, 1), 0), 1); };
      for (let i = 0; i < v.length; i += 6) { const x = v[i] / 32767 * 2000 - J.cx, y = v[i + 1] / 32767 * 2000 - J.cy, a = (Math.log(Math.hypot(x, y)) - m.r[0]) / (m.r[1] - m.r[0]) * 65535, u = (Math.atan2(x, y) / 6.2831853 + 1) % 1 * NT, k = Math.floor(u) % NT; if (a < R[k]) continue; const z = zc(k, a) * (1 - u % 1) + zc((k + 1) % NT, a) * (u % 1); v[i + 2] = Math.round((m.z[0] + (m.z[1] - m.z[0]) * z / 65535) / 2000 * 32767); } }
    const SC = LOW ? 64 : 128, NS = NT / SC, sv = (SC + 1) * (NJ + 1), vd = new Uint16Array(NS * sv * 4), ex = Math.exp; G.sec = [];
    for (let k = 0, w = 0; k < NS; k++) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let j = 0; j < NJ; j++) for (let i = 0; i <= SC; i++) { const c = k * SC + i, e = j * NT + c % NT; vd[w++] = c; vd[w++] = j; vd[w++] = q[0][e]; vd[w++] = q[1][e]; if (!(i & 7)) { const r = ex(m.r[0] + (m.r[1] - m.r[0]) * q[0][e] / 65535), a = c / NT * 6.2831853, P = [J.cx + Math.sin(a) * r, J.cy + Math.cos(a) * r, m.z[0] + (m.z[1] - m.z[0]) * q[1][e] / 65535]; for (let u = 0; u < 3; u++) { lo[u] = Math.min(lo[u], P[u]); hi[u] = Math.max(hi[u], P[u]); } } }
      for (let i = 0; i <= SC; i++) { const c = k * SC + i, e = c % NT; vd[w++] = c; vd[w++] = 65535; vd[w++] = q[0][e]; vd[w++] = q[1][e]; }   // 最里圈往下垂一道裙边，低头从石缝里看不会漏底
      lo[2] -= 50; G.sec.push({c: lo.map((v, u) => (v + hi[u]) / 2), r: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 8}); }
    // 每个格子的对角线连「远近更接近」的那两个角，山脊才不会出锯齿
    const nI = SC * NJ * 6, id = new Uint16Array(NS * nI); for (let k = 0, w = 0; k < NS; k++) for (let j = 0; j < NJ - 1; j++) for (let i = 0; i < SC; i++) { const a = j * (SC + 1) + i, c = a + SC + 1, e = j * NT + k * SC + i, e1 = j * NT + (k * SC + i + 1) % NT, R = q[0], f = Math.abs(R[e1] - R[e + NT]) < Math.abs(R[e] - R[e1 + NT]); id[w++] = a; id[w++] = a + 1; id[w++] = f ? c : c + 1; id[w++] = f ? a + 1 : a; id[w++] = c + 1; id[w++] = c; if (j === NJ - 2 && i === SC - 1) for (let s = 0; s < SC; s++) { const u = NJ * (SC + 1) + s; id[w++] = u; id[w++] = u + 1; id[w++] = s; id[w++] = s; id[w++] = u + 1; id[w++] = s + 1; } }
    gl.bindVertexArray(null); const vb = buf(gl.ARRAY_BUFFER, vd), ib = buf(gl.ELEMENT_ARRAY_BUFFER, id); G.ni = nI; G.sec.forEach((c, k) => { c.o = k * nI * 2; c.a = gl.createVertexArray(); gl.bindVertexArray(c.a); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, false, 8, k * sv * 8); });
    // 寺院底下的底盘：一把扇形，接住裙边，从石板裂缝、平台边往下看不会漏出天空
    { const F = 128, fd = new Uint16Array((F + 2) * 4); fd.set([0, 61000, 0, 0]); for (let i = 0; i <= F; i++) { const c = i * NT / F, e = c % NT; fd.set([c, 62000, q[0][e], q[1][e]], (i + 1) * 4); } G.fan = gl.createVertexArray(); G.nf = F + 2; gl.bindVertexArray(G.fan); buf(gl.ARRAY_BUFFER, fd); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, false, 8, 0); gl.bindVertexArray(null); }
    G.tex = upload(ti, {wrapS: gl.REPEAT, lod: 6}); G.atl = upload(ai, {alpha: 1, lod: 4}); if (o.aniso) { gl.bindTexture(gl.TEXTURE_2D, G.tex); gl.texParameterf(gl.TEXTURE_2D, o.aniso.TEXTURE_MAX_ANISOTROPY_EXT, LOW ? 2 : 4); }
    const LU = 'uniform sampler3D LU;' + LUTF, P = v => `vec4(${[m.r[0], m.r[1] - m.r[0], m.z[0], m.z[1] - m.z[0]].map(x => x.toFixed(5)).join(',')})`;
    G.pt = prog(`layout(location=0)in vec4 a;uniform mat4 VP;out vec3 w;out vec2 uv;${DEP}void main(){const vec4 K=${P()};float sk=step(60000.,a.y),fl=sk*step(a.y,63000.),ce=fl*step(a.y,61500.),th=a.x/${NT.toFixed(1)}*6.28318531,r=exp(K.x+K.y*a.z/65535.)*(1.-.05*sk*(1.-fl))*(1.-ce);w=vec3(${J.cx.toFixed(1)}+sin(th)*r,${J.cy.toFixed(1)}+cos(th)*r,mix(K.z+K.w*a.w/65535.,ce>.5?-70.:min(K.z+K.w*a.w/65535.-45.,-62.),sk));uv=vec2(a.x/${NT.toFixed(1)},a.y*(1.-sk)/${(NJ - 1).toFixed(1)});if(sk>.5)uv.y=-1.;gl_Position=dep(VP*vec4(w,1.));}`,
      `in vec3 w;in vec2 uv;out vec4 o;uniform sampler2D T;uniform float RAW;${LU}${FOG}uniform float t;${AIR}
${LOW ? '' : `vec3 tri(vec3 p){return vec3(texture(NO,p.yz).r,texture(NO,p.xz).r,texture(NO,p.xy).r);}`}
void main(){float L=length(w-E),k=1.-smoothstep(60.,240.,L),kn=1.-smoothstep(45.,150.,L);vec3 N=cross(dFdx(w),dFdy(w));N*=N;N/=N.x+N.y+N.z+1e-12;vec3 c=pow(texture(T,uv,kn*2.).rgb,vec3(2.2))*${J.kc.toFixed(3)};c*=mix(1.,.07,clamp(-uv.y*6.,0.,1.));if(k>0.){${LOW ? 'float n=texture(NO,w.xy*.21+w.z*vec2(.13,.17)).r*.55+texture(NO,w.xy*.83+w.z*vec2(.6,.4)).r*.45;c*=1.+(n-.5)*1.1*k;' : 'float a=dot(N,tri(w*.11)),b=dot(N,tri(w*.43+.37)),n=a*.5+b*.5;c*=exp((n-.5)*mix(1.2,4.2,kn)*k);c=mix(c,c*vec3(1.32,.96,.55),smoothstep(.48,.66,b)*kn*.55);'}}
vec3 g=lut(c*pow(EX,2.4))/EX;if(RAW>.5){o=vec4(g*EX,0.);return;}o=vec4(air(g*EX,w,fog(g,w)),0.);}`);
    // 树：竖着的小面片，按「看过去的方向和太阳差多少」挑图
    const tt = gl.createBuffer(), col = a => a.map(c => `vec3(${c.map(v => v.toFixed(4)).join(',')})`).join(','); gl.bindBuffer(gl.ARRAY_BUFFER, tt); gl.bufferData(gl.ARRAY_BUFFER, tb, gl.STATIC_DRAW); G.tb = tt; const qd = buf(gl.ARRAY_BUFFER, new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1])); G.tv = gl.createVertexArray(); gl.bindVertexArray(G.tv); gl.bindBuffer(gl.ARRAY_BUFFER, qd); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); for (const i of [1, 2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    G.pi = prog(`layout(location=0)in vec2 q;layout(location=1)in vec3 p;layout(location=2)in vec2 hk;layout(location=3)in vec4 s;uniform mat4 VP;uniform vec3 E0,SN;uniform float KM;out vec3 w;out vec2 uv;flat out vec3 c1,c2;out float ls;${DEP}const vec3 A1[12]=vec3[](${col(J.c1)}),A2[12]=vec3[](${col(J.c2)});
void main(){vec3 P=p*2000.;vec2 d=normalize(P.xy-E0.xy);float h=hk.x*16./255.;int k=int(hk.y+.5);bool fl=s.w>.002;float rel=(atan(SN.x,SN.y)-atan(d.x,d.y))*1.2732395;if(fl)rel=-rel;float v=mod(floor(rel+.5),8.);w=P+vec3(d.y,-d.x,0.)*q.x*h*.5+vec3(0.,0.,(q.y*1.0-.03)*h);vec2 e=vec2(fl?-q.x:q.x,1.-q.y)*vec2(.492,.992)+vec2(.5,.004);uv=(vec2(float(k),v)+e)/vec2(12.,8.);
vec3 al=mix(A1[k],A2[k],s.x);c1=al*vec3(1.249,1.02,.732)*9.04*.40*s.y*mix(.55,1.,smoothstep(1.5,5.,h));c2=al*(vec3(.483,.523,.575)+vec3(.12,.10,.072))*s.z;ls=q.y;gl_Position=dep(VP*vec4(w,1.));}`,
      `in vec3 w;in vec2 uv;flat in vec3 c1,c2;in float ls;out vec4 o;uniform sampler2D T;uniform float RAW;${LU}${FOG}uniform float t;${AIR}
void main(){vec4 x=texture(T,uv);float e=clamp(fwidth(x.a)*1.2,.12,1.);float a=clamp((x.a-.42)/e+.5,0.,1.);if(a<.05)discard;vec3 c=(c1*x.r+c2*x.g*(.55+.45*smoothstep(0.,.5,ls)))*mix(.6,1.,x.b);vec3 g=lut(c*pow(EX,2.4))/EX;if(RAW>.5){o=vec4(g*EX,a);return;}o=vec4(air(g*EX,w,fog(g,w)),a);}`);
    // 旧场景里保留区外面的东西停掉：整块的不画，跨在边上的把外面的三角形压没
    // 名单按块的序号记；旧几何重新导出过（校验码对不上）就不停，免得停错东西：这时要重跑 f0、f8、f9、f7
    const ok = M.chunks.reduce((s, c) => Math.imul(s, 31) + c.i + c.n >>> 0, 0) === J.sig; if (!ok) { console.warn('远山：旧场景的几何换过了，停画名单作废，请重跑 17_远山/脚本 的 f0 f8 f9 f7'); J.skip = []; J.leaf = []; }
    for (const c of D.ch) c.fs = 0; for (const i of J.skip) D.ch[i].fs = 1;
    for (let q = 0; ok && q < kb.length;) { const c = D.ch[kb[q] | kb[q + 1] << 8], n = kb[q + 2] | kb[q + 3] << 8, id = new Uint16Array(n * 3); q += 4; gl.bindVertexArray(c.a); gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER, c.i * 2, id); for (let k = 0; k < n; k++) if (kb[q + (k >> 3)] >> (k & 7) & 1) id[k * 3 + 1] = id[k * 3 + 2] = id[k * 3]; gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, c.i * 2, id); q += n + 7 >> 3; }
    gl.bindVertexArray(null); Y.G = G; Y.J = J; Y.on = true;
  };
  // 保留区外的叶片和落叶也停掉（主程序在 init 之后才建它们，所以第一帧再做）
  const leaves = D => { const [x0, y0, x1, y1] = [-82, -64, 48, 120], n = D.nl, a = new Int16Array(n * 16); gl.bindVertexArray(D.lv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)); gl.getBufferSubData(gl.ARRAY_BUFFER, 0, a); const bx = J.leaf || [], cell = new Map(); bx.forEach(b => { for (let i = b[0] >> 2; i <= b[3] >> 2; i++) for (let j = b[1] >> 2; j <= b[4] >> 2; j++) { const q = i * 1000 + j; (cell.get(q) || cell.set(q, []).get(q)).push(b); } });   // leaf：没了依托、会悬空的叶簇
    let k = 0; for (let i = 0; i < n; i++) { const x = a[i * 16] / 32767 * 163.835, y = a[i * 16 + 1] / 32767 * 163.835, z = a[i * 16 + 2] / 32767 * 163.835, c = cell.get((x >> 2) * 1000 + (y >> 2)); if (c && c.some(b => x >= b[0] && x <= b[3] && y >= b[1] && y <= b[4] && z >= b[2] && z <= b[5]) || x < x0 || x > x1 || y < y0 || y > y1 || x > 14 && y > 90) { for (let j = 4; j < 11; j++) if (j !== 7) a[i * 16 + j] = 0; k++; } } gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); gl.bindVertexArray(null); D.gc = D.gc.filter(c => c.c[0] > x0 && c.c[0] < x1 && c.c[1] > y0 && c.c[1] < y1); Y.killed = k; };
  Y.draw = ({E, VP, com, LT, S, D, use, tx, W, H}) => {
    if (Y.killed == null) leaves(D);
    const pl = [0, 1, 2, 3].map(i => { const w = [0, 1, 2, 3].map(k => VP[k * 4 + 3]), a = [0, 1, 2, 3].map(k => VP[k * 4 + (i >> 1)]), s = i & 1 ? -1 : 1, q = w.map((v, k) => v + s * a[k]), l = Math.hypot(q[0], q[1], q[2]); return q.map(v => v / l); }), see = (c, r) => pl.every(q => q[0] * c[0] + q[1] * c[1] + q[2] * c[2] + q[3] > -r);
    const u = {...com, RAW: S.raw ? 1 : 0, MS: LOW ? Y.mist * .9 : Y.mist}; gl.disable(gl.CULL_FACE); use(G.pt, u); tx(G.pt, 'T', 0, G.tex); tx(G.pt, 'NO', 1, D.noise); tx(G.pt, 'LU', 5, D.lut, gl.TEXTURE_3D); let nt = 0;
    for (const c of G.sec) if (see(c.c, c.r)) { gl.bindVertexArray(c.a); gl.drawElements(gl.TRIANGLES, G.ni, gl.UNSIGNED_SHORT, c.o); nt++; }
    gl.bindVertexArray(G.fan); gl.drawArrays(gl.TRIANGLE_FAN, 0, G.nf);
    if (Y.tree) { use(G.pi, u); tx(G.pi, 'T', 0, G.atl); tx(G.pi, 'NO', 1, D.noise); tx(G.pi, 'LU', 5, D.lut, gl.TEXTURE_3D); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, false); gl.bindVertexArray(G.tv); gl.bindBuffer(gl.ARRAY_BUFFER, G.tb); let ni = 0;
      J.tree.forEach(([i, n, x, y, z, r], g) => { if (!n || !see([x, y, z], r)) return; if (LOW) n = Math.ceil(n * .55); const o = i * 12; gl.vertexAttribPointer(1, 3, gl.SHORT, true, 12, o); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, false, 12, o + 6); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 12, o + 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); ni += n; }); gl.colorMask(true, true, true, true); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); Y.ni = ni; }
    Y.nt = nt; gl.bindVertexArray(null);
  };
  return Y;
})();
