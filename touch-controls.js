/* Dead Roads — mobile touch controls (PUBG-style), added on top of the PC controls.
   Only activates on touch devices. Translates touches into the same keyboard /
   mouse events the game already listens to, so PC play is completely unchanged. */
(function () {
  'use strict';
  var isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  if (!isTouch) return;
  window.__touchMode = true;
  document.body.classList.add('touch-mode');

  /* ---------- styles ---------- */
  var css = [
    'body.touch-mode, body.touch-mode canvas { touch-action: none; overscroll-behavior: none; }',
    'body.touch-mode #hud-lock { display: none !important; }',
    '#tc-root { position: fixed; inset: 0; z-index: 60; pointer-events: none; display: none;',
    '  font-family: system-ui, sans-serif; -webkit-user-select: none; user-select: none; }',
    '#tc-root.on { display: block; }',
    '.tc-btn { position: absolute; pointer-events: auto; display: flex; align-items: center; justify-content: center;',
    '  border-radius: 50%; border: 2px solid rgba(255,255,255,.55); background: rgba(10,12,16,.38);',
    '  color: #fff; font-weight: 700; letter-spacing: .04em; text-shadow: 0 1px 3px rgba(0,0,0,.8);',
    '  touch-action: none; }',
    '.tc-btn.held { background: rgba(255,170,40,.55); border-color: rgba(255,210,120,.9); }',
    '#tc-fire { right: 26px; bottom: 92px; width: 78px; height: 78px; font-size: 15px; background: rgba(140,20,20,.42); }',
    '#tc-aim { right: 122px; bottom: 62px; width: 56px; height: 56px; font-size: 12px; }',
    '#tc-jump { right: 30px; bottom: 192px; width: 58px; height: 58px; font-size: 11px; }',
    '#tc-crouch { right: 108px; bottom: 178px; width: 50px; height: 50px; font-size: 9px; }',
    '#tc-reload { right: 196px; bottom: 108px; width: 48px; height: 48px; font-size: 15px; }',
    '#tc-use { right: 192px; bottom: 186px; width: 50px; height: 50px; font-size: 10px; }',
    '#tc-weapons { position: absolute; right: 206px; bottom: 22px; display: flex; gap: 8px; pointer-events: auto; }',
    '.tc-wep { width: 42px; height: 42px; border-radius: 10px; font-size: 15px; position: relative; }',
    '#tc-joy { position: absolute; left: 22px; bottom: 84px; width: 124px; height: 124px; border-radius: 50%;',
    '  border: 2px solid rgba(255,255,255,.35); background: rgba(10,12,16,.30); pointer-events: auto; touch-action: none; }',
    '#tc-knob { position: absolute; left: 50%; top: 50%; width: 54px; height: 54px; border-radius: 50%;',
    '  background: rgba(255,255,255,.35); border: 2px solid rgba(255,255,255,.6);',
    '  transform: translate(-50%,-50%); }',
    '#tc-joy.run #tc-knob { background: rgba(255,170,40,.55); }',
    /* landscape / short screens: compact layout so buttons stay in reach and off the HUD */
    '@media (max-height: 520px) {',
    '  #tc-joy { left: 14px; bottom: 14px; width: 104px; height: 104px; }',
    '  #tc-knob { width: 46px; height: 46px; }',
    '  #tc-fire { right: 18px; bottom: 22px; width: 66px; height: 66px; font-size: 13px; }',
    '  #tc-aim { right: 98px; bottom: 12px; width: 48px; height: 48px; font-size: 11px; }',
    '  #tc-jump { right: 20px; bottom: 102px; width: 50px; height: 50px; }',
    '  #tc-crouch { right: 84px; bottom: 96px; width: 44px; height: 44px; }',
    '  #tc-reload { right: 158px; bottom: 34px; width: 42px; height: 42px; }',
    '  #tc-use { right: 152px; bottom: 96px; width: 44px; height: 44px; }',
    '  #tc-weapons { right: 168px; bottom: 8px; }',
    '  .tc-wep { width: 36px; height: 36px; font-size: 13px; }',
    '}'
  ].join('\n');
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- DOM ---------- */
  var root = document.createElement('div');
  root.id = 'tc-root';
  root.innerHTML =
    '<div id="tc-joy"><div id="tc-knob"></div></div>' +
    '<div class="tc-btn" id="tc-fire">FIRE</div>' +
    '<div class="tc-btn" id="tc-aim">AIM</div>' +
    '<div class="tc-btn" id="tc-jump">JUMP</div>' +
    '<div class="tc-btn" id="tc-crouch">CROUCH</div>' +
    '<div class="tc-btn" id="tc-reload">R</div>' +
    '<div class="tc-btn" id="tc-use">USE</div>' +
    '<div id="tc-weapons">' +
    '<div class="tc-btn tc-wep" data-w="1">1</div>' +
    '<div class="tc-btn tc-wep" data-w="2">2</div>' +
    '<div class="tc-btn tc-wep" data-w="3">3</div>' +
    '<div class="tc-btn tc-wep" data-w="4">4</div>' +
    '</div>';
  document.body.appendChild(root);

  /* ---------- synthetic input helpers ---------- */
  function sendKey(code, down) {
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {
      code: code, key: code, bubbles: true, cancelable: true
    }));
  }
  function tapKey(code) {
    sendKey(code, true);
    setTimeout(function () { sendKey(code, false); }, 60);
  }
  function target() { return document.querySelector('canvas') || document.body; }
  function sendMouseBtn(button, down) {
    target().dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', {
      button: button, bubbles: true, cancelable: true
    }));
  }
  function sendLook(dx, dy) {
    var ev = new MouseEvent('mousemove', { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'movementX', { value: dx });
    Object.defineProperty(ev, 'movementY', { value: dy });
    target().dispatchEvent(ev);
  }

  /* ---------- hold buttons ---------- */
  function bindHold(el, on, off) {
    el.addEventListener('touchstart', function (e) {
      e.preventDefault(); e.stopPropagation();
      el.classList.add('held'); on();
    }, { passive: false });
    function end(e) {
      e.preventDefault(); e.stopPropagation();
      el.classList.remove('held'); off();
    }
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end, { passive: false });
  }
  bindHold(document.getElementById('tc-fire'),
    function () { sendMouseBtn(0, true); }, function () { sendMouseBtn(0, false); });
  bindHold(document.getElementById('tc-aim'),
    function () { sendMouseBtn(2, true); }, function () { sendMouseBtn(2, false); });
  bindHold(document.getElementById('tc-jump'),
    function () { sendKey('Space', true); }, function () { sendKey('Space', false); });
  bindHold(document.getElementById('tc-crouch'),
    function () { sendKey('KeyC', true); }, function () { sendKey('KeyC', false); });
  bindHold(document.getElementById('tc-use'),
    function () { sendKey('KeyE', true); }, function () { sendKey('KeyE', false); });
  document.getElementById('tc-reload').addEventListener('touchstart', function (e) {
    e.preventDefault(); e.stopPropagation(); tapKey('KeyR');
  }, { passive: false });
  Array.prototype.forEach.call(document.querySelectorAll('.tc-wep'), function (el) {
    el.addEventListener('touchstart', function (e) {
      e.preventDefault(); e.stopPropagation();
      tapKey('Digit' + el.getAttribute('data-w'));
    }, { passive: false });
  });

  /* ---------- joystick ---------- */
  var joy = document.getElementById('tc-joy');
  var knob = document.getElementById('tc-knob');
  var joyId = null, held = {};
  function setHeld(code, want) {
    if (want && !held[code]) { held[code] = true; sendKey(code, true); }
    if (!want && held[code]) { held[code] = false; sendKey(code, false); }
  }
  function joyMove(t) {
    var r = joy.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = (t.clientX - cx) / (r.width / 2);
    var dy = (t.clientY - cy) / (r.height / 2);
    var mag = Math.min(1, Math.hypot(dx, dy));
    var ang = Math.atan2(dy, dx);
    var kx = Math.cos(ang) * mag * 34, ky = Math.sin(ang) * mag * 34;
    knob.style.transform = 'translate(calc(-50% + ' + kx + 'px), calc(-50% + ' + ky + 'px))';
    var dead = 0.32;
    setHeld('KeyW', dy < -dead);
    setHeld('KeyS', dy > dead);
    setHeld('KeyA', dx < -dead);
    setHeld('KeyD', dx > dead);
    var run = mag > 0.88;
    setHeld('ShiftLeft', run);
    joy.classList.toggle('run', run);
  }
  function joyReset() {
    joyId = null;
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'].forEach(function (c) { setHeld(c, false); });
    knob.style.transform = 'translate(-50%,-50%)';
    joy.classList.remove('run');
  }
  joy.addEventListener('touchstart', function (e) {
    e.preventDefault(); e.stopPropagation();
    var t = e.changedTouches[0];
    joyId = t.identifier; joyMove(t);
  }, { passive: false });
  joy.addEventListener('touchmove', function (e) {
    e.preventDefault(); e.stopPropagation();
    for (var i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyId) joyMove(e.changedTouches[i]);
    }
  }, { passive: false });
  function joyEnd(e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyId) { e.preventDefault(); joyReset(); }
    }
  }
  joy.addEventListener('touchend', joyEnd, { passive: false });
  joy.addEventListener('touchcancel', joyEnd, { passive: false });

  /* ---------- look drag (any touch that starts on the game view) ---------- */
  var lookId = null, lastX = 0, lastY = 0;
  document.addEventListener('touchstart', function (e) {
    if (!root.classList.contains('on')) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (t.target === target() || t.target === document.body) {
        lookId = t.identifier; lastX = t.clientX; lastY = t.clientY;
      }
    }
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (lookId === null) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (t.identifier === lookId) {
        sendLook((t.clientX - lastX) * 2.4, (t.clientY - lastY) * 2.4);
        lastX = t.clientX; lastY = t.clientY;
        if (e.cancelable) e.preventDefault();
      }
    }
  }, { passive: false });
  function lookEnd(e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookId) lookId = null;
    }
  }
  document.addEventListener('touchend', lookEnd);
  document.addEventListener('touchcancel', lookEnd);

  /* ---------- show controls only while playing ---------- */
  var hud = document.getElementById('hud');
  function sync() {
    var playing = hud && !hud.classList.contains('hidden');
    root.classList.toggle('on', !!playing);
    if (!playing) { joyReset(); }
  }
  if (hud) new MutationObserver(sync).observe(hud, { attributes: true, attributeFilter: ['class'] });
  setInterval(sync, 600);
  sync();
})();
