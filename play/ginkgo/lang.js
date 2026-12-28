'use strict';
/* 中英文。网址带 ?lang=en / ?lang=zh 时听网址的；没带就看 <html data-lang>（放在他网站里的那份写的是 en，私密页那份没写 = 中文）。 */
(() => {
const q = new URLSearchParams(location.search).get('lang'), root = document.documentElement, L = window.LANG = q === 'en' || q === 'zh' ? q : root.dataset.lang || 'zh';
const D = {
  '打不开': 'Cannot open', '这个浏览器不支持 WebGL2，换新一点的 Chrome、Edge 或 Safari 就能打开。': 'This browser does not support WebGL2. A recent Chrome, Edge or Safari will open it.',
  '正在加载 ': 'Loading ', ' 没加载到 ': ' did not load ', '正在铺画面 ': 'Laying out the temple ', '没加载成功：': 'Loading failed: ',
  '远一点': 'far', '近一点': 'close', '第一人称': 'first person', '视角：': 'View: ', '声音 开': 'Sound on', '声音 关': 'Sound off', '鼠标快慢：': 'Mouse speed: ',
  '鼠标放开了，点一下画面继续': 'Mouse released. Click the picture to go on.', '左边拖动走路，右边拖动看四周，按住「跳」蓄力': 'Drag on the left to walk, on the right to look. Hold Jump to jump higher.',
  '把手机横过来拿，顶端朝左': 'Turn the phone sideways, top to the left', '滑动鼠标看四周，按住空格蓄力跳，按 H 看全部按键': 'Move the mouse to look around. Hold Space to jump higher. H shows every key.',
  '地点': 'Places', '按键': 'Keys', '横屏玩': 'Play sideways', '开始逛': 'Walk in', '竖屏': 'Upright', '横屏': 'Sideways', '竖屏玩': 'Play upright', '跳': 'Jump',
  '祈福': 'Pray', '敲钟': 'Ring the bell', '坐一会儿': 'Sit for a while', '敲木鱼': 'Knock the wooden fish', '敲铜磬': 'Strike the bronze bowl', '看经': 'Read the sutra', '点灯': 'Light the lamp', '银杏落了一片叶子下来': 'The ginkgo lets a leaf fall',
  '山门外': 'Outside the gate', '城楼上': 'Gate tower', '中庭': 'Courtyard', '银杏树下': 'Under the ginkgo', '大佛': 'The Buddha', '左厢房': 'Monk’s room', '钟楼二层': 'Bell tower', '主殿二楼': 'Main hall, upstairs', '观音殿': 'Guanyin hall',
};
window.T = s => L === 'en' && D[s] || s;
if (L !== 'en') { root.lang = 'zh-CN'; return; }
root.lang = 'en'; root.classList.add('en'); const $ = s => document.querySelector(s);
document.title = 'Ginkgo Temple · Jiaren Wan';
$('#c').setAttribute('aria-label', 'Ginkgo Temple, a 3D temple you can walk through');
$('#cover p').textContent = 'Walk through the gate and look around.'; $('#go').textContent = 'Loading'; $('#go2').textContent = T('竖屏玩'); $('#jump').textContent = 'Jump';
$('#fnt').textContent = 'Title lettering: Chongxi Small Seal (崇羲篆體), © Academia Sinica, CC BY-ND 3.0 TW';
$('#keys').innerHTML = [['W A S D', 'walk'], ['Mouse', 'look around'], ['Space', 'jump; hold it, then let go, to jump higher'], ['Shift', 'run'], ['E', 'pray, ring the bell, light a lamp, read'], ['Wheel / V', 'nearer, farther, first person'], ['1 – 9', 'go straight to a place'], ['R', 'stuck? back to where you were'], ['- / =', 'mouse slower, faster'], ['M', 'sound on or off'], ['Esc', 'let go of the mouse'], ['H', 'hide this list']].map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('');
})();
