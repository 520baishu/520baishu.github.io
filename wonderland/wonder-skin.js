/* 拾光圣诞树 · 圣诞奇境精简补丁
   - 跳过它自带的“圣诞来信”开场（主页已经有送出去的那封信）
   - 收起与主页重复的程序化圣诞音乐（B 键）
   - 原作者默认直接进“沉浸观影”，这里替他先退出来，让操作界面可见
   - 进场后给一句轻提示，自动消失 */
(function () {
  'use strict';

  var doc = document;
  try { doc.body.setAttribute('data-wonder-skin', '1'); } catch (e) { }

  function isGone(el) {
    if (!el) return true;
    var s = window.getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return true;
    if (parseFloat(s.opacity || '1') < 0.06) return true;
    if (el.hasAttribute('hidden')) return true;
    return false;
  }

  function fire(el) {
    if (!el) return false;
    try { el.click(); return true; } catch (e) { return false; }
  }

  /* 来信是否还挡在前面 */
  function letterOpen() {
    return doc.body.classList.contains('letter-open');
  }

  function loadingDone() {
    return isGone(doc.getElementById('loading'));
  }

  /* 1. 跳过开场来信 */
  var n = 0;
  var timer = window.setInterval(function () {
    n++;
    if (!letterOpen()) { window.clearInterval(timer); return; }
    if (n > 64) { window.clearInterval(timer); return; }
    if (!loadingDone()) return;

    if (n % 5 === 0) {
      var wax = doc.querySelector('.wax-blob') || doc.getElementById('letter-envelope');
      fire(wax);
      window.setTimeout(function () { fire(doc.getElementById('letter-enter')); }, 280);
    }
  }, 260);

  /* 2. 收起程序化圣诞音乐（B）*/
  window.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k !== 'b' && k !== 'B') return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  /* 3. 进场小提示 */
  function hint() {
    if (doc.getElementById('wonder-enter-hint')) return;
    var d = doc.createElement('div');
    d.id = 'wonder-enter-hint';
    d.textContent = '主页之外的新天地 · 六大秘术 / 雪橇 / 照片爱心墙';
    doc.body.appendChild(d);
    window.setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 7600);
  }

  /* 4. 等首屏走完：退出沉浸，提示一句 */
  function waitReady() {
    var iv = window.setInterval(function () {
      if (loadingDone() && !letterOpen()) {
        window.clearInterval(iv);
        window.setTimeout(function () {
          if (doc.body.classList.contains('cinema-mode')) {
            var ex = doc.getElementById('cinema-exit');
            if (ex) fire(ex);
          }
        }, 500);
        window.setTimeout(hint, 1500);
      }
    }, 400);
    window.setTimeout(function () { window.clearInterval(iv); }, 90000);
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', waitReady);
  } else {
    waitReady();
  }
})();
