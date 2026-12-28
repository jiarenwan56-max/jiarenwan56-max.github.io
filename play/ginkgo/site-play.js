'use strict';
/* 只给放在 jiarenwan.art 里的那份小游戏用：返回按钮、中英文切换、从项目页「走进来」的接力镜头。
   ?from=walk ：封面换成项目页滑到最后的那一帧，加载好以后镜头从同一个位置接过去，慢慢降到包袱身后。 */
(() => {
const q = new URLSearchParams(location.search), S = YX.S, P = window.YXP, body = document.body, $ = s => document.querySelector(s), framed = window.parent !== window, touch = body.classList.contains('touch');
const EN = LANG === 'en';
body.classList.add('site');
// 九个地名收进一个「地点」按钮：刚进来时画面要干净
document.addEventListener('click', e => { if (!e.target.closest('#spots')) $('#spots').classList.remove('open'); });
// 左上角：不在项目页里打开时，给一个回去的链接；中英文切换
const top = document.createElement('div'); top.id = 'sitebar';
top.innerHTML = (framed ? '' : `<a href="../../ginkgo-temple.html">${EN ? '← Back to the project' : '← 回到项目页'}</a>`) + `<a id="lang" href="#">${EN ? '中文' : 'English'}</a>`;
$('#cover').append(top);
$('#lang').onclick = e => { e.preventDefault(); q.set('lang', EN ? 'zh' : 'en'); location.search = q; };
if (framed) addEventListener('keydown', e => { if (e.code === 'Escape' && !document.pointerLockElement && !document.fullscreenElement) parent.postMessage('play:esc', location.origin); });

if (q.get('from') !== 'walk') return;
body.classList.add('walk');
// 探索视频第 1140 帧的机位（米、弧度）；宽度方向的半视角 tan
const D = Math.PI / 180, C = {e: [-.902, 3.203, -6.143], yaw: 3.912 * D, pit: 18.957 * D, tx: 728 / (1017.354 * .8)}, HOLD = .5, MOVE = 3.1;
let t = -1; const ss = u => { u = Math.min(1, Math.max(0, u)); return u * u * u * (u * (u * 6 - 15) + 10); }, mix = (a, b, k) => a + (b - a) * k;
const begun = () => { if (t >= 0) return; t = 0; YX.go({x: -.55, y: 6.1, z: -7.7, yaw: .02, pitch: .13}, true); S.still = 2; S.camd = S.dist; };
const v0 = P.view; P.view = dt => { v0(dt); if (t < 0 || !S.cam) return; t += dt; const k = ss((t - HOLD) / MOVE); if (k >= 1) { t = -9; S.fy = 0; S.still = 0; P.view = v0; return; }
  const as = SCR.w / SCR.h, base = as > 1 ? .92 : 1.12, ty = Math.max(C.tx / as, C.tx * 9 / 16); // 和项目页那一帧一样铺满：宽屏按宽，窄屏按高
  const f0 = [-Math.sin(C.yaw) * Math.cos(C.pit), Math.cos(C.yaw) * Math.cos(C.pit), Math.sin(C.pit)], f1 = S.f, kp = ss((t - HOLD) / (MOVE * .94));
  S.cam = S.cam.map((v, i) => mix(C.e[i], v, k)); const f = f1.map((v, i) => mix(f0[i], v, kp)), l = Math.hypot(...f); S.f = f.map(v => v / l); const h = Math.hypot(S.f[0], S.f[1]); S.r = [S.f[1] / h, -S.f[0] / h, 0];
  S.fy = 2 * Math.atan(mix(as > 16 / 9 ? C.tx / as : C.tx * 9 / 16, Math.tan(base / 2), k)); S.still = 2; };
const s0 = P.start; P.start = () => { s0(); begun(); };
// 电脑上：加载好就自己接过去，不用再点一次（鼠标锁定要点一下画面才行，所以提示一句）
if (!touch) { const go = $('#go'), iv = setInterval(() => { if (go.disabled || document.hidden) return; clearInterval(iv); S.nolock = 1; go.click(); S.nolock = 0; $('#keys').classList.remove('on'); S.keys = false; setTimeout(() => { YX.tip(EN ? 'Click the picture, then move the mouse to look. W A S D to walk.' : '点一下画面，滑动鼠标看四周，W A S D 走路', 7000); }, 2600); }, 120); }
})();
