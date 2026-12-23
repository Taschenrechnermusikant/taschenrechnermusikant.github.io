/* Inline video player.
 *
 * Every track on the page is a normal link to YouTube, so the site still works
 * with JavaScript switched off. When JavaScript is available, a click opens the
 * video in a lightbox on the page instead of sending the visitor away.
 *
 * The lightbox has previous / next buttons (and the left / right arrow keys)
 * that step through every track in page order. A track that appears twice on
 * the page (Latest and Featured repeat entries from the lists) counts once.
 *
 * When a track ends, the next one starts by itself; the last one just stops.
 *
 * Every row in the track lists has an id, e.g. <li id="slow-hope">, and that is
 * its direct link: tanzaff.ch/#slow-hope opens the player on that track, waiting
 * for a click on play. The address bar follows along while tracks play.
 *
 * No player is loaded from YouTube until someone actually presses play, and the
 * player uses youtube-nocookie.com.
 */
(function () {
  "use strict";

  var overlay = null;
  var frame = null;
  var closeButton = null;
  var prevButton = null;
  var nextButton = null;
  var caption = null;
  var copyButton = null;
  var copyTimer = null;
  var lastTrigger = null;

  var playlist = [];
  var current = 0;

  // All tracks in page order, each video ID once.
  function buildPlaylist() {
    var seen = {};
    playlist = [];
    var links = document.querySelectorAll("[data-video]");
    for (var i = 0; i < links.length; i++) {
      var id = links[i].getAttribute("data-video");
      if (seen[id]) continue;
      seen[id] = true;
      playlist.push({
        id: id,
        title: links[i].getAttribute("data-title") || "Video",
        slug: slugOf(id),
        bpm: bpmOf(id),
        trigger: links[i]
      });
    }
  }

  // The id of the track's row in the lists, used as its direct link.
  function slugOf(id) {
    var row = document.querySelector('li[id] > [data-video="' + id + '"]');
    return row ? row.parentNode.id : "";
  }

  // The tempo the monkeys follow, from data-bpm on the track's row.
  function bpmOf(id) {
    var link = document.querySelector('[data-bpm][data-video="' + id + '"]');
    return link ? +link.getAttribute("data-bpm") : 0;
  }

  // Tells monkeys.js whether to dance.
  function tellMonkeys(playing) {
    document.dispatchEvent(new CustomEvent("tanzaff:player", {
      detail: { playing: playing, bpm: playlist[current] ? playlist[current].bpm : 0, host: overlay.querySelector(".lightbox-apes") }
    }));
  }

  function setAddress(slug) {
    var url = location.pathname + location.search + (slug ? "#" + slug : "");
    try { history.replaceState(history.state, "", url); } catch (e) { /* not essential */ }
  }

  function indexOfId(id) {
    for (var i = 0; i < playlist.length; i++) {
      if (playlist[i].id === id) return i;
    }
    return -1;
  }

  function build() {
    overlay = document.createElement("div");
    overlay.className = "lightbox";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="lightbox-inner">' +
      '<button type="button" class="lightbox-close" aria-label="Close player">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>' +
      "</button>" +
      '<div class="lightbox-frame"></div>' +
      '<div class="lightbox-bar">' +
      '<p class="lightbox-caption"></p>' +
      '<div class="lightbox-apes" aria-hidden="true"></div>' +
      '<div class="lightbox-nav">' +
      '<button type="button" class="lightbox-copy">Copy link</button>' +
      '<button type="button" class="lightbox-step lightbox-prev" aria-label="Previous track">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>' +
      "</button>" +
      '<button type="button" class="lightbox-step lightbox-next" aria-label="Next track">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>' +
      "</button>" +
      "</div>" +
      "</div>" +
      "</div>";

    document.body.appendChild(overlay);
    frame = overlay.querySelector(".lightbox-frame");
    closeButton = overlay.querySelector(".lightbox-close");
    prevButton = overlay.querySelector(".lightbox-prev");
    nextButton = overlay.querySelector(".lightbox-next");
    caption = overlay.querySelector(".lightbox-caption");

    copyButton = overlay.querySelector(".lightbox-copy");

    closeButton.addEventListener("click", close);
    copyButton.addEventListener("click", copyLink);
    prevButton.addEventListener("click", function () { step(-1); });
    nextButton.addEventListener("click", function () { step(1); });
    overlay.addEventListener("mousedown", function (event) {
      if (event.target === overlay) close();
    });
  }

  function copyLink() {
    var url = location.origin + location.pathname + "#" + playlist[current].slug;
    var say = function (text) {
      copyButton.textContent = text;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { copyButton.textContent = "Copy link"; }, 2000);
    };
    if (!navigator.clipboard) { window.prompt("Link to this track", url); return; }
    navigator.clipboard.writeText(url).then(
      function () { say("Copied"); },
      function () { window.prompt("Link to this track", url); }
    );
  }

  // Caption, address bar and focus target for the track at this index.
  function describe(index) {
    current = index;
    var item = playlist[index];
    overlay.setAttribute("aria-label", "Now playing: " + item.title);
    caption.textContent = item.title + " · " + (index + 1) + " / " + playlist.length;
    copyButton.hidden = !item.slug;
    setAddress(item.slug);
    lastTrigger = item.trigger;
    tellMonkeys(false);
    return item;
  }

  function load(index) {
    var item = describe(index);

    var iframe = document.createElement("iframe");
    iframe.src =
      "https://www.youtube-nocookie.com/embed/" +
      encodeURIComponent(item.id) +
      "?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=" +
      encodeURIComponent(location.origin);
    iframe.title = item.title;
    iframe.allow =
      "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.allowFullscreen = true;
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    // Ask the YouTube player to report its state, so we know when a track ends.
    iframe.addEventListener("load", function () { send(iframe, { event: "listening" }); });

    frame.textContent = "";
    frame.appendChild(iframe);
  }

  // Someone arrived on a direct link: show the still, play on click. Browsers
  // block sound before the first click, so starting by itself would not work.
  function cue(index) {
    var item = describe(index);
    var button = document.createElement("button");
    button.type = "button";
    button.className = "lightbox-cue";
    button.setAttribute("aria-label", "Play " + item.title);
    button.innerHTML =
      '<img src="https://i.ytimg.com/vi/' + encodeURIComponent(item.id) + '/hqdefault.jpg" alt="" />' +
      '<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span>';
    // Same crop values as the thumbnail in the list.
    var thumb = item.trigger.querySelector("img");
    if (thumb) button.querySelector("img").style.cssText = thumb.style.cssText;
    button.addEventListener("click", function () {
      load(current);
      closeButton.focus();
    });
    frame.textContent = "";
    frame.appendChild(button);
    button.focus();
  }

  function send(iframe, message) {
    if (!iframe.contentWindow) return;
    message.id = 1;
    message.channel = "widget";
    iframe.contentWindow.postMessage(JSON.stringify(message), "https://www.youtube-nocookie.com");
  }

  // The player reports state 0 when a track has ended.
  var ended = false;
  window.addEventListener("message", function (event) {
    if (event.origin !== "https://www.youtube-nocookie.com" || !overlay || overlay.hidden) return;
    var iframe = frame.querySelector("iframe");
    if (!iframe || event.source !== iframe.contentWindow) return;

    var data;
    try { data = JSON.parse(event.data); } catch (e) { return; }
    var state = data.event === "onStateChange" ? data.info
      : data.event === "infoDelivery" && data.info ? data.info.playerState : undefined;
    if (typeof state !== "number") return;
    if (state === 1) tellMonkeys(true);
    else if (state === 2 || state === 0) tellMonkeys(false);
    if (state !== 0) { ended = false; return; }
    if (ended) return;
    ended = true;
    if (current + 1 >= playlist.length) return;

    // Same player, next video: keeps full screen, and phones allow the sound.
    var item = describe(current + 1);
    iframe.title = item.title;
    send(iframe, { event: "command", func: "loadVideoById", args: [item.id] });
  });

  // Move to the previous (-1) or next (1) track, wrapping at either end.
  function step(direction) {
    var next = (current + direction + playlist.length) % playlist.length;
    ended = false;
    load(next);
  }

  function open(id, title, trigger, waiting) {
    if (!overlay) build();
    buildPlaylist();

    var index = indexOfId(id);
    if (index === -1) {
      playlist.push({ id: id, title: title, slug: "", trigger: trigger });
      index = playlist.length - 1;
    }

    overlay.hidden = false;
    document.documentElement.classList.add("is-locked");
    closeButton.focus();

    ended = false;
    if (waiting) cue(index);
    else load(index);
    lastTrigger = trigger;
    document.addEventListener("keydown", onKeyDown);
  }

  function close() {
    if (!overlay || overlay.hidden) return;

    overlay.hidden = true;
    frame.textContent = "";
    document.documentElement.classList.remove("is-locked");
    document.removeEventListener("keydown", onKeyDown);
    setAddress("");
    tellMonkeys(false);

    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
    }
    lastTrigger = null;
  }

  function onKeyDown(event) {
    if (event.key === "Escape" || event.key === "Esc") {
      close();
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
      return;
    }

    if (event.key !== "Tab") return;

    // Keep keyboard focus inside the dialog while it is open.
    var stops = [closeButton, frame.querySelector("iframe, button"), copyButton.hidden ? null : copyButton, prevButton, nextButton].filter(Boolean);
    var first = stops[0];
    var last = stops[stops.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  document.addEventListener("click", function (event) {
    // Let the browser handle "open in new tab" style clicks normally.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    var target = event.target;
    var trigger = target && target.closest ? target.closest("[data-video]") : null;
    if (!trigger) return;

    event.preventDefault();
    open(
      trigger.getAttribute("data-video"),
      trigger.getAttribute("data-title") || "Video",
      trigger
    );
  });

  // Direct links: tanzaff.ch/#slow-hope
  function openFromAddress() {
    var row = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    var link = row && row.querySelector(":scope > .track-link[data-video]");
    if (!link) return;
    open(link.getAttribute("data-video"), link.getAttribute("data-title") || "Video", link, true);
  }
  window.addEventListener("hashchange", openFromAddress);
  openFromAddress();
  // Jumping to the row while the page loads takes the focus away: give it back.
  window.addEventListener("load", function () {
    setTimeout(function () {
      var button = frame && frame.querySelector(".lightbox-cue");
      if (button && !overlay.hidden) button.focus();
    }, 0);
  });
})();
