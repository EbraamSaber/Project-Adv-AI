(function () {
  'use strict';
  var form = document.getElementById('form');
  var run = document.getElementById('run');
  var stateEl = document.getElementById('state');
  var health = document.getElementById('health');
  var result = document.getElementById('result');

  function setState(text) { stateEl.textContent = text || ''; }

  fetch('/api/health').then(function (r) { return r.json(); }).then(function (h) {
    if (h.ok) {
      health.className = 'notice notice-ok';
      health.textContent = 'Model loaded from ' + h.checkpoint + ' on ' + h.device + ' (' + h.in_channels + ' input channels). Pick a tile and run it.';
      run.disabled = false;
    } else {
      health.className = 'notice notice-bad';
      health.textContent = 'The model is not ready: ' + h.reason;
      run.disabled = true;
    }
  }).catch(function () {
    health.className = 'notice notice-bad';
    health.textContent = 'Could not reach the API. Is uvicorn still running?';
  });

  ['post', 'pre'].forEach(function (id) {
    var input = document.getElementById(id);
    input.addEventListener('change', function () {
      var slot = document.querySelector('[data-file="' + id + '"]');
      slot.textContent = input.files && input.files[0] ? input.files[0].name : 'no file chosen';
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var post = document.getElementById('post');
    if (!post.files || !post.files[0]) { setState('choose a post-event tile first'); return; }
    var data = new FormData();
    data.append('post', post.files[0]);
    var pre = document.getElementById('pre');
    if (pre.files && pre.files[0]) data.append('pre', pre.files[0]);

    run.disabled = true;
    setState('running…');
    fetch('/api/predict', { method: 'POST', body: data })
      .then(function (r) { return r.json().then(function (b) { return { ok: r.ok, body: b }; }); })
      .then(function (res) {
        run.disabled = false;
        if (!res.ok || !res.body.ok) {
          setState('');
          health.className = 'notice notice-bad';
          health.textContent = 'That did not run: ' + (res.body.error || 'unknown error');
          return;
        }
        var b = res.body;
        setState(b.ms + ' ms');
        document.getElementById('out-overlay').src = b.overlay;
        document.getElementById('out-mask').src = b.mask;
        var list = document.getElementById('share-list');
        list.innerHTML = '';
        b.shares.forEach(function (s) {
          var li = document.createElement('li');
          var chip = document.createElement('i');
          chip.style.background = s.hex;
          var name = document.createElement('span');
          name.textContent = s.name;
          var pct = document.createElement('span');
          pct.className = 'pct';
          pct.textContent = s.share.toFixed(2) + '%';
          li.appendChild(chip); li.appendChild(name); li.appendChild(pct);
          list.appendChild(li);
        });
        document.getElementById('meta').textContent = 'Building pixels: ' + b.building_share.toFixed(2) + '% · top class: ' + b.top_class + ' · ' + b.device + ' · ' + b.checkpoint;
        document.getElementById('notes').textContent = (b.notes || []).join(' ');
        result.hidden = false;
      })
      .catch(function (err) {
        run.disabled = false;
        setState('');
        health.className = 'notice notice-bad';
        health.textContent = 'The request failed: ' + err.message;
      });
  });
})();
