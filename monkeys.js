/* The monkeys above the footer.
 *
 * While they are on screen they groove at 113 BPM. Scrolling winds them up:
 * "energy" rises with scroll speed and makes the moves bigger, the tempo a bit
 * faster, the colour ghosts split and the monkeys take colour. Off screen, in a
 * hidden tab or behind the open video player, everything stops.
 *
 * The dance: four bars in which each monkey does its own move, then two bars in
 * which all of them do the same one, then the next set of moves.
 * A click or tap makes a monkey do a spin or a somersault.
 *
 * With "reduce motion" switched on, nothing here runs and the picture is still.
 */
(function () {
  "use strict";

  var stage = document.querySelector(".monkeys");
  if (!stage || !("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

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
     degrees, duck 0..1, and arm / leg / tail between -1 and 1. */

  function bounce(b) {
    return { x: 0, y: 0, tilt: hit([9, -9], b), skew: 0, duck: 0,
             arm: hit([1, -0.7], b), leg: hit([0.5, -0.5], b), tail: hit([1, -1], b - 0.2) };
  }
  function sidestep(b) {
    var travel = part(b, 2), y = travel < 0.45 ? Math.sin(travel / 0.45 * Math.PI) * 9 : 0;
    return { x: hit([13, -13], b / 2), y: y, tilt: hit([-7, 3, 7, -3], b), skew: 0, duck: 0,
             arm: hit([0.9, 0.2, -0.9, -0.2], b), leg: hit([0.9, 0, -0.9, 0], b), tail: hit([-1, 1], b / 2 - 0.15) };
  }
  function twist(b) {
    return { x: hit([4, -4], b), y: 0, tilt: hit([-4, 4], b), skew: hit([9, -9], b), duck: 0.25,
             arm: hit([-1, 1], b), leg: hit([0.4, -0.4], b), tail: hit([1, -1], b * 2) };
  }
  function wave(b) {
    return { x: 0, y: 0, tilt: hit([11, 11, -11, -11], b), skew: 0, duck: 0,
             arm: Math.sin(b * Math.PI * 2), leg: hit([0.3, 0.3, -0.3, -0.3], b), tail: Math.sin(b * Math.PI) };
  }
  // Down on one, up in the air, land on three.
  function jump(b) {
    var t = part(b, 2), y = 0, duck = 0, air = 0;
    if (t < 0.55) duck = Math.sin(t / 0.55 * Math.PI) * 0.7;                  // landing
    else if (t < 0.95) duck = Math.sin((t - 0.55) / 0.4 * Math.PI);           // wind-up
    else { air = (t - 0.95) / 1.05; y = 4 * air * (1 - air) * 34; }
    var up = Math.sin(Math.min(air, 1) * Math.PI);
    return { x: 0, y: y, tilt: hit([4, 4, -4, -4], b), skew: 0, duck: duck,
             arm: up * 1.1 - duck * 0.6, leg: up, tail: up * 1.2 - 0.3 };
  }

  var SETS = [
    { solo: [bounce, twist, jump, sidestep, wave], all: jump },
    { solo: [wave, sidestep, bounce, jump, twist], all: sidestep },
    { solo: [twist, jump, wave, bounce, sidestep], all: twist }
  ];

  function moveAt(b, i) {
    var length = SOLO + UNISON;
    var set = SETS[Math.floor(b / length) % SETS.length];
    return part(b, length) < SOLO ? set.solo[i % set.solo.length] : set.all;
  }

  // The pose at this beat, cross-faded over one beat when the move changes.
  function poseAt(b, i) {
    var move = moveAt(b, i), before = moveAt(Math.max(b - 1, 0), i), pose = move(b);
    if (move !== before) {
      var old = before(b), t = b - Math.floor(b);
      t = t * t * (3 - 2 * t);
      for (var key in pose) pose[key] = old[key] + (pose[key] - old[key]) * t;
    }
    return pose;
  }

  /* ---- The stage: pulsing sun, rolling floor, shadows ---- */

  function layer(className, parent) {
    var el = document.createElement("div");
    el.className = className;
    parent.appendChild(el);
    return el;
  }
  var set = document.createDocumentFragment();
  var glow = layer("stage-glow", set);
  var floor = layer("stage-floor", set);
  var shine = layer("stage-shine", floor);
  var lines = [];
  for (var l = 0; l < 9; l++) lines.push(layer("stage-line", floor));

  var apes = [].map.call(stage.querySelectorAll(".monkey"), function (el) {
    var limbs = [].map.call(el.querySelectorAll("[data-swing]"), function (limb) {
      var picture = limb.outerHTML.match(/m\d-(arm|leg|tail)/);
      return { el: limb, kind: picture ? picture[1] : "arm",
               amp: +limb.getAttribute("data-swing"), late: +limb.getAttribute("data-ph") * 0.04,
               knee: limb.hasAttribute("data-knee") };
    });
    return { el: el, limbs: limbs, pieces: el.querySelectorAll("i"),
             shadow: layer("stage-shadow", floor), trick: null, tricks: 0, colour: "" };
  });
  stage.insertBefore(set, stage.firstChild);
  stage.classList.add("is-live");

  // Same perspective as monkeys/floor.svg: 1000 x 180, scaled to cover.
  var floorScale = 1, floorHeight = 0;
  function measure() {
    floorHeight = floor.offsetHeight;
    floorScale = Math.max(floor.offsetWidth / 1000, floorHeight / 180);
    apes.forEach(function (ape) {
      ape.shadow.style.left = ape.el.offsetLeft + "px";
      ape.shadow.style.width = ape.el.offsetWidth + "px";
    });
  }

  /* ---- Colour ---- */

  function paint(ape, colour) {
    if (ape.colour === colour) return;
    ape.colour = colour;
    ape.el.classList.toggle("is-lit", !!colour);
    for (var c = 0; c < ape.pieces.length; c++) ape.pieces[c].style.backgroundColor = colour;
  }

  /* ---- The loop ---- */

  var beats = 0, energy = 0, heat = 0, pace = 0, scrolled = 0, floorPhase = 0;
  var running = false, visible = false, lastTime = 0, lastColour = 0, colourStep = 0;

  function frame(now) {
    if (!visible || document.documentElement.classList.contains("is-locked")) { running = false; return; }
    requestAnimationFrame(frame);

    var dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
    lastTime = now;

    // Scroll events arrive unevenly: even them out before using them.
    pace += (scrolled / dt - pace) * (1 - Math.exp(-dt * 10));
    scrolled = 0;
    var wanted = Math.min(pace / 1400, 1);
    energy += (wanted - energy) * (1 - Math.exp(-dt * (wanted > energy ? 9 : 1.3)));

    var step = dt * BPM / 60 * (1 + WILD * energy);
    beats += step;
    var kick = Math.exp(-(beats - Math.floor(beats)) * 5);
    var amount = 0.7 + 0.5 * energy;

    // Colours while it is wild; dark silhouettes against the sun otherwise.
    var hot = energy > 0.16;
    if (hot && now - lastColour > COLOR_GAP) { lastColour = now; colourStep++; }

    for (var i = 0; i < apes.length; i++) {
      var ape = apes[i], pose = poseAt(beats, i);
      var y = pose.y * amount, spin = 1, flip = 0;

      if (ape.trick) {
        var t = (now - ape.trick.start) / 950;
        if (t >= 1) ape.trick = null;
        else {
          var turn = t * t * (3 - 2 * t);
          y += 4 * t * (1 - t) * 48;
          if (ape.trick.flip) flip = turn * 360 * ape.trick.side;
          else spin = Math.cos(turn * Math.PI * 4);
        }
      }
      paint(ape, ape.trick ? ape.trick.colour : hot ? COLORS[(colourStep + i * 2) % COLORS.length] : "");

      var air = Math.min(y / 20, 1);
      var squash = Math.min(kick * 0.09 * (1 - air) + Math.max(pose.duck, 0) * 0.15, 0.2) * amount;

      for (var k = 0; k < ape.limbs.length; k++) {
        var limb = ape.limbs[k];
        // Limbs answer slightly after the body, each a little later than the last.
        var value = poseAt(Math.max(beats - 0.05 - limb.late, 0), i)[limb.kind];
        if (ape.trick) value = Math.sin(Math.min((now - ape.trick.start) / 950, 1) * Math.PI) * 1.3;
        if (limb.kind === "leg") value *= 0.45 + 0.55 * air;     // feet stay down on the floor
        if (limb.knee) value = Math.min(Math.abs(value), 1);
        limb.el.style.transform = "rotate(" + (value * limb.amp * amount).toFixed(2) + "deg)";
      }

      ape.el.style.transform =
        "translate(" + (pose.x * amount).toFixed(2) + "%," + (-y).toFixed(2) + "%) " +
        (flip ? "translateY(-50%) rotate(" + flip.toFixed(1) + "deg) translateY(50%) " : "") +
        "rotate(" + (pose.tilt * amount).toFixed(2) + "deg) skewX(" + (pose.skew * amount).toFixed(2) + "deg) " +
        "scale(" + (spin * (1 + squash * 0.6)).toFixed(3) + "," + (1 - squash).toFixed(3) + ")";

      var split = energy * 6 * (0.5 + 0.5 * kick);
      ape.el.style.filter = split < 0.4 ? "" :
        "drop-shadow(" + split.toFixed(1) + "px 0 0 rgba(58,199,201,0.75)) " +
        "drop-shadow(" + (-split).toFixed(1) + "px 0 0 rgba(194,79,181,0.75)) var(--glow,)";

      var height = Math.min(y / 60, 1);
      ape.shadow.style.transform = "translateX(" + (pose.x * amount).toFixed(2) + "%) scale(" + (1 - height * 0.55).toFixed(3) + ")";
      ape.shadow.style.opacity = (1 - height * 0.6).toFixed(3);
    }

    heat += (energy - heat) * (1 - Math.exp(-dt * 0.8));        // energy, but slow: for the light

    // The sun breathes with the kick: a soft swell and a slow fade, no flash.
    // Safe for photosensitive visitors: always under 3 pulses a second, and the
    // faster the dance, the shallower the pulse (it gets brighter instead).
    var f = beats - Math.floor(beats);
    var swell = f < 0.25 ? 0.5 - 0.5 * Math.cos(f / 0.25 * Math.PI) : 0.5 + 0.5 * Math.cos((f - 0.25) / 0.75 * Math.PI);
    var light = 0.5 + 0.3 * heat + swell * (0.4 - 0.25 * heat);
    glow.style.opacity = light.toFixed(3);
    shine.style.opacity = light.toFixed(3);

    // One floor line per two beats, so the ground moves with the music.
    floorPhase = (floorPhase + step / 2) % 1;
    for (var n = 0; n < lines.length; n++) {
      var at = -14 + 194 * Math.pow(0.7146, n - floorPhase);
      var seen = at > 0 && at * floorScale < floorHeight;
      lines[n].style.opacity = seen ? Math.min(0.12 + at / 90, 0.6).toFixed(3) : 0;
      if (seen) lines[n].style.transform = "translateY(" + (at * floorScale).toFixed(2) + "px)";
    }
  }

  function wake() {
    if (running || !visible) return;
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

  /* ---- Tricks ---- */

  apes.forEach(function (ape, i) {
    ape.el.addEventListener("click", function () {
      if (ape.trick) return;
      ape.trick = { start: performance.now(), flip: ape.tricks++ % 2 === 1, side: i < 2 ? 1 : -1,
                    colour: COLORS[(i * 2 + ape.tricks) % COLORS.length] };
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
})();
