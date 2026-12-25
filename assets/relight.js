// Candle relight: the visitor holds the light. Everything is computed live from layers rendered out of the Blender
// scene through the final camera (normals with and without the fine relief, color, roughness, metal, varnish, occlusion, depth).
// Without WebGL or JavaScript the still picture stays, and nothing else changes.
document.querySelectorAll('[data-relight]').forEach((box) => {
  const stage = box.querySelector('.rl-stage');
  const still = stage.querySelector('img');
  const buttons = [...box.querySelectorAll('.rl-steps button')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const files = JSON.parse(box.dataset.relight); // {info, color, layers, depth, flame}: full names, so that publish.mjs finds them
  const say = box.querySelector('.rl-say');
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) return;

  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
varying vec2 v;
uniform sampler2D C,L,D;
uniform vec4 crop;      // part of the picture on screen: x, y, width, height (0-1, y down)
uniform vec3 lp;        // the flame, in camera space (metres; z = distance from the lens)
uniform vec3 on;        // relief, color, gloss: 0 to 1
uniform vec2 dim,grid;  // size of one layer in pixels; tiles in the layer sheet
uniform float f,asp,power,far0,near0,room;
float lay(vec2 u,float i){vec2 h=.75/dim;u=clamp(u,h,1.-h);vec2 t=vec2(mod(i,grid.x),floor(i/grid.x));return texture2D(L,(t+u)/grid).r;}
float dep(vec2 u){vec2 q=texture2D(D,u).rg;float k=(floor(q.r*255.+.5)*32.+floor(q.g*31.875+.5))/8191.;return 1./mix(1./far0,1./near0,k);}
vec3 pos(vec2 u,float z){vec2 s=vec2(u.x*2.-1.,1.-u.y*2.);return vec3(s*vec2(1.,asp)/f*z,z);}
vec3 nrm(vec2 u,float i){vec2 n=vec2(lay(u,i),lay(u,i+1.))*2.-1.;n*=1.004;return vec3(n,sqrt(max(1.-dot(n,n),.0025)));}
float ggx(float nh,float a){float a2=a*a;float d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
float vis(float nl,float nv,float a){float k=a*.5;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
void main(){
  vec2 u=crop.xy+vec2(v.x,1.-v.y)*crop.zw;
  float z=dep(u);vec3 p=pos(u,z);
  vec3 n=normalize(mix(nrm(u,2.),nrm(u,0.),on.x));           // z of the normal points to the lens
  vec3 col=pow(texture2D(C,u).rgb,vec3(2.2));
  float r=mix(.72,lay(u,4.),on.z),m=lay(u,5.)*on.z,ct=lay(u,6.)*on.z,ao=lay(u,7.);
  vec3 b=mix(vec3(.34,.33,.315),col,on.y);
  vec3 q=lp-p;q.z=-q.z;                                       // same handedness as the normal
  float d2=dot(q,q),d=sqrt(d2);vec3 l=q/d,e=normalize(vec3(-p.xy,p.z)),h=normalize(l+e);
  float nl=max(dot(n,l),0.),nv=max(dot(n,e),.04),nh=max(dot(n,h),0.),lh=max(dot(l,h),0.);
  // shadows: walk from the surface to the flame through the depth layer
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),occ=0.;
  for(int i=0;i<30;i++){float t=(float(i)+.35+j*.9)/31.;t*=t*.35+.65;vec3 s=p+(lp-p)*t;s+=vec3(n.xy,-n.z)*.012;
    vec2 w=vec2(s.x,s.y/asp)*f/s.z;w=vec2(w.x*.5+.5,.5-w.y*.5);if(w.x<0.||w.x>1.||w.y<0.||w.y>1.)break;
    float g=s.z-dep(w),k=max(z/5.5,1.);occ=max(occ,smoothstep(.02*k,.055*k,g)*(1.-smoothstep(.45,.75,g)));}
  float sh=1.-occ*.93;
  vec3 fire=vec3(1.,.56,.255)*power/(d2+.05)*sh;
  vec3 f0=mix(vec3(.04),b,m);float a=max(r*r,.02);vec3 fr=f0+(1.-f0)*pow(1.-lh,5.);
  vec3 x=b*(1.-m)*fire*nl*.3183*mix(1.,ao,.55);
  x+=fire*nl*fr*ggx(nh,a)*vis(nl,nv,a)*mix(.35,1.,on.z);
  x+=fire*nl*ct*(.05+.95*pow(1.-lh,5.))*ggx(nh,.05)*vis(nl,nv,.05)*.8;
  // the room: a little cold light from the window side, so the dark is not empty
  float w=.45+.55*max(dot(n,normalize(vec3(-.75,.5,.45))),0.);
  x+=b*ao*ao*w*vec3(.40,.53,.66)*room;
  // glow in the damp air around the flame
  vec2 s0=vec2(lp.x,lp.y/asp)*f/lp.z,s1=vec2(u.x*2.-1.,1.-u.y*2.);vec2 dd=(s1-s0)*vec2(1.,asp);float g2=dot(dd,dd);
  x+=vec3(1.,.5,.2)*(.030*exp(-g2*26.)+.09*exp(-g2*420.))*power;
  x=mix(x,.55+.45*(1.-exp(-(x-.55)/.45)),step(.55,x));
  x=mix(x*12.92,1.055*pow(max(x,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,x));
  gl_FragColor=vec4(x+(j-.5)/255.,1.);
}`;
  const sh = (t, s) => {
    const o = gl.createShader(t);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o));
    return o;
  };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(pr, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const k of ['C', 'L', 'D', 'crop', 'lp', 'on', 'dim', 'grid', 'f', 'asp', 'power', 'far0', 'near0', 'room']) U[k] = gl.getUniformLocation(pr, k);

  const load = (src) =>
    new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = src;
    });
  const tex = (unit, img, fmt, filter) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, img);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  };

  let info = null;
  let crop = [0, 0, 1, 1];
  const want = { x: 0.3, y: 0.62 }; // where the hand is, as a part of the whole picture
  const at = { x: 0.3, y: 0.62, z: 4 };
  const goal = [1, 1, 1];
  const on = [1, 1, 1];
  let held = false; // the visitor has taken the candle
  let seen = false;
  let last = 0;
  let born = 0;
  let step = 3;
  let power = 1;

  const flame = document.createElement('i');
  flame.className = 'rl-flame';
  flame.style.backgroundImage = `url(${files.flame})`;
  const pick = (i) => {
    step = i;
    goal[0] = i > 0 ? 1 : 0;
    goal[1] = i > 1 ? 1 : 0;
    goal[2] = i > 2 ? 1 : 0;
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    if (say) say.textContent = buttons[i].dataset.say;
  };

  // Slow graphics cards: watch the frame time and draw fewer pixels until the flame keeps up with the hand.
  // If fewer pixels do not make it faster, something else is holding the browser up: go back to full sharpness.
  let quality = 1, times = [], warm = 0, before = 0, settled = false;
  const pace = (ms) => {
    if (settled || ms > 400 || warm++ < 10) return;
    times.push(ms);
    if (times.length < 16) return;
    const mid = times.sort((a, b) => a - b)[8];
    times = [];
    if (before && mid > before * 0.8) {
      settled = true;
      quality = 1;
    } else if (mid > 25 && quality > 0.5) {
      before = mid;
      quality = Math.max(0.5, quality * 0.7);
    } else return;
    size();
  };
  const size = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const k = Math.min(devicePixelRatio || 1, 1.6);
    cv.width = Math.round(Math.min(1920, w * k) * quality);
    cv.height = Math.round((cv.width * h) / w);
    // the stage may be taller than the picture (phones): show a part of it, centred on the face
    const pa = info.w / info.h;
    const sa = w / h;
    if (sa >= pa - 0.01) crop = [0, 0, 1, 1];
    else {
      const cw = sa / pa;
      crop = [Math.max(0, Math.min(1 - cw, 0.535 - cw / 2)), 0, cw, 1];
    }
  };
  const front = (x, y) => {
    const g = info.front;
    const fx = Math.max(0, Math.min(63, x * 64 - 0.5));
    const fy = Math.max(0, Math.min(35, y * 36 - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(63, x0 + 1), y1 = Math.min(35, y0 + 1), a = fx - x0, b = fy - y0;
    return (g[y0][x0] * (1 - a) + g[y0][x1] * a) * (1 - b) + (g[y1][x0] * (1 - a) + g[y1][x1] * a) * b;
  };

  const draw = (t) => {
    if (!seen || !info) return;
    requestAnimationFrame(draw);
    pace(t - last);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    if (!born) born = t;
    const s = (t - born) / 1000;
    if (!held && !calm) {
      const q = s * 0.42;
      want.x = 0.47 + 0.235 * Math.sin(q - 1.1) + 0.03 * Math.sin(q * 2.7);
      want.y = 0.50 + 0.20 * Math.sin(q * 0.77 + 0.6);
      // once, on arrival: build the surface up layer by layer
      const k = s < 1.6 ? 0 : s < 3.8 ? 1 : s < 6.2 ? 2 : 3;
      if (s < 7 && k !== step) pick(k);
    }
    const e = 1 - Math.exp(-dt * (held ? 11 : 5));
    const px = at.x;
    at.x += (want.x - at.x) * e;
    at.y += (want.y - at.y) * e;
    at.z += (Math.max(3.3, Math.min(6.2, front(at.x, at.y)) - 0.62) - at.z) * (1 - Math.exp(-dt * 4));
    for (let i = 0; i < 3; i++) on[i] += Math.sign(goal[i] - on[i]) * Math.min(Math.abs(goal[i] - on[i]), dt / 0.75);
    const fl = calm ? 1 : 1 + 0.035 * Math.sin(s * 7.1) + 0.03 * Math.sin(s * 11.7 + 1.3) + 0.022 * Math.sin(s * 19.3 + 0.4);
    const gust = Math.min(1, Math.abs(px - at.x) / Math.max(dt, 0.004) / 1.4);
    power += (fl * (1 - 0.32 * gust) - power) * (1 - Math.exp(-dt * 16));
    const asp = info.h / info.w;
    const sx = at.x * 2 - 1, sy = 1 - at.y * 2;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform4fv(U.crop, crop);
    gl.uniform3f(U.lp, (sx / info.f) * at.z, ((sy * asp) / info.f) * at.z, at.z);
    gl.uniform3fv(U.on, on.map((v) => v * v * (3 - 2 * v)));
    gl.uniform1f(U.power, power * (info.power || 2.6));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const lx = ((at.x - crop[0]) / crop[2]) * 100, ly = ((at.y - crop[1]) / crop[3]) * 100;
    flame.style.left = `${lx}%`;
    flame.style.top = `${ly}%`;
    const lean = Math.max(-38, Math.min(38, ((px - at.x) / Math.max(dt, 0.004)) * 46));
    flame.style.setProperty('--lean', `${lean.toFixed(1)}deg`);
    const fr = Math.floor(s * 24) % 48;
    flame.style.setProperty('--c', fr % 12);
    flame.style.setProperty('--r0', Math.floor(fr / 12));
  };

  const start = async () => {
    try {
      const [j, c, l, d] = await Promise.all([fetch(files.info).then((r) => r.json()), load(files.color), load(files.layers), load(files.depth)]);
      info = j;
      tex(0, c, gl.RGB, gl.LINEAR);
      tex(1, l, gl.LUMINANCE, gl.LINEAR);
      tex(2, d, gl.RGB, gl.NEAREST);
      gl.uniform1i(U.C, 0);
      gl.uniform1i(U.L, 1);
      gl.uniform1i(U.D, 2);
      gl.uniform2f(U.dim, info.w, info.h);
      gl.uniform2f(U.grid, info.cols, info.rows);
      gl.uniform1f(U.f, info.f);
      gl.uniform1f(U.asp, info.h / info.w);
      gl.uniform1f(U.near0, info.near);
      gl.uniform1f(U.far0, info.far);
      gl.uniform1f(U.room, info.room ?? 0.055);
      stage.appendChild(cv);
      stage.appendChild(flame);
      size();
      at.z = Math.max(3.3, front(at.x, at.y) - 0.62);
      box.classList.add('ready');
      pick(calm ? 3 : 0);
      if (!calm) on.fill(0);
      addEventListener('resize', size);
      if (seen) requestAnimationFrame(draw);
    } catch (e) {
      console.warn('relight', e);
    }
  };
  const take = (e) => {
    const r = stage.getBoundingClientRect();
    if (!held) {
      held = true;
      box.classList.add('held');
      if (step < 3 && (performance.now() - born) / 1000 < 7) pick(3);
    }
    want.x = crop[0] + ((e.clientX - r.left) / r.width) * crop[2];
    want.y = crop[1] + ((e.clientY - r.top) / r.height) * crop[3];
  };
  stage.addEventListener('pointermove', take);
  stage.addEventListener('pointerdown', take);
  buttons.forEach((b, i) =>
    b.addEventListener('click', () => {
      born = Math.min(born, performance.now() - 8000); // stop the opening build-up
      pick(i);
    }),
  );
  let asked = false;
  new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        const was = seen;
        seen = e.isIntersecting;
        if (seen && !asked) {
          asked = true;
          start();
        } else if (seen && !was && info) requestAnimationFrame(draw);
      }),
    { rootMargin: '250px' },
  ).observe(stage);
});
