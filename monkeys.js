/* The monkeys above the footer.
 *
 * While they are on screen they groove at 113 BPM. Scrolling winds them up:
 * "energy" rises with scroll speed and makes the moves bigger, the tempo a bit
 * faster, the colour ghosts split and the monkeys take colour. Off screen, in a
 * hidden tab or behind the open video player, everything stops.
 *
 * The dance: four bars in which each monkey does its own move, then two bars in
 * which all of them do the same one, then the next set of moves.
 * A click or tap makes a monkey do a spin or a somersault. Tap all five within
 * five seconds and they build a pyramid.
 *
 * They also dance in the video player, one hangs from the lettering on the
 * home page, and from 1 December to 6 January they wear hats.
 *
 * With "reduce motion" switched on, nothing here moves and the picture is still.
 */
(function () {
  "use strict";

  var stage = document.querySelector(".monkeys");
  if (!stage) return;

  var BPM = 113;                       // Technauto's tempo
  var WILD = 0.45;                     // up to this much faster while scrolling hard
  var SOLO = 16, UNISON = 8;           // beats
  var COLORS = ["#e2c93a", "#3ac7c9", "#4cb860", "#c24fb5", "#d0453a", "#3a54c2"];
  var COLOR_GAP = 450;                 // ms between colour changes: never a strobe

  /* ---- Timing helpers ---- */

  // Steps through a list, one value per beat: a quick hit with a little
  // overshoot, then a hold until the next beat.
  function hit(list, beats) {
    var n = Math.floor(beats), f = Math.min((beats - n) / 0.42, 1), len = list.length;
    var from = list[(((n - 1) % len) + len) % len], to = list[((n % len) + len) % len];
    var u = f - 1, eased = 1 + 2.4 * u * u * u + 1.4 * u * u;
    return from + (to - from) * eased;
  }
  function part(beats, length) { return ((beats % length) + length) % length; }

  /* ---- The moves ----
     Each returns: x sideways, y height (both % of the body), tilt and skew in
     degrees, duck 0..1, arm / tail between -1 and 1, and the legs: left thigh and
     shin (tl, sl), right thigh and shin (tr, sr), in degrees away from hanging
     straight down, outwards positive. fl and fr turn the feet: 1 (or nothing)
     is toes out, -1 toes in. The body follows from the legs: whoever
     bends the knees sinks, because the lower foot always stays on the floor. */

  function mix(a, b, k) { return a + (b - a) * k; }
  // 0 to 1 and back within one beat, quick up and soft down.
  function lift(b) { var f = part(b, 1); return Math.sin(Math.pow(f, 0.7) * Math.PI); }

  // Running on the spot, knees high.
  function bounce(b) {
    var left = part(b, 2) < 1, up = lift(b), l = left ? up : 0, r = left ? 0 : up;
    return { x: 0, y: 0, tilt: hit([8, -8], b), skew: 0, duck: 0,
             arm: hit([1, -0.7], b), tail: hit([1, -1], b - 0.2),
             tl: mix(14, 88, l), sl: mix(-4, -12, l), tr: mix(14, 88, r), sr: mix(-4, -12, r) };
  }
  // Two beats each way: step out wide, then the other leg kicks across.
  function sidestep(b) {
    var right = part(b, 4) < 2, up = lift(b), step = part(b, 2) < 1 ? up : 0, cross = part(b, 2) < 1 ? 0 : up;
    var lead = { t: mix(20, 62, step), s: mix(4, 34, step) }, trail = { t: mix(20, -34, cross), s: mix(4, -52, cross) };
    var l = right ? trail : lead, r = right ? lead : trail;
    return { x: hit([13, -13], b / 2), y: 0, tilt: hit([-7, 5, 7, -5], b), skew: 0, duck: 0,
             arm: hit([0.9, 0.2, -0.9, -0.2], b), tail: hit([-1, 1], b / 2 - 0.15),
             tl: l.t, sl: l.s, tr: r.t, sr: r.s };
  }
  // Low, with both knees swinging from side to side.
  function twist(b) {
    var side = hit([1, -1], b), low = 8 * lift(b);
    return { x: 5 * side, y: 0, tilt: -5 * side, skew: 9 * side, duck: 0,
             arm: hit([-1, 1], b), tail: hit([1, -1], b * 2),
             tl: 40 + low - 26 * side, sl: -24 - low + 22 * side, tr: 40 + low + 26 * side, sr: -24 - low - 22 * side,
             fl: -side, fr: side };                                               // both feet point the same way
  }
  // Charleston: toes and knees in, out, in, then a kick; the other leg next time.
  function charleston(b) {
    var out = hit([-1, 1, -1, 1], b), open = (out + 1) / 2, last = part(b, 4) >= 3, left = part(b, 8) < 4;
    var t = mix(2, 38, open), s = mix(30, -16, open), up = last ? lift(b) : 0, l = left ? up : 0, r = left ? 0 : up;
    return { x: 0, y: 0, tilt: hit([-6, 6], b), skew: 0, duck: 0,
             arm: hit([1, -1], b), tail: hit([1, -1], b - 0.2),
             tl: mix(t, 84, l), sl: mix(s, 62, l), tr: mix(t, 84, r), sr: mix(s, 62, r), fl: out, fr: out };
  }
  // Can-can: knee up on one, kick on two, then the other leg.
  function wave(b) {
    var left = part(b, 4) < 2, kick = part(b, 2) >= 1, up = lift(b);
    var t = kick ? mix(45, 92, up) : mix(12, 80, up), s = kick ? mix(-10, 88, up) : mix(0, -28, up);
    return { x: 0, y: 0, tilt: hit([9, 13, -9, -13], b), skew: 0, duck: 0,
             arm: Math.sin(b * Math.PI * 2), tail: Math.sin(b * Math.PI),
             tl: left ? t : 10, sl: left ? s : -2, tr: left ? 10 : t, sr: left ? -2 : s };
  }
  // Down on one, up into the splits, land on three.
  function jump(b) {
    var t = part(b, 2), y = 0, duck = 0, air = 0;
    if (t < 0.55) duck = Math.sin(t / 0.55 * Math.PI) * 0.7;                  // landing
    else if (t < 0.95) duck = Math.sin((t - 0.55) / 0.4 * Math.PI);           // wind-up
    else { air = (t - 0.95) / 1.05; y = 4 * air * (1 - air) * 34; }
    var up = Math.sin(Math.min(air, 1) * Math.PI);
    var thigh = 14 + 44 * duck + 66 * up, shin = -2 - 40 * duck + 66 * up;
    return { x: 0, y: y, tilt: hit([4, 4, -4, -4], b), skew: 0, duck: duck * 0.5,
             arm: up * 1.1 - duck * 0.6, tail: up * 1.2 - 0.3, tl: thigh, sl: shin, tr: thigh, sr: shin };
  }

  var SETS = [
    { solo: [charleston, twist, jump, sidestep, wave], all: jump },
    { solo: [wave, sidestep, charleston, jump, twist], all: charleston },
    { solo: [twist, jump, wave, bounce, charleston], all: twist },
    { solo: [bounce, charleston, sidestep, twist, jump], all: sidestep }
  ];

  function moveAt(b, i) {
    var length = SOLO + UNISON;
    var set = SETS[Math.floor(b / length) % SETS.length];
    return part(b, length) < SOLO ? set.solo[i % set.solo.length] : set.all;
  }

  function toes(turned) { return turned === undefined ? 1 : turned; }

  // The pose at this beat, cross-faded over one beat when the move changes.
  function poseAt(b, i) {
    var move = moveAt(b, i), before = moveAt(Math.max(b - 1, 0), i), pose = move(b);
    if (move !== before) {
      var old = before(b), t = b - Math.floor(b);
      t = t * t * (3 - 2 * t);
      pose.fl = toes(pose.fl); pose.fr = toes(pose.fr); old.fl = toes(old.fl); old.fr = toes(old.fr);
      for (var key in pose) pose[key] = old[key] + (pose[key] - old[key]) * t;
    }
    return pose;
  }

  /* ---- Santa hats, 1 December to 6 January ----
     Where each head is: middle, top and width, in % of the picture. */

  var HEADS = [[63, 34, 25], [64.5, 33.5, 23], [59.3, 17, 31], [45.7, 34, 24], [53, 35, 29]];
  // Drawn for a head 46 wide, its middle at x = 27; the tip flops over to the right.
  var HAT_SHAPES =
    '<path fill="#d0453a" d="M6 50C7 30 14 8 31 5c14-2 25 8 27 24l-8 2c-2-8-6-11-11-11 6 8 9 18 10 30z"/>' +
    '<path fill="#9c2f28" d="M39 20c6 8 9 18 10 30h-7c0-12-1-21-3-30z"/>' +
    '<path fill="#f4f2ec" d="M5 46c14-6 30-6 45 0 4 2 4 11 0 12-15-5-31-5-45 0-5-1-5-10 0-12z"/>' +
    '<circle fill="#f4f2ec" cx="55" cy="33" r="7.5"/>';
  var HAT = '<svg class="hat" viewBox="0 0 64 60" aria-hidden="true">' + HAT_SHAPES + "</svg>";

  function festive() {
    var today = new Date();
    return today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() <= 6);
  }
  if (festive()) {
    [].forEach.call(stage.querySelectorAll(".monkey"), function (el, i) {
      var head = HEADS[i];
      if (!head) return;
      el.insertAdjacentHTML("beforeend", HAT);
      var hat = el.lastChild;
      var width = head[2] * 1.5;                                // 64 / 46, plus a little air
      hat.style.left = head[0] - width * 0.42 + "%";
      hat.style.width = width + "%";
      hat.style.bottom = 100 - head[1] - 4 + "%";
    });
  }

  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  /* ---- Helpers ---- */

  function layer(className, parent) {
    var el = document.createElement("div");
    el.className = className;
    parent.appendChild(el);
    return el;
  }
  function smooth(t) { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); }

  // A leg: hip, knee, ankle and toe as drawn, in a picture 360 high.
  var STAND = { tl: 10, sl: 0, tr: 10, sr: 0, fl: 1, fr: 1 }, TUCK = { tl: 95, sl: -45, tr: 95, sr: -45, fl: 1, fr: 1 };
  function makeLeg(el, i) {
    var p = el.getAttribute("data-leg").split(" ").map(Number);
    function angle(x, y) { return Math.atan2(x, y) * 180 / Math.PI; }
    return { thigh: el, shin: el.lastElementChild, foot: el.lastElementChild.lastElementChild, side: i ? 1 : -1, hip: [p[0], p[1]],
             upper: Math.hypot(p[2] - p[0], p[3] - p[1]), lower: Math.hypot(p[4] - p[2], p[5] - p[3]),
             thighDrawn: angle(p[2] - p[0], p[3] - p[1]), shinDrawn: angle(p[4] - p[2], p[5] - p[3]),
             toe: [p[6] - p[4], p[7] - p[5]] };
  }
  // Puts the leg in place; returns how low its foot reaches, tilted with the body.
  function setLeg(leg, thigh, shin, out, tilt, middle) {
    var a = leg.side * thigh, c = leg.side * shin, turn = -(c - leg.shinDrawn) * Math.PI / 180;
    leg.thigh.style.transform = "rotate(" + (leg.thighDrawn - a).toFixed(2) + "deg)";
    leg.shin.style.transform = "rotate(" + (leg.shinDrawn - c - leg.thighDrawn + a).toFixed(2) + "deg)";
    // The foot turns around the shin: seen from the front, it narrows and flips.
    out = Math.max(-1, Math.min(out, 1));
    leg.foot.style.transform = out > 0.995 ? "" : "rotate(" + (-leg.shinDrawn).toFixed(2) + "deg) scaleX(" + out.toFixed(3) + ") rotate(" + leg.shinDrawn.toFixed(2) + "deg)";
    var d = leg.shinDrawn * Math.PI / 180, across = leg.toe[0] * Math.cos(d) - leg.toe[1] * Math.sin(d);
    var foreX = leg.toe[0] + (out - 1) * across * Math.cos(d), foreY = leg.toe[1] - (out - 1) * across * Math.sin(d);
    a *= Math.PI / 180; c *= Math.PI / 180; tilt *= Math.PI / 180;
    var x = leg.hip[0] - middle + leg.upper * Math.sin(a) + leg.lower * Math.sin(c);
    var y = leg.hip[1] - 360 + leg.upper * Math.cos(a) + leg.lower * Math.cos(c);
    var toeX = x + foreX * Math.cos(turn) - foreY * Math.sin(turn);
    var toeY = y + foreX * Math.sin(turn) + foreY * Math.cos(turn);
    return Math.max(x * Math.sin(tilt) + y * Math.cos(tilt) + 7, toeX * Math.sin(tilt) + toeY * Math.cos(tilt) + 4);
  }

  // One monkey: its element, its limbs and what it is up to.
  function makeApe(el) {
    var limbs = [].map.call(el.querySelectorAll("[data-swing]"), function (limb) {
      var picture = limb.outerHTML.match(/m\d-(arm|tail)/);
      return { el: limb, kind: picture ? picture[1] : "arm",
               amp: +limb.getAttribute("data-swing"), late: +limb.getAttribute("data-ph") * 0.04 };
    });
    return { el: el, middle: parseFloat(el.style.getPropertyValue("--ar")) / 2, limbs: limbs, legs: [].map.call(el.querySelectorAll("[data-leg]"), makeLeg), pieces: el.querySelectorAll("i"),
             trick: null, tricks: 0, tapped: -1e9, colour: "" };
  }

  function paint(ape, colour) {
    if (ape.colour === colour) return;
    ape.colour = colour;
    ape.el.classList.toggle("is-lit", !!colour);
    for (var c = 0; c < ape.pieces.length; c++) ape.pieces[c].style.backgroundColor = colour;
  }

  // Puts one monkey in its pose for this beat. "show" is the running finale's
  // time in seconds, or -1. Returns where it is, for the shadow.
  function dance(ape, i, beats, kick, amount, now, show) {
    var pose = poseAt(beats, i), y = pose.y * amount, x = pose.x * amount;
    var tilt = pose.tilt * amount, skew = pose.skew * amount, spin = 1, flip = 0, lift = 0, calm = 0;

    if (ape.trick) {
      var t = (now - ape.trick.start) / 950;
      if (t >= 1) ape.trick = null;
      else {
        y += 4 * t * (1 - t) * 48;
        if (ape.trick.flip) flip = smooth(t) * 360 * ape.trick.side;
        else spin = Math.cos(smooth(t) * Math.PI * 4);
      }
    }
    if (show >= 0) {
      calm = smooth(show / 0.3) * (1 - smooth((show - FINALE + 0.5) / 0.5));
      x *= 1 - calm; y *= 1 - calm; tilt *= 1 - calm; skew *= 1 - calm;
      // Everybody somersaults, then two climb on the others' shoulders.
      if (show < 1.1) { flip = smooth(show / 1.1) * 360 * (i < 2 ? 1 : -1); y += 4 * (show / 1.1) * (1 - show / 1.1) * 48; }
      var up = smooth((show - 1.2) / 0.55), down = smooth((show - FINALE + 1) / 0.55);
      x += ape.gather * (up - down);
      if (i % 2) lift = 61 * (up - down) + 22 * (Math.sin(up * Math.PI) + Math.sin(down * Math.PI));
    }

    var air = Math.min(Math.max(y + lift, 0) / 20, 1);
    var squash = Math.min(kick * 0.09 * (1 - air) + Math.max(pose.duck, 0) * 0.12, 0.2) * amount * (1 - calm);

    for (var k = 0; k < ape.limbs.length; k++) {
      var limb = ape.limbs[k];
      // Limbs answer slightly after the body, each a little later than the last.
      var value = poseAt(Math.max(beats - 0.05 - limb.late, 0), i)[limb.kind];
      if (ape.trick) value = Math.sin(Math.min((now - ape.trick.start) / 950, 1) * Math.PI) * 1.3;
      if (calm) value = value * (1 - calm) + calm * Math.sin(show * 5 + i) * 0.6;
      limb.el.style.transform = "rotate(" + (value * limb.amp * amount).toFixed(2) + "deg)";
    }

    // Legs: bigger steps the wilder it gets, tucked in for a trick, straight for
    // the pyramid. "sink" (in % of the height) puts the lower foot on the floor;
    // in the air it stays where it was with straight legs, or a split would
    // look like a dive.
    var tuck = ape.trick ? Math.sin(Math.min((now - ape.trick.start) / 950, 1) * Math.PI) : 0;
    if (show >= 0 && show < 1.1) tuck = Math.sin(show / 1.1 * Math.PI);
    var reach = Math.min(0.55 + 0.5 * amount, 1.1), sink = 0;
    if (ape.legs.length === 2) {
      var middle = ape.middle;
      var bent = {}, key;
      for (key in STAND) {
        bent[key] = mix(STAND[key], toes(pose[key]), reach * (1 - calm));
        bent[key] = mix(bent[key], TUCK[key], tuck);
      }
      var straight = Math.max(setLeg(ape.legs[0], 10, 0, 1, 0, middle), setLeg(ape.legs[1], 10, 0, 1, 0, middle));
      var foot = Math.max(setLeg(ape.legs[0], bent.tl, bent.sl, bent.fl, tilt, middle), setLeg(ape.legs[1], bent.tr, bent.sr, bent.fr, tilt, middle));
      sink = -mix(foot, straight, Math.min(Math.max(y, 0) / 8, 1)) / 3.6 * (1 - squash);
    }

    ape.el.style.transform =
      "translate(" + x.toFixed(2) + "%," + (sink - y - lift).toFixed(2) + "%) " +
      (flip ? "translateY(-50%) rotate(" + flip.toFixed(1) + "deg) translateY(50%) " : "") +
      "rotate(" + tilt.toFixed(2) + "deg) skewX(" + skew.toFixed(2) + "deg) " +
      "scale(" + (spin * (1 + squash * 0.6)).toFixed(3) + "," + (1 - squash).toFixed(3) + ")";
    return { x: x, y: Math.max(y + lift, 0) };
  }

  // Seconds since the last frame. Up to a quarter second counts in full, so the
  // tempo holds on slow devices. After about two seconds under 30 frames a
  // second, the glow is reduced to an outline.
  var slow = 0;
  function tick(ms) {
    if (ms < 250) slow = Math.max(0, slow + (ms > 33.5 ? ms : -ms * 2));
    if (slow > 2000) document.documentElement.classList.add("is-lean");
    return Math.min(Math.max(ms / 1000, 0.001), 0.25);
  }

  function kickAt(beats) { return Math.exp(-(beats - Math.floor(beats)) * 5); }

  /* ---- The stage: night sky, glowing sun, rolling floor, shadows ---- */

  // Taken before the stage starts moving: the same monkeys dance in the video
  // player, and one of them hangs from the big lettering.
  var spare = [].map.call(stage.querySelectorAll(".monkey"), function (el) { return el.cloneNode(true); });

  var set = document.createDocumentFragment();
  var sky = layer("stage-sky", set);
  // Fixed pseudo-random places: the same sky on every visit.
  for (var s = 0; s < 34; s++) {
    var star = layer("star", sky);
    star.style.left = (s * 61.8 + 7) % 100 + "%";
    star.style.top = (s * 37.3 + 4) % 92 + "%";
    star.style.opacity = 0.2 + (s * 29 % 50) / 100;
    if (s % 5 === 0) star.classList.add("star-big");
    if (s % 3 === 0) { star.classList.add("star-twinkle"); star.style.animationDelay = -(s * 1.7 % 7) + "s"; }
  }
  var comet = layer("comet", sky);
  comet.addEventListener("animationend", function () { comet.classList.remove("is-falling"); });

  var glow = layer("stage-glow", set);
  var floor = layer("stage-floor", set);
  var shine = layer("stage-shine", floor);
  var lines = [];
  for (var l = 0; l < 9; l++) lines.push(layer("stage-line", floor));

  var apes = [].map.call(stage.querySelectorAll(".monkey"), makeApe);
  apes.forEach(function (ape) { ape.shadow = layer("stage-shadow", floor); });
  stage.insertBefore(set, stage.firstChild);
  stage.classList.add("is-live");

  // Same perspective as monkeys/floor.svg: 1000 x 180, scaled to cover.
  var floorScale = 1, floorHeight = 0;
  function measure() {
    floorHeight = floor.offsetHeight;
    floorScale = Math.max(floor.offsetWidth / 1000, floorHeight / 180);
    // How far each one moves (in % of its width) to its place in the pyramid.
    var middle = apes[2].el.offsetLeft + apes[2].el.offsetWidth / 2, unit = apes[2].el.offsetWidth * 0.62;
    apes.forEach(function (ape, i) {
      ape.gather = (middle + (i - 2) * unit - ape.el.offsetLeft - ape.el.offsetWidth / 2) / ape.el.offsetWidth * 100;
      ape.shadow.style.left = ape.el.offsetLeft + "px";
      ape.shadow.style.width = ape.el.offsetWidth + "px";
    });
  }

  /* ---- The loop ---- */

  var FINALE = 7;                      // seconds
  var beats = 0, energy = 0, heat = 0, pace = 0, scrolled = 0, floorPhase = 0;
  var running = false, visible = false, lastTime = 0, lastColour = 0, colourStep = 0;
  var finale = 0;                      // when it started, 0 = not running
  var nextComet = 9;                   // seconds of watching until the next one

  function locked() { return document.documentElement.classList.contains("is-locked"); }

  function frame(now) {
    if (!visible || locked()) { running = false; return; }
    requestAnimationFrame(frame);

    var dt = tick(now - lastTime);
    lastTime = now;

    // Scroll events arrive unevenly: even them out before using them.
    pace += (scrolled / dt - pace) * (1 - Math.exp(-dt * 10));
    scrolled = 0;
    var wanted = Math.min(pace / 1400, 1);
    energy += (wanted - energy) * (1 - Math.exp(-dt * (wanted > energy ? 9 : 1.3)));

    var show = finale ? (now - finale) / 1000 : -1;
    if (show > FINALE) { finale = 0; show = -1; }
    // Energy, but slow: for the light. The finale turns it all the way up.
    heat += ((show >= 0 ? 1.4 : energy) - heat) * (1 - Math.exp(-dt * (show >= 0 ? 2 : 0.8)));

    var step = dt * BPM / 60 * (1 + WILD * energy);
    beats += step;
    var kick = kickAt(beats), amount = 0.7 + 0.5 * energy;

    // Colours while it is wild; dark silhouettes against the sun otherwise.
    var hot = energy > 0.16;
    if (hot && now - lastColour > COLOR_GAP) { lastColour = now; colourStep++; }

    for (var i = 0; i < apes.length; i++) {
      var ape = apes[i], at = dance(ape, i, beats, kick, amount, now, show);
      paint(ape, show >= 0 ? COLORS[i] : ape.trick ? ape.trick.colour
        : hot ? COLORS[(colourStep + i * 2) % COLORS.length] : "");

      var split = document.documentElement.classList.contains("is-lean") ? 0 : energy * 6 * (0.5 + 0.5 * kick);
      ape.el.style.filter = split < 0.4 ? "" :
        "drop-shadow(" + split.toFixed(1) + "px 0 0 rgba(58,199,201,0.75)) " +
        "drop-shadow(" + (-split).toFixed(1) + "px 0 0 rgba(194,79,181,0.75)) var(--glow,)";

      var height = Math.min(at.y / 60, 1);
      ape.shadow.style.transform = "translateX(" + at.x.toFixed(2) + "%) scale(" + (1 - height * 0.55).toFixed(3) + ")";
      ape.shadow.style.opacity = (1 - height * 0.6).toFixed(3);
    }

    // The sun breathes with the kick: a soft swell and a slow fade, no flash.
    // Safe for photosensitive visitors: always under 3 pulses a second, and the
    // faster the dance, the shallower the pulse (it gets brighter instead).
    var f = beats - Math.floor(beats);
    var swell = f < 0.25 ? 0.5 - 0.5 * Math.cos(f / 0.25 * Math.PI) : 0.5 + 0.5 * Math.cos((f - 0.25) / 0.75 * Math.PI);
    var light = Math.min(0.5 + 0.3 * heat + swell * (0.4 - 0.25 * heat), 1);
    glow.style.opacity = light.toFixed(3);
    shine.style.opacity = light.toFixed(3);

    // One floor line per two beats, so the ground moves with the music.
    floorPhase = (floorPhase + step / 2) % 1;
    for (var n = 0; n < lines.length; n++) {
      var depth = -14 + 194 * Math.pow(0.7146, n - floorPhase);
      var seen = depth > 0 && depth * floorScale < floorHeight;
      lines[n].style.opacity = seen ? Math.min(0.12 + depth / 90, 0.6).toFixed(3) : 0;
      if (seen) lines[n].style.transform = "translateY(" + (depth * floorScale).toFixed(2) + "px)";
    }

    nextComet -= dt;
    if (nextComet < 0) {
      nextComet = 40 + Math.random() * 40;
      comet.style.left = 5 + Math.random() * 60 + "%";
      comet.style.top = Math.random() * 25 + "%";
      comet.classList.add("is-falling");
    }
  }

  function wake() {
    if (running || !visible || locked()) return;
    running = true;
    lastTime = performance.now();
    requestAnimationFrame(frame);
  }

  new IntersectionObserver(function (entries) {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) { measure(); wake(); }
  }).observe(stage);
  window.addEventListener("resize", measure);
  // Carry on when the video player closes.
  new MutationObserver(wake).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  /* ---- Tricks, and the secret: tap all five within five seconds ---- */

  apes.forEach(function (ape, i) {
    ape.el.addEventListener("click", function () {
      if (finale) return;
      var now = performance.now();
      ape.tapped = now;
      if (apes.every(function (other) { return now - other.tapped < 5000; })) {
        apes.forEach(function (other) { other.trick = null; other.tapped = -1e9; });
        finale = now;
      } else if (!ape.trick) {
        ape.trick = { start: now, flip: ape.tricks++ % 2 === 1, side: i < 2 ? 1 : -1,
                      colour: COLORS[(i * 2 + ape.tricks) % COLORS.length] };
      }
      wake();
    });
  });

  /* ---- Scrolling, also when pushing against the end of the page ---- */

  var lastScroll = window.scrollY;
  window.addEventListener("scroll", function () {
    if (visible) scrolled += Math.abs(window.scrollY - lastScroll);
    lastScroll = window.scrollY;
  }, { passive: true });

  function push(delta) {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (visible && delta > 0 && window.scrollY >= max - 1) scrolled += delta;
  }
  window.addEventListener("wheel", function (event) {
    push(event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1));
  }, { passive: true });

  var touchY = null;
  window.addEventListener("touchstart", function (event) { touchY = event.touches[0].clientY; }, { passive: true });
  window.addEventListener("touchmove", function (event) {
    var y = event.touches[0].clientY;
    if (touchY !== null) push(touchY - y);
    touchY = y;
  }, { passive: true });
  window.addEventListener("keydown", function (event) {
    push({ ArrowDown: 40, PageDown: 300, " ": 300 }[event.key] || 0);
  });

  /* ---- The small troupe in the video player ----
     player.js says when a track plays or pauses, and its tempo (data-bpm on the
     track's link). They follow the tempo only: the page cannot hear the music. */

  var band = null, bandOn = false, bandBpm = BPM, bandLevel = 0, bandBeats = 0, bandRuns = false, bandTime = 0;

  function bandFrame(now) {
    var dt = tick(now - bandTime);
    bandTime = now;
    bandLevel += ((bandOn ? 1 : 0) - bandLevel) * (1 - Math.exp(-dt * 6));
    bandBeats += dt * bandBpm / 60;
    band.forEach(function (ape, i) { dance(ape, i, bandBeats, kickAt(bandBeats), bandLevel * 0.85, now, -1); });
    if (bandOn || bandLevel > 0.01) requestAnimationFrame(bandFrame);
    else bandRuns = false;
  }

  document.addEventListener("tanzaff:player", function (event) {
    var info = event.detail;
    if (!band) {
      band = spare.map(function (el, i) {
        var ape = makeApe(el.cloneNode(true));
        paint(ape, COLORS[i]);
        info.host.appendChild(ape.el);
        return ape;
      });
    }
    bandOn = info.playing;
    bandBpm = info.bpm || BPM;
    if (bandOn && !bandRuns) {
      bandRuns = true;
      bandTime = performance.now();
      requestAnimationFrame(bandFrame);
    }
  });

  /* ---- The one that hangs from the lettering on the home page ----
     The middle dancer: drops in, grabs the top of a letter, swings, leaps off.
     A tap makes him let go. */

  (function () {
    var title = document.querySelector(".masthead .wordmark:not(.wordmark-story)");
    if (!title || !spare[2] || !title.animate) return;

    var hanger = document.createElement("div"), ape = spare[2].cloneNode(true);
    hanger.className = "hanger";
    hanger.setAttribute("aria-hidden", "true");
    hanger.hidden = true;
    hanger.appendChild(ape);
    title.parentNode.appendChild(hanger);

    var LETTERS = [3, 0, 5, 6];        // Z, T, F, F: the ones with a flat top
    var turn = 0, timer = null, seen = false, state = "away", drop = 0, landed = 0, size = 1;

    // Hands on the top edge of the letter. In the picture they are 26% and 93%
    // of the way across, and grip at 5% of the height.
    function place() {
      var mark = document.createElement("i");
      mark.style.cssText = "display:inline-block;width:0;height:0";
      title.insertBefore(mark, title.firstChild);
      var base = mark.getBoundingClientRect().bottom;
      title.removeChild(mark);
      var style = getComputedStyle(title), pen = document.createElement("canvas").getContext("2d");
      pen.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
      var capital = pen.measureText("T").actualBoundingBoxAscent, height = Math.max(capital * 1.32, 64);

      var text = title.firstChild, first = text.data.search(/\S/), range = document.createRange();
      var at = first + (capital < 60 ? 6 - turn++ % 2 : LETTERS[turn++ % LETTERS.length]);   // small screens: the last two
      range.setStart(text, at);
      range.setEnd(text, at + 1);
      var letter = range.getBoundingClientRect(), box = title.parentNode.getBoundingClientRect();
      var width = height * 208 / 360;
      ape.style.height = height + "px";
      size = height / 360;
      hanger.style.left = letter.left + letter.width / 2 - box.left - width * 0.595 + "px";
      hanger.style.top = base - capital - box.top - height * 0.05 + "px";
      drop = base - capital + window.scrollY + height;
    }

    function later(ms) {
      clearTimeout(timer);
      if (seen) timer = setTimeout(state === "hanging" ? leave : arrive, ms);
    }

    /* The swing. The hands stay where they grip; the body hangs from them like a
       pendulum, each arm turns (and stretches a little) to stay on its hand, and
       the hips and legs follow late. Points are in the picture's own 208 x 360. */
    var ARMS = [], LEGS = ape.querySelectorAll("[data-leg]");
    [].forEach.call(ape.querySelectorAll('[data-swing][style*="arm"]'), function (el, i) {
      ARMS.push(i ? { el: el, hand: [193, 16], shoulder: [178, 86] } : { el: el, hand: [54, 16], shoulder: [60, 86] });
    });
    var CHEST = [119, 86], REACH = 70;
    // His routine, 16 beats at the dancers' tempo: whipping swings, pull-ups with
    // split kicks, a hip shake, one fist pumping, then two full turns around the
    // left hand. Each part fades in and out over a beat.
    function part(beat, from, to) {
      var k = Math.max(0, Math.min(beat - from + 0.5, to + 0.5 - beat, 1));
      return k * k * (3 - 2 * k);
    }
    ape.style.transformOrigin = CHEST[0] / 2.08 + "% " + CHEST[1] / 3.6 + "%";

    function sway(now) {
      if (hanger.hidden) return;
      requestAnimationFrame(sway);
      var t = Math.max((now - landed) / 1000, 0), beat = t * BPM / 60, w = beat * Math.PI;
      var pull = part(beat, 3, 6), shake = part(beat, 6, 9), pump = part(beat, 9, 12), spin = part(beat, 12, 15);
      var free = part(beat, 9, 15), calm = 1 - Math.max(pull, shake, spin);
      var hop = pull * (0.5 - 0.5 * Math.cos(beat * Math.PI * 2));
      var quick = Math.sin(beat * Math.PI * 2);   // twice as fast as the swing
      // One swing there and back takes two beats. The body also bounces on the
      // arms when the hands catch the edge.
      var size1 = Math.min(t / 0.25, 1) * (5 + 19 * calm - 8 * pump);
      var angle = size1 * Math.sin(w) * Math.PI / 180;
      var turn = (-size1 * 0.9 * Math.sin(w - 0.45) + 17 * shake * quick + 9 * pump * quick) * Math.PI / 180;
      var bounce = 18 * Math.exp(-t * 4.5) * Math.sin(t * 15) - 32 * hop -
        9 * shake * Math.abs(quick) - 14 * pump * Math.abs(Math.sin(w));
      var round = Math.max(0, Math.min((beat - 12) / 3.2, 1));
      hanger.style.rotate = (720 * round * round * (3 - 2 * round)).toFixed(1) + "deg";
      var x = -30 * free + REACH * Math.sin(angle), y = -REACH * (1 - Math.cos(angle)) + bounce;
      ape.style.transform = "translate(" + (x * size).toFixed(2) + "px," + (y * size).toFixed(2) + "px) rotate(" + turn.toFixed(4) + "rad)";

      ARMS.forEach(function (arm, i) {
        var dx = arm.shoulder[0] - CHEST[0], dy = arm.shoulder[1] - CHEST[1];
        var sx = CHEST[0] + dx * Math.cos(turn) - dy * Math.sin(turn) + x;
        var sy = CHEST[1] + dx * Math.sin(turn) + dy * Math.cos(turn) + y;
        var restX = arm.hand[0] - arm.shoulder[0], restY = arm.hand[1] - arm.shoulder[1];
        var nowX = arm.hand[0] - sx, nowY = arm.hand[1] - sy;
        var bend = Math.atan2(nowY, nowX) - Math.atan2(restY, restX) - turn;
        var stretch = Math.sqrt((nowX * nowX + nowY * nowY) / (restX * restX + restY * restY));
        if (i) {   // the free hand
          var fling = 0.35 + 0.55 * quick * pump + 0.75 * spin;
          bend += (fling - bend) * free;
          stretch += (1 - stretch) * free;
        }
        arm.el.style.transform = "rotate(" + bend.toFixed(4) + "rad) scaleY(" + stretch.toFixed(3) + ")";
      });
      // Drawn wide apart, in mid-jump: let them dangle.
      [].forEach.call(LEGS, function (leg, i) {
        var side = i ? 1 : -1;
        var dangle = side * 20 * Math.min(t / 0.4, 1) - size1 * 1.3 * Math.sin(w - 1.1 - i * 0.25);
        // Split kicks at the top of each pull-up, scissors in the hip shake,
        // pedaling under the pumping fist, legs flung wide in the turns.
        var kick = -side * 58 * hop - 30 * shake * quick * side - 12 * shake * quick +
          26 * pump * Math.sin(w * 2 + i * Math.PI) - side * 42 * spin;
        leg.style.transform = "rotate(" + (dangle + kick).toFixed(2) + "deg)";
      });
    }

    function arrive() {
      if (locked() || document.hidden) return later(4000);
      hanger.hidden = false;
      place();
      state = "hanging";
      landed = performance.now() + 420;
      requestAnimationFrame(sway);
      hanger.animate([{ transform: "translateY(" + -drop + "px)" }, { transform: "none" }],
        { duration: 420, easing: "cubic-bezier(.5,0,.85,.6)" });
      later(420 + 16 * 60000 / BPM);
    }
    function gone(frames, duration) {
      state = "leaving";
      clearTimeout(timer);
      hanger.animate(frames, { duration: duration, fill: "forwards" }).onfinish = function () {
        this.cancel();
        hanger.hidden = true;
        state = "away";
        later(12000 + Math.random() * 10000);
      };
    }
    function leave() {
      gone([
        { transform: "none", easing: "ease-in-out" },
        { transform: "translateY(10px)", offset: 0.35, easing: "cubic-bezier(.2,.6,.6,1)" },
        { transform: "translateY(" + -drop + "px)" }
      ], 700);
    }
    hanger.addEventListener("click", function () {
      if (state !== "hanging") return;
      gone([
        { transform: "none", opacity: 1, easing: "cubic-bezier(.4,0,.9,.6)" },
        { opacity: 1, offset: 0.7 },
        { transform: "translateY(60vh) rotate(200deg)", opacity: 0 }
      ], 900);
    });

    document.fonts.ready.then(function () {
      new IntersectionObserver(function (entries) {
        seen = entries[entries.length - 1].isIntersecting;
        if (!seen) clearTimeout(timer);
        else if (state !== "leaving") later(state === "hanging" ? 3000 : 2500);
      }).observe(title);
    });
  })();
})();
