// Family tree: hover or focus a genre or track to light up its lines,
// everything it comes from and everything that grows out of it.
// On touch screens the first tap lights up the lines, the second opens the link.
// On phones the chart is too wide, so a list of the tracks is built from it
// (same data, nothing to keep in sync); a button still shows the full chart.
(function () {
  var svg = document.querySelector('.chart-wrap.tree svg');
  if (!svg) return;
  var paths = Array.prototype.slice.call(svg.querySelectorAll('path[data-up]'));
  var nodes = Array.prototype.slice.call(svg.querySelectorAll('g.n'));
  var up = {}, down = {};
  paths.forEach(function (p) {
    var u = p.getAttribute('data-up'), d = p.getAttribute('data-down');
    (down[u] = down[u] || []).push(d);
    (up[d] = up[d] || []).push(u);
  });
  function walk(start, map, seen) {
    var stack = [start];
    while (stack.length) {
      var k = stack.pop();
      (map[k] || []).forEach(function (n) {
        if (!seen[n]) { seen[n] = 1; stack.push(n); }
      });
    }
    return seen;
  }
  function show(k) {
    var ups = walk(k, up, {}), downs = walk(k, down, {});
    var all = {}; all[k] = 1;
    Object.keys(ups).forEach(function (n) { all[n] = 1; });
    Object.keys(downs).forEach(function (n) { all[n] = 1; });
    svg.classList.add('hl');
    nodes.forEach(function (g) { g.classList.toggle('on', !!all[g.getAttribute('data-k')]); });
    paths.forEach(function (p) {
      var u = p.getAttribute('data-up'), d = p.getAttribute('data-down');
      var onUp = (ups[u] || u === k) && (ups[d] || d === k);
      var onDown = (downs[d] || d === k) && (downs[u] || u === k);
      p.classList.toggle('on', !!(onUp || onDown));
    });
  }
  function clear() {
    svg.classList.remove('hl');
    nodes.concat(paths).forEach(function (el) { el.classList.remove('on'); });
  }
  var touch = false, tapped = null;
  svg.addEventListener('pointerdown', function (e) { touch = e.pointerType === 'touch'; });
  svg.addEventListener('click', function (e) {
    if (!touch) return;
    var g = e.target.closest('g.n');
    if (!g) { tapped = null; clear(); return; }
    var k = g.getAttribute('data-k');
    if (tapped !== k) { e.preventDefault(); clear(); show(k); tapped = k; }
  });
  nodes.forEach(function (g) {
    var k = g.getAttribute('data-k');
    g.addEventListener('mouseenter', function () { show(k); });
    g.addEventListener('mouseleave', clear);
    g.addEventListener('focusin', function () { show(k); });
    g.addEventListener('focusout', clear);
  });

  // ---- The list for phones ----
  var info = {};
  nodes.forEach(function (g) {
    var link = g.querySelector('a:not(.num)'), num = g.querySelector('a.num');
    var texts = link.querySelectorAll('text'), extra = link.querySelector('tspan');
    var name = texts[0].textContent;
    if (extra) name = name.replace(extra.textContent, '');
    info[g.getAttribute('data-k')] = {
      name: name.trim(),
      tag: extra ? extra.textContent.trim() : '',
      place: texts[1] ? texts[1].textContent : '',
      href: link.getAttribute('href'),
      num: num ? num.querySelector('text').textContent : '',
      numHref: num ? num.getAttribute('href') : '',
      numTitle: num ? num.querySelector('title').textContent : '',
      colour: link.querySelector('circle').style.fill,
      y: +link.querySelector('circle').getAttribute('cy')
    };
  });
  var samples = {};
  paths.forEach(function (p) {
    if (p.hasAttribute('stroke-dasharray')) samples[p.getAttribute('data-up') + '>' + p.getAttribute('data-down')] = 1;
  });

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function anchor(href, cls, text, label) {
    var a = el('a', cls, text);
    a.href = href; a.target = '_blank'; a.rel = 'noopener';
    if (label) a.setAttribute('aria-label', label);
    return a;
  }
  function genreList(keys, child) {
    var ul = el('ul', 'tree-genres');
    keys.sort(function (a, b) { return info[a].num - info[b].num; }).forEach(function (k) {
      var n = info[k], li = el('li');
      li.appendChild(anchor(n.numHref, 'tree-num', n.num, n.numTitle));
      var t = el('span');
      t.appendChild(anchor(n.href, 'tree-genre', n.name, n.name + ' (Wikipedia)'));
      t.appendChild(el('span', 'tree-place', n.place + (samples[k + '>' + child] ? ' \u00b7 sample' : '')));
      li.appendChild(t);
      ul.appendChild(li);
    });
    return ul;
  }

  var list = el('div', 'tree-list');
  var heads = Array.prototype.filter.call(svg.children, function (t) {
    return t.tagName === 'text' && t.getAttribute('x') === '959';
  }).map(function (t) { return { y: +t.getAttribute('y'), text: t.textContent, colour: t.style.fill, keys: [] }; })
    .sort(function (a, b) { return a.y - b.y; });
  Object.keys(info).filter(function (k) { return !info[k].num; })
    .sort(function (a, b) { return info[a].y - info[b].y; })
    .forEach(function (k) {
      heads.filter(function (h) { return h.y < info[k].y; }).pop().keys.push(k);
    });
  heads.forEach(function (h) {
    var title = el('h4', 'tree-branch', h.text);
    title.style.color = h.colour;
    list.appendChild(title);
    h.keys.forEach(function (k) {
      var n = info[k], parents = up[k] || [], all = walk(k, up, {});
      var older = Object.keys(all).filter(function (a) { return parents.indexOf(a) < 0; });
      var d = el('details', 'tree-track'), s = el('summary');
      var dot = el('i'); dot.style.background = n.colour; s.appendChild(dot);
      s.appendChild(el('b', '', n.name));
      if (n.tag) s.appendChild(el('span', 'tree-place', n.tag));
      d.appendChild(s);
      d.appendChild(el('p', 'tree-step', 'Comes from'));
      d.appendChild(genreList(parents.slice(), k));
      if (older.length) {
        d.appendChild(el('p', 'tree-step', 'Which go back to'));
        d.appendChild(genreList(older, k));
      }
      d.appendChild(anchor(n.href, 'tree-play', 'Play ' + n.name + ' on YouTube \u2192'));
      list.appendChild(d);
    });
  });

  var wrap = svg.parentNode, block = wrap.closest('.block');
  var button = el('button', 'tree-toggle', 'Show the full chart');
  button.type = 'button';
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', function () {
    var on = block.classList.toggle('show-chart');
    button.textContent = on ? 'Hide the full chart' : 'Show the full chart';
    button.setAttribute('aria-expanded', String(on));
  });
  wrap.parentNode.insertBefore(list, wrap);
  wrap.parentNode.insertBefore(button, wrap);
  block.classList.add('tree-ready');
})();
