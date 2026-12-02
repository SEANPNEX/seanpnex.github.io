(function () {
  'use strict';

  var BASE = location.pathname.indexOf('/musico') === 0 ? '/musico/' : '/';
  var ASSET_V = '20261202a';
  var KAOMOJI_POOL = [
    '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧',
    '♪(´▽｀)',
    '(｡・ω・｡)ﾉ♡',
    '(・ω・)ﾉ',
    '(*^▽^*)',
    '(◕ᴗ◕✿)'
  ];

  window.MUSICO_I18N = window.MUSICO_I18N || {};

  function isReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function animateSwap(el) {
    if (!el || isReducedMotion() || typeof el.animate !== 'function') return;
    el.animate(
      [
        { opacity: 0, transform: 'translate3d(0, 6px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ],
      { duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
  }

  function escHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ── Scoped Click Sparkles (Mimi & Play Button Only) ────────────────── */
  function burstSparklesAt(x, y) {
    if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;
    if (isReducedMotion() || typeof Element.prototype.animate !== 'function') return;

    var layer = document.querySelector('.click-sparkle-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'click-sparkle-layer';
      layer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(layer);
    }

    var GLYPHS = ['♪', '♫', '✦', '♡'];
    var COLORS = ['#E85440', '#54C7A2', '#F5B800', '#FF7CB6', '#9D82F7'];

    var glyph = document.createElement('span');
    glyph.className = 'click-glyph';
    glyph.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    glyph.style.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    var dx = Math.round((Math.random() - 0.5) * 26);
    var rot = Math.round((Math.random() - 0.5) * 26);
    layer.appendChild(glyph);

    glyph.animate(
      [
        { opacity: 1, transform: 'translate3d(' + (x - 8) + 'px, ' + (y - 12) + 'px, 0) scale(0.85) rotate(0deg)' },
        { opacity: 0, transform: 'translate3d(' + (x - 8 + dx) + 'px, ' + (y - 50) + 'px, 0) scale(1.1) rotate(' + rot + 'deg)' }
      ],
      { duration: 540, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    ).onfinish = function () { glyph.remove(); };

    for (var i = 0; i < 4; i++) {
      (function (idx) {
        var dot = document.createElement('span');
        dot.className = 'click-dot';
        dot.style.background = COLORS[(idx + Math.floor(Math.random() * COLORS.length)) % COLORS.length];
        var angle = (Math.PI * 2 * idx) / 4 + (Math.random() - 0.5) * 0.5;
        var dist = 18 + Math.random() * 12;
        var tx = Math.round(Math.cos(angle) * dist);
        var ty = Math.round(Math.sin(angle) * dist - 6);
        layer.appendChild(dot);

        dot.animate(
          [
            { opacity: 1, transform: 'translate3d(' + (x - 3) + 'px, ' + (y - 3) + 'px, 0) scale(1)' },
            { opacity: 0, transform: 'translate3d(' + (x - 3 + tx) + 'px, ' + (y - 3 + ty) + 'px, 0) scale(0.55)' }
          ],
          { duration: 380, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        ).onfinish = function () { dot.remove(); };
      })(i);
    }
  }

  /* ── Toast Helper ────────────────────────────────────────────────────── */
  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById('musico-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 2400);
  }

  /* ── Mascot SVG ("Mimi") ─────────────────────────────────────────────── */
  function mascotSvg(mood) {
    var eyes = '';
    var mouth = '';
    var extras = '';
    if (mood === 'sleepy') {
      eyes = '<path d="M35 53 Q40 57 45 53" fill="none" stroke="#1F1B24" stroke-width="2.6" stroke-linecap="round"/><path d="M55 53 Q60 57 65 53" fill="none" stroke="#1F1B24" stroke-width="2.6" stroke-linecap="round"/>';
      mouth = '<circle cx="50" cy="61" r="2.6" fill="#FF7866"/>';
      extras = '<text x="74" y="25" font-size="11" font-weight="800" fill="#BFA8FF" font-family="sans-serif">Zzz</text>';
    } else if (mood === 'lost') {
      eyes = '<circle cx="40" cy="52" r="3.4" fill="#1F1B24"/><circle cx="60" cy="52" r="3.4" fill="#1F1B24"/><path d="M35 46 L44 48 M65 46 L56 48" stroke="#1F1B24" stroke-width="2" stroke-linecap="round"/>';
      mouth = '<path d="M45 62 Q50 58 55 62" fill="none" stroke="#1F1B24" stroke-width="2.4" stroke-linecap="round"/>';
      extras = '<text x="77" y="26" font-size="13" font-weight="800" fill="#FF7866" font-family="sans-serif">?</text>';
    } else if (mood === 'jamming') {
      eyes = '<path d="M35 53 Q40 47 45 53" fill="none" stroke="#1F1B24" stroke-width="2.8" stroke-linecap="round"/><path d="M55 53 Q60 47 65 53" fill="none" stroke="#1F1B24" stroke-width="2.8" stroke-linecap="round"/>';
      mouth = '<path d="M44 59 Q50 66 56 59 Z" fill="#FF7866" stroke="#1F1B24" stroke-width="1.8"/>';
      extras = '<text x="76" y="22" font-size="13" font-weight="800" fill="#FF7866" font-family="sans-serif">♪</text><text x="15" y="24" font-size="11" font-weight="800" fill="#73E3BE" font-family="sans-serif">✦</text>';
    } else {
      eyes =
        '<g data-mimi-pupils>' +
        '<circle cx="40" cy="52" r="3.6" fill="#1F1B24"/><circle cx="60" cy="52" r="3.6" fill="#1F1B24"/>' +
        '<circle cx="41.2" cy="50.7" r="1.2" fill="#FFF"/><circle cx="61.2" cy="50.7" r="1.2" fill="#FFF"/>' +
        '</g>';
      mouth = '<path d="M45 59 Q50 64 55 59" fill="none" stroke="#1F1B24" stroke-width="2.4" stroke-linecap="round"/>';
    }

    return (
      '<svg viewBox="0 0 100 100" width="88" height="88" aria-hidden="true">' +
      '<path d="M22 52 C22 25 78 25 78 52" fill="none" stroke="#1F1B24" stroke-width="5" stroke-linecap="round"/>' +
      '<rect x="14" y="44" width="12" height="22" rx="6" fill="#FF8A7A" stroke="#1F1B24" stroke-width="2.5"/>' +
      '<rect x="74" y="44" width="12" height="22" rx="6" fill="#6ED6B5" stroke="#1F1B24" stroke-width="2.5"/>' +
      '<circle cx="50" cy="55" r="26" fill="#FFFDF7" stroke="#1F1B24" stroke-width="2.8"/>' +
      '<ellipse cx="34" cy="59" rx="4.2" ry="2.6" fill="#FFAAD0" opacity="0.85"/>' +
      '<ellipse cx="66" cy="59" rx="4.2" ry="2.6" fill="#FFAAD0" opacity="0.85"/>' +
      eyes + mouth +
      '<path d="M50 29 V17 L59 14" fill="none" stroke="#1F1B24" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="50" cy="17" r="3.5" fill="#FFE066" stroke="#1F1B24" stroke-width="2"/>' +
      extras +
      '</svg>'
    );
  }

  function initFloatingBackground() {
    if (document.querySelector('.floating-bg')) return;
    var layer = document.createElement('div');
    layer.className = 'floating-bg';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML =
      '<div class="bg-mesh">' +
      '<div class="color-block color-block--1"></div>' +
      '<div class="color-block color-block--2"></div>' +
      '<div class="color-block color-block--3"></div>' +
      '<div class="color-block color-block--4"></div>' +
      '<div class="color-block color-block--5"></div>' +
      '</div>';
    document.body.insertBefore(layer, document.body.firstChild);
  }

  function updateMascots(moodOverride) {
    var dark = document.documentElement.dataset.theme === 'dark';
    document.querySelectorAll('[data-mascot]').forEach(function (slot) {
      var baseMood = slot.getAttribute('data-mascot') || 'happy';
      var mood = moodOverride || (baseMood === 'lost' ? 'lost' : dark ? 'sleepy' : 'jamming');
      slot.classList.toggle('is-jamming', mood === 'jamming' && !dark);
      var existingSvg = slot.querySelector('svg');
      var tmp = document.createElement('div');
      tmp.innerHTML = mascotSvg(mood);
      var nextSvg = tmp.firstChild;
      if (existingSvg) slot.replaceChild(nextSvg, existingSvg);
      else slot.insertBefore(nextSvg, slot.firstChild);
    });
  }

  function initMascots() {
    updateMascots();
    document.querySelectorAll('[data-mascot]').forEach(function (slot) {
      slot.addEventListener('click', function (e) {
        var bubble = slot.querySelector('.mascot-bubble');
        var pick = KAOMOJI_POOL[Math.floor(Math.random() * KAOMOJI_POOL.length)];
        if (bubble) {
          bubble.textContent = pick;
          if (!isReducedMotion() && typeof bubble.animate === 'function') {
            bubble.animate(
              [
                { opacity: 0.7, transform: 'scale(0.9)' },
                { opacity: 1, transform: 'scale(1)' }
              ],
              { duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
            );
          }
        }
        var rect = slot.getBoundingClientRect();
        burstSparklesAt(e.clientX || rect.left + rect.width / 2, e.clientY || rect.top + rect.height / 2);
        showToast(t('toast.mimi', 'Mimi says {k}').replace('{k}', pick));
      });
    });

    // Subtle pointer eye-tracking on fine pointers
    if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !isReducedMotion()) {
      var targetX = 0;
      var targetY = 0;
      var curX = 0;
      var curY = 0;
      window.addEventListener('pointermove', function (e) {
        var slot = document.querySelector('[data-mascot]');
        if (!slot) return;
        var r = slot.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width * 0.5)) / 280;
        var dy = (e.clientY - (r.top + r.height * 0.5)) / 280;
        targetX = Math.max(-3.2, Math.min(3.2, dx * 3.2));
        targetY = Math.max(-2.2, Math.min(2.2, dy * 2.2));
      }, { passive: true });
      var tickEyes = function () {
        curX += (targetX - curX) * 0.18;
        curY += (targetY - curY) * 0.18;
        document.querySelectorAll('[data-mimi-pupils]').forEach(function (g) {
          g.setAttribute('transform', 'translate(' + curX.toFixed(2) + ' ' + curY.toFixed(2) + ')');
        });
        requestAnimationFrame(tickEyes);
      };
      requestAnimationFrame(tickEyes);
    }
  }

  /* ── Theme Toggle (Night Shift) ──────────────────────────────────────── */
  var themeChangeCallbacks = [];
  function onThemeChange(fn) {
    if (typeof fn === 'function') themeChangeCallbacks.push(fn);
  }

  function applyTheme(theme, persist) {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    if (persist !== false) {
      localStorage.setItem('musico-theme', theme);
    }
    var btn = document.getElementById('theme-toggle');
    if (btn) btn.setAttribute('aria-pressed', String(theme === 'dark'));
    var stage = document.querySelector('.cassette-shell.playing');
    updateMascots(stage ? 'jamming' : null);
    themeChangeCallbacks.forEach(function (fn) {
      try { fn(theme); } catch (e) {}
    });
  }

  function initTheme() {
    var saved = localStorage.getItem('musico-theme');
    var sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (sysDark ? 'dark' : 'light'), false);
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        var notify = function () {
          showToast(
            next === 'dark'
              ? t('toast.nightOn', 'Night Shift on (-.-)Zzz')
              : t('toast.dayOn', 'Daylight zine mode (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧')
          );
        };
        if (typeof document.startViewTransition !== 'function' || isReducedMotion()) {
          applyTheme(next, true);
          notify();
          return;
        }
        var rect = btn.getBoundingClientRect();
        var x = rect.left + rect.width / 2;
        var y = rect.top + rect.height / 2;
        var endRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y)
        );
        document.documentElement.classList.add('theme-transitioning');
        var transition = document.startViewTransition(function () {
          applyTheme(next, true);
        });
        transition.ready.then(function () {
          document.documentElement.animate(
            {
              clipPath: [
                'circle(0px at ' + x + 'px ' + y + 'px)',
                'circle(' + endRadius + 'px at ' + x + 'px ' + y + 'px)'
              ]
            },
            {
              duration: 400,
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              pseudoElement: '::view-transition-new(root)'
            }
          );
        }).catch(function () {});
        transition.finished.finally(function () {
          document.documentElement.classList.remove('theme-transitioning');
          notify();
        });
      });
    }
  }

  /* ── 4-Language i18n Loader ──────────────────────────────────────────── */
  var currentLang = 'en';
  var origTitle = '';
  var langChangeCallbacks = [];

  function t(key, fallback) {
    var pack = window.MUSICO_I18N && window.MUSICO_I18N[currentLang];
    if (pack && Object.prototype.hasOwnProperty.call(pack, key) && pack[key] != null) {
      return pack[key];
    }
    var enPack = window.MUSICO_I18N && window.MUSICO_I18N.en;
    if (enPack && Object.prototype.hasOwnProperty.call(enPack, key) && enPack[key] != null) {
      return enPack[key];
    }
    return fallback !== undefined ? fallback : key;
  }

  function onLangChange(fn) {
    if (typeof fn === 'function') langChangeCallbacks.push(fn);
  }

  function saveOriginals() {
    if (!origTitle) origTitle = document.title;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      if (!el.hasAttribute('data-i18n-en')) el.setAttribute('data-i18n-en', el.textContent);
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      if (!el.hasAttribute('data-i18n-html-en')) el.setAttribute('data-i18n-html-en', el.innerHTML);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      if (!el.hasAttribute('data-i18n-ph-en')) el.setAttribute('data-i18n-ph-en', el.getAttribute('placeholder') || '');
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      if (!el.hasAttribute('data-i18n-aria-en')) el.setAttribute('data-i18n-aria-en', el.getAttribute('aria-label') || '');
    });
    document.querySelectorAll('[data-i18n-title-attr]').forEach(function (el) {
      if (!el.hasAttribute('data-i18n-title-en')) el.setAttribute('data-i18n-title-en', el.getAttribute('title') || '');
    });
  }

  function applyPack(lang, dict) {
    document.documentElement.lang = lang === 'ja' ? 'ja' : lang;
    var titleMeta = document.querySelector('meta[name="i18n-title"]');
    if (titleMeta) {
      var tKey = titleMeta.getAttribute('content');
      document.title = (dict && dict[tKey]) || origTitle;
    }
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var fallback = el.getAttribute('data-i18n-en') || el.textContent;
      el.textContent = (dict && dict[key]) || fallback;
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      var fallback = el.getAttribute('data-i18n-html-en') || el.innerHTML;
      el.innerHTML = (dict && dict[key]) || fallback;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-placeholder');
      var fallback = el.getAttribute('data-i18n-ph-en') || '';
      el.setAttribute('placeholder', (dict && dict[key]) || fallback);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-aria');
      var fallback = el.getAttribute('data-i18n-aria-en') || '';
      el.setAttribute('aria-label', (dict && dict[key]) || fallback);
    });
    document.querySelectorAll('[data-i18n-title-attr]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-title-attr');
      var fallback = el.getAttribute('data-i18n-title-en') || '';
      el.setAttribute('title', (dict && dict[key]) || fallback);
    });

    document.querySelectorAll('a[data-internal-link]').forEach(function (a) {
      var raw = a.getAttribute('data-href-base') || a.getAttribute('href');
      a.setAttribute('data-href-base', raw);
      var parts = raw.split('#');
      var path = parts[0];
      var hash = parts[1] ? '#' + parts[1] : '';
      a.setAttribute('href', lang === 'en' ? path + hash : path + '?lang=' + lang + hash);
    });

    langChangeCallbacks.forEach(function (fn) {
      try { fn(lang); } catch (e) {}
    });
  }

  function setLanguage(lang) {
    if (['en', 'zh', 'ja', 'fr'].indexOf(lang) === -1) lang = 'en';
    currentLang = lang;
    localStorage.setItem('musico-lang', lang);
    var LABELS = { en: 'EN', zh: '简体中文', ja: '日本語', fr: 'Français' };
    var langLabel = document.getElementById('lang-label');
    if (langLabel) langLabel.textContent = LABELS[lang] || 'EN';
    document.querySelectorAll('#lang-menu [data-lang-val]').forEach(function (opt) {
      opt.setAttribute('aria-selected', String(opt.getAttribute('data-lang-val') === lang));
    });

    if (lang === 'en') {
      applyPack('en', null);
      return;
    }
    if (window.MUSICO_I18N[lang]) {
      applyPack(lang, window.MUSICO_I18N[lang]);
      return;
    }
    var cacheKey = 'musico-i18n:' + ASSET_V + ':' + lang;
    try {
      var cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        window.MUSICO_I18N[lang] = JSON.parse(cachedRaw);
        applyPack(lang, window.MUSICO_I18N[lang]);
        return;
      }
    } catch (e) {}
    var script = document.createElement('script');
    script.src = BASE + 'assets/i18n/' + lang + '.js?v=' + ASSET_V;
    script.onload = function () {
      try {
        if (window.MUSICO_I18N[lang]) {
          sessionStorage.setItem(cacheKey, JSON.stringify(window.MUSICO_I18N[lang]));
        }
      } catch (e) {}
      if (currentLang === lang) {
        applyPack(lang, window.MUSICO_I18N[lang] || {});
      }
    };
    script.onerror = function () {
      showToast('Language pack unavailable; showing English.');
      currentLang = 'en';
      if (langLabel) langLabel.textContent = 'EN';
      applyPack('en', null);
    };
    document.head.appendChild(script);
  }

  function initI18n() {
    saveOriginals();
    var params = new URLSearchParams(location.search);
    var qLang = params.get('lang');
    if (qLang === 'jp') qLang = 'ja';
    var saved = localStorage.getItem('musico-lang');
    var initial = qLang || saved || 'en';
    var langBtn = document.getElementById('lang-btn');
    var langMenu = document.getElementById('lang-menu');
    if (langBtn && langMenu) {
      var closeMenu = function () {
        langMenu.hidden = true;
        langBtn.setAttribute('aria-expanded', 'false');
      };
      langBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var nextOpen = langMenu.hidden;
        langMenu.hidden = !nextOpen;
        langBtn.setAttribute('aria-expanded', String(nextOpen));
      });
      langMenu.querySelectorAll('[data-lang-val]').forEach(function (opt) {
        opt.addEventListener('click', function () {
          var nextLang = opt.getAttribute('data-lang-val');
          closeMenu();
          setLanguage(nextLang);
          try {
            var u = new URL(location.href);
            if (nextLang === 'en') u.searchParams.delete('lang');
            else u.searchParams.set('lang', nextLang);
            history.replaceState(null, '', u.toString());
          } catch (err) {}
        });
      });
      document.addEventListener('click', function (e) {
        if (!langMenu.hidden && !langMenu.contains(e.target) && !langBtn.contains(e.target)) {
          closeMenu();
        }
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !langMenu.hidden) closeMenu();
      });
    }
    setLanguage(initial);
  }

  /* ── Copy Buttons ────────────────────────────────────────────────────── */
  function copyText(text, btn) {
    if (!text) return;
    var done = function () {
      showToast(t('toast.copied', 'Copied! (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧'));
      if (btn) {
        var prev = btn.textContent;
        var key = btn.getAttribute('data-i18n');
        btn.textContent = t('btn.copied', 'Copied! ♪');
        setTimeout(function () {
          btn.textContent = key ? t(key, prev) : prev;
        }, 1600);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    var ok = false;
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    if (ok) cb();
    else showToast(t('toast.copyFail', 'Copy blocked by browser — select text manually.'));
  }

  function initCopyButtons() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-copy-target],[data-copy-text]');
      if (!btn) return;
      var text = btn.getAttribute('data-copy-text');
      if (!text) {
        var target = document.querySelector(btn.getAttribute('data-copy-target'));
        if (target) text = target.textContent;
      }
      copyText(text, btn);
    });
  }

  /* ── Cassette Mini-Player + Real Web Audio 10-Band Synth & SVG EQ Curve ─ */
  function initCassettePlayer() {
    var root = document.getElementById('cassette-player');
    if (!root) return;

    var TRACKS = [
      {
        titleKey: 'cassette.t1.title',
        titleFallback: '01 · Rainy Folder Waltz (FLAC 24-bit)',
        duration: 184,
        tempoMs: 540,
        transpose: 0,
        lyrics: [
          { t: 0,   key: 'cassette.t1.l1', fallback: '[00:00] Mounted ~/Music/RainyAfternoon · hierarchy intact' },
          { t: 45,  key: 'cassette.t1.l2', fallback: '[00:45] Imported .lrc matched locally (zero web lookups!)' },
          { t: 92,  key: 'cassette.t1.l3', fallback: '[01:32] Multi-Queue #2 holds your midnight queue safely' },
          { t: 138, key: 'cassette.t1.l4', fallback: '[02:18] Native AVAudioEngine / Media3 / NAudio pipeline ♪' }
        ]
      },
      {
        titleKey: 'cassette.t2.title',
        titleFallback: "02 · Aria's Cozy Hangout (ALAC)",
        duration: 210,
        tempoMs: 490,
        transpose: 2,
        lyrics: [
          { t: 0,   key: 'cassette.t2.l1', fallback: '[00:00] Open Musico and pick up right where yesterday left off' },
          { t: 52,  key: 'cassette.t2.l2', fallback: '[00:52] Google Drive & JS extensions inside Folders' },
          { t: 108, key: 'cassette.t2.l3', fallback: '[01:48] Save to Local Folder creates .musico-cloud.json' },
          { t: 160, key: 'cassette.t2.l4', fallback: '[02:40] Cozy tribute to Musicolet & YRRLYB/Aria (・ω・)ﾉ' }
        ]
      },
      {
        titleKey: 'cassette.t3.title',
        titleFallback: '03 · Extension Tape Mix (.musicoext)',
        duration: 162,
        tempoMs: 440,
        transpose: -3,
        lyrics: [
          { t: 0,   key: 'cassette.t3.l1', fallback: '[00:00] One CommonJS script on JavaScriptCore, QuickJS & Jint' },
          { t: 40,  key: 'cassette.t3.l2', fallback: '[00:40] Strict permissions.hosts allowlist checked per hop' },
          { t: 86,  key: 'cassette.t3.l3', fallback: '[01:26] Ephemeral Search (<Ext>) stays out of Library & Stats' },
          { t: 125, key: 'cassette.t3.l4', fallback: '[02:05] 10-Band ISO EQ tuned just right (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧' }
        ]
      }
    ];

    function midiHz(m) {
      return 440 * Math.pow(2, (m - 69) / 12);
    }

    var SONG_STEPS = [
      { part: 'Part A · Felt Motif', bass: 53, chord: [60, 64, 69], melody: 72 },
      { part: 'Part A · Felt Motif', melody: 76 },
      null,
      { part: 'Part A · Felt Motif', melody: 77 },
      { part: 'Part A · Felt Motif', bass: 52, chord: [60, 64, 67], melody: 79 },
      null,
      { part: 'Part A · Felt Motif', melody: 76 },
      null,
      { part: 'Part A · Felt Motif', bass: 50, chord: [57, 60, 64, 69], melody: 74 },
      null,
      { part: 'Part A · Felt Motif', melody: 72 },
      { part: 'Part A · Felt Motif', melody: 74 },
      { part: 'Part A · Felt Motif', bass: 46, chord: [58, 62, 65, 69], melody: 72 },
      null,
      { part: 'Part A · Felt Motif', melody: 69 },
      null,

      { part: 'Part B · Warm Chords', bass: 53, pad: [53, 60, 64, 69], chord: [60, 65, 69], melody: 77, chime: 84 },
      { part: 'Part B · Warm Chords', melody: 79 },
      { part: 'Part B · Warm Chords', melody: 81 },
      null,
      { part: 'Part B · Warm Chords', bass: 45, pad: [57, 60, 64, 67], chord: [57, 64, 67], melody: 79 },
      { part: 'Part B · Warm Chords', melody: 76 },
      null,
      { part: 'Part B · Warm Chords', melody: 74 },
      { part: 'Part B · Warm Chords', bass: 46, pad: [58, 62, 65, 69], chord: [58, 65, 69], melody: 72, chime: 86 },
      null,
      { part: 'Part B · Warm Chords', melody: 74 },
      { part: 'Part B · Warm Chords', melody: 76 },
      { part: 'Part B · Warm Chords', bass: 48, pad: [60, 64, 67, 69], chord: [60, 64, 67], melody: 79 },
      null,
      { part: 'Part B · Warm Chords', melody: 76 },
      null,

      { part: 'Part C · Harmonic Lift', bass: 43, pad: [55, 62, 65, 69], chord: [58, 62, 69], melody: 81, chime: 89 },
      { part: 'Part C · Harmonic Lift', melody: 79 },
      { part: 'Part C · Harmonic Lift', melody: 77 },
      { part: 'Part C · Harmonic Lift', melody: 74 },
      { part: 'Part C · Harmonic Lift', bass: 48, chord: [60, 65, 67, 70], melody: 76 },
      null,
      { part: 'Part C · Harmonic Lift', melody: 79, chime: 88 },
      null,
      { part: 'Part C · Harmonic Lift', bass: 50, pad: [57, 60, 64, 69], chord: [62, 64, 69], melody: 81 },
      null,
      { part: 'Part C · Harmonic Lift', melody: 84 },
      { part: 'Part C · Harmonic Lift', melody: 81 },
      { part: 'Part C · Harmonic Lift', bass: 46, pad: [58, 62, 65, 69], melody: 79 },
      null,
      { part: 'Part C · Harmonic Lift', bass: 48, melody: 76 },
      null,

      { part: 'Part D · Quiet Resolve', bass: 50, chord: [57, 60, 64], melody: 74, chime: 84 },
      null,
      { part: 'Part D · Quiet Resolve', melody: 72 },
      null,
      { part: 'Part D · Quiet Resolve', bass: 46, chord: [58, 62, 69], melody: 69 },
      null,
      { part: 'Part D · Quiet Resolve', melody: 72, chime: 81 },
      null,
      { part: 'Part D · Quiet Resolve', bass: 53, pad: [53, 60, 64, 69], chord: [60, 64, 67, 69], melody: 76 },
      null,
      { part: 'Part D · Quiet Resolve', melody: 72 },
      null,
      { part: 'Part D · Quiet Resolve', chord: [60, 64, 69], melody: 69 },
      null,
      null,
      null
    ];

    var PRESET_KEYS = {
      'Flat':         'eq.preset.flat',
      'Bass Boost':   'eq.preset.bass',
      'Treble Boost': 'eq.preset.treble',
      'Rock':         'eq.preset.rock',
      'Pop':          'eq.preset.pop',
      'Jazz':         'eq.preset.jazz',
      'Classical':    'eq.preset.classical',
      'Vocal':        'eq.preset.vocal',
      'Custom':       'eq.preset.custom'
    };

    var PRESETS = {
      'Flat':          [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      'Bass Boost':    [6, 5, 4, 2, 1, 0, 0, 0, 0, 0],
      'Treble Boost':  [0, 0, 0, 0, 0, 1, 2, 4, 5, 6],
      'Rock':          [5, 4, 2, -1, -2, -1, 2, 4, 5, 5],
      'Pop':           [-1, 2, 4, 4, 2, -1, -1, 1, 2, 3],
      'Jazz':          [3, 2, 1, 2, -1, -1, 0, 2, 3, 4],
      'Classical':     [4, 3, 2, 1, -1, -1, 0, 2, 3, 4],
      'Vocal':         [-2, -2, -1, 2, 4, 4, 3, 1, 0, -1]
    };
    var PRIMARY_PRESETS = ['Flat', 'Bass Boost', 'Pop', 'Vocal'];

    var FREQS_HZ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
    var FREQS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];

    var shell = root.querySelector('.cassette-shell');
    var reels = root.querySelectorAll('.tape-reel');
    var songPartEl = root.querySelector('[data-song-part]');
    var titleEl = root.querySelector('[data-player-title]');
    var kaoEl = root.querySelector('[data-player-kaomoji]');
    var playBtn = root.querySelector('[data-player-toggle]');
    var audioBtn = root.querySelector('[data-audio-toggle]');
    var seekSlider = root.querySelector('[data-player-slider]');
    var curEl = root.querySelector('[data-player-cur]');
    var durEl = root.querySelector('[data-player-dur]');
    var lyricsBox = root.querySelector('[data-player-lyrics]');
    var barsBox = root.querySelector('[data-player-bars]');
    var slidersBox = root.querySelector('[data-eq-sliders]');
    var presetsBox = root.querySelector('[data-eq-presets]');
    var preampInput = root.querySelector('[data-eq-preamp]');
    var preampOut = root.querySelector('[data-eq-preamp-val]');
    var curveSvg = root.querySelector('[data-eq-curve]');
    var curveLabel = root.querySelector('[data-eq-curve-label]');
    var miniDock = document.getElementById('mini-dock');
    var dockToggle = document.querySelector('[data-dock-toggle]');
    var dockTitle = document.querySelector('[data-dock-title]');
    var dockSub = document.querySelector('[data-dock-sub]');
    var dockCounter = document.querySelector('[data-dock-counter]');

    var trackIdx = 0;
    var playing = false;
    var synthEnabled = true;
    var elapsed = 48;
    var clockTimer = null;
    var stepTimer = null;
    var rafId = null;
    var eqTweenId = 0;
    var noteStep = 16;
    var scrubAngleOffset = 0;
    var spinAngleOffset = 0;
    var lastSpinTs = performance.now();
    var showAllPresets = false;
    var bands = PRESETS['Pop'].slice();
    var customBands = bands.slice();
    var preamp = 2;
    var activePreset = 'Pop';

    // Web Audio API felt-piano + pad + echo tail + 10-band EQ graph (lazy initialized on user Play)
    var audioCtx = null;
    var eqNodes = [];
    var preampNode = null;
    var dryBus = null;
    var echoBus = null;
    var analyser = null;
    var freqData = null;

    function fmtTime(s) {
      var m = Math.floor(s / 60);
      var r = Math.floor(s % 60);
      return m + ':' + (r < 10 ? '0' : '') + r;
    }

    function stepToPart(idx) {
      for (var i = idx; i >= 0; i--) {
        if (SONG_STEPS[i] && SONG_STEPS[i].part) return SONG_STEPS[i].part;
      }
      return 'Part A · Felt Motif';
    }

    function ensureAudioGraph() {
      if (audioCtx || !synthEnabled) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
        preampNode = audioCtx.createGain();
        preampNode.gain.value = Math.pow(10, preamp / 20) * 0.28;

        eqNodes = FREQS_HZ.map(function (freq) {
          var f = audioCtx.createBiquadFilter();
          f.type = 'peaking';
          f.frequency.value = freq;
          f.Q.value = 1.35;
          return f;
        });

        var comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;

        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        freqData = new Uint8Array(analyser.frequencyBinCount);

        var prev = preampNode;
        eqNodes.forEach(function (node, i) {
          node.gain.value = bands[i];
          prev.connect(node);
          prev = node;
        });
        prev.connect(comp);
        comp.connect(analyser);
        analyser.connect(audioCtx.destination);

        dryBus = audioCtx.createGain();
        dryBus.gain.value = 1.0;
        dryBus.connect(preampNode);

        var delay = audioCtx.createDelay(1.0);
        delay.delayTime.value = 0.36;
        var tailFilter = audioCtx.createBiquadFilter();
        tailFilter.type = 'lowpass';
        tailFilter.frequency.value = 1250;
        var feedback = audioCtx.createGain();
        feedback.gain.value = 0.34;
        var wet = audioCtx.createGain();
        wet.gain.value = 0.28;

        echoBus = audioCtx.createGain();
        echoBus.connect(delay);
        delay.connect(tailFilter);
        tailFilter.connect(feedback);
        feedback.connect(delay);
        tailFilter.connect(wet);
        wet.connect(preampNode);
      } catch (e) {
        audioCtx = null;
      }
    }

    function syncAudioGains() {
      if (!audioCtx) return;
      try {
        var now = audioCtx.currentTime;
        if (preampNode) {
          preampNode.gain.setTargetAtTime(Math.pow(10, preamp / 20) * 0.28, now, 0.03);
        }
        eqNodes.forEach(function (node, i) {
          node.gain.setTargetAtTime(bands[i], now, 0.03);
        });
      } catch (e) {}
    }

    function triggerFeltNote(now, midi, peak, dur) {
      var hz = midiHz(midi);
      var lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1450, now);
      lp.frequency.exponentialRampToValueAtTime(500, now + dur);

      var env = audioCtx.createGain();
      env.gain.setValueAtTime(0.0008, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      var o1 = audioCtx.createOscillator();
      o1.type = 'sine';
      o1.frequency.setValueAtTime(hz, now);

      var o2 = audioCtx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(hz * 1.0012, now);
      var o2g = audioCtx.createGain();
      o2g.gain.value = 0.28;

      o1.connect(lp);
      o2.connect(o2g);
      o2g.connect(lp);
      lp.connect(env);
      env.connect(dryBus);
      env.connect(echoBus);

      o1.start(now);
      o2.start(now);
      o1.stop(now + dur + 0.04);
      o2.stop(now + dur + 0.04);
    }

    function triggerPadChord(now, notes, shift) {
      notes.forEach(function (midi) {
        var hz = midiHz(midi + shift);
        var env = audioCtx.createGain();
        env.gain.setValueAtTime(0.0005, now);
        env.gain.linearRampToValueAtTime(0.034, now + 0.65);
        env.gain.exponentialRampToValueAtTime(0.0008, now + 2.8);

        var o1 = audioCtx.createOscillator();
        o1.type = 'sine';
        o1.frequency.setValueAtTime(hz * 0.998, now);
        var o2 = audioCtx.createOscillator();
        o2.type = 'triangle';
        o2.frequency.setValueAtTime(hz * 1.002, now);
        var lp = audioCtx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 820;

        o1.connect(lp);
        o2.connect(lp);
        lp.connect(env);
        env.connect(dryBus);
        env.connect(echoBus);
        o1.start(now);
        o2.start(now);
        o1.stop(now + 2.9);
        o2.stop(now + 2.9);
      });
    }

    function triggerChime(now, midi) {
      var env = audioCtx.createGain();
      env.gain.setValueAtTime(0.0005, now);
      env.gain.linearRampToValueAtTime(0.03, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0005, now + 1.45);
      var osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiHz(midi), now);
      osc.connect(env);
      env.connect(echoBus);
      osc.start(now);
      osc.stop(now + 1.5);
    }

    function triggerSynthNote() {
      var tr = TRACKS[trackIdx];
      var step = SONG_STEPS[noteStep];
      if (songPartEl) songPartEl.textContent = stepToPart(noteStep);
      noteStep = (noteStep + 1) % SONG_STEPS.length;
      if (!playing || !synthEnabled || !audioCtx || audioCtx.state !== 'running' || !step) return;
      try {
        var now = audioCtx.currentTime;
        var shift = tr.transpose || 0;
        if (step.bass) triggerFeltNote(now, step.bass + shift, 0.14, 2.2);
        if (step.chord) {
          step.chord.forEach(function (n, idx) {
            triggerFeltNote(now + idx * 0.024, n + shift, 0.068, 1.8);
          });
        }
        if (step.melody) triggerFeltNote(now + 0.012, step.melody + shift, 0.125, 1.9);
        if (step.pad) triggerPadChord(now, step.pad, shift);
        if (step.chime) triggerChime(now + 0.09, step.chime + shift);
      } catch (e) {}
    }

    // Build 10 visual spectrum bars
    barsBox.innerHTML = '';
    for (var b = 0; b < 10; b++) {
      var bar = document.createElement('span');
      bar.className = 'tape-bar';
      barsBox.appendChild(bar);
    }

    function paintBars() {
      var nodes = barsBox.querySelectorAll('.tape-bar');
      if (playing && synthEnabled && analyser && freqData && audioCtx && audioCtx.state === 'running') {
        analyser.getByteFrequencyData(freqData);
        nodes.forEach(function (bar, i) {
          var val = freqData[Math.min(freqData.length - 1, i * 2 + 1)] || 0;
          var h = Math.max(6, Math.min(34, Math.round(6 + (val / 255) * 28)));
          bar.style.height = h + 'px';
        });
      } else {
        nodes.forEach(function (bar, i) {
          var base = 10 + (bands[i] + 12) * 0.65 + preamp * 0.35;
          var jitter = playing ? (Math.sin(Date.now() / 160 + i * 0.9) + 1) * 7 : 0;
          var h = Math.max(6, Math.min(34, Math.round(base + jitter)));
          bar.style.height = h + 'px';
        });
      }
    }

    function renderEqCurve() {
      if (!curveSvg) return;
      var W = 360;
      var H = 72;
      var padX = 14;
      var midY = H / 2;
      var pts = bands.map(function (db, idx) {
        var x = padX + (idx / (bands.length - 1)) * (W - padX * 2);
        var eff = Math.max(-14, Math.min(14, db + preamp * 0.25));
        var y = midY - (eff / 14) * (midY - 8);
        return [x, y];
      });

      var d = 'M ' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
      for (var i = 0; i < pts.length - 1; i++) {
        var xc = ((pts[i][0] + pts[i + 1][0]) / 2).toFixed(1);
        var yc = ((pts[i][1] + pts[i + 1][1]) / 2).toFixed(1);
        d += ' Q ' + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1) + ', ' + xc + ' ' + yc;
      }
      var last = pts[pts.length - 1];
      d += ' T ' + last[0].toFixed(1) + ' ' + last[1].toFixed(1);

      var area = d + ' L ' + last[0].toFixed(1) + ' ' + H + ' L ' + pts[0][0].toFixed(1) + ' ' + H + ' Z';
      var dots = pts.map(function (p) {
        return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3" fill="#FF8A7A" stroke="#1F1B24" stroke-width="1.4"/>';
      }).join('');

      curveSvg.innerHTML =
        '<defs><linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#FF8A7A" stop-opacity="0.42"/>' +
        '<stop offset="100%" stop-color="#6ED6B5" stop-opacity="0.06"/>' +
        '</linearGradient></defs>' +
        '<line x1="0" y1="' + midY + '" x2="' + W + '" y2="' + midY + '" stroke="currentColor" stroke-opacity="0.2" stroke-dasharray="4 4"/>' +
        '<path d="' + area + '" fill="url(#eqGrad)"/>' +
        '<path d="' + d + '" fill="none" stroke="#E85440" stroke-width="2.5" stroke-linecap="round"/>' +
        dots;

      if (curveLabel) {
        var presetDisplay = t(PRESET_KEYS[activePreset], activePreset);
        curveLabel.textContent = presetDisplay + ' · ' + (preamp > 0 ? '+' : '') + preamp + ' dB';
      }
    }

    // Build 10 EQ vertical sliders
    slidersBox.innerHTML = '';
    FREQS.forEach(function (freq, idx) {
      var wrap = document.createElement('div');
      wrap.className = 'eq-band';
      var db = document.createElement('span');
      db.className = 'eq-db';
      db.textContent = (bands[idx] > 0 ? '+' : '') + bands[idx];
      var input = document.createElement('input');
      input.type = 'range';
      input.min = '-12';
      input.max = '12';
      input.step = '1';
      input.value = String(bands[idx]);
      input.className = 'eq-range';
      input.setAttribute('aria-label', freq + ' Hz gain');
      input.addEventListener('input', function () {
        if (eqTweenId) { cancelAnimationFrame(eqTweenId); eqTweenId = 0; }
        bands[idx] = Number(input.value);
        customBands = bands.slice();
        db.textContent = (bands[idx] > 0 ? '+' : '') + bands[idx];
        markPreset('Custom');
        syncAudioGains();
        renderEqCurve();
        paintBars();
      });
      var label = document.createElement('span');
      label.className = 'eq-freq';
      label.textContent = freq;
      wrap.appendChild(db);
      wrap.appendChild(input);
      wrap.appendChild(label);
      slidersBox.appendChild(wrap);
    });

    function morphEqTo(target) {
      if (eqTweenId) { cancelAnimationFrame(eqTweenId); eqTweenId = 0; }
      if (isReducedMotion()) {
        bands = target.slice();
        syncSliders();
        syncAudioGains();
        renderEqCurve();
        paintBars();
        return;
      }
      var start = bands.slice();
      var t0 = performance.now();
      var dur = 220;
      function frame(now) {
        var raw = Math.min(1, (now - t0) / dur);
        var eased = 1 - Math.pow(1 - raw, 3);
        for (var i = 0; i < 10; i++) {
          bands[i] = start[i] + (target[i] - start[i]) * eased;
        }
        syncSliders();
        syncAudioGains();
        renderEqCurve();
        paintBars();
        if (raw < 1) eqTweenId = requestAnimationFrame(frame);
        else {
          bands = target.slice();
          syncSliders();
          renderEqCurve();
          eqTweenId = 0;
        }
      }
      eqTweenId = requestAnimationFrame(frame);
    }

    function syncSliders() {
      var inputs = slidersBox.querySelectorAll('.eq-range');
      var dbs = slidersBox.querySelectorAll('.eq-db');
      bands.forEach(function (val, idx) {
        var rounded = Math.round(val);
        if (inputs[idx]) inputs[idx].value = String(rounded);
        if (dbs[idx]) dbs[idx].textContent = (rounded > 0 ? '+' : '') + rounded;
      });
    }

    function markPreset(name) {
      activePreset = name;
      presetsBox.querySelectorAll('button[data-preset]').forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.dataset.preset === name));
      });
    }

    function renderPresets() {
      presetsBox.innerHTML = '';
      var visibleNames = showAllPresets
        ? Object.keys(PRESETS).concat(['Custom'])
        : PRIMARY_PRESETS.concat(['Custom']);
      if (!showAllPresets && visibleNames.indexOf(activePreset) === -1) {
        visibleNames.splice(visibleNames.length - 1, 0, activePreset);
      }

      visibleNames.forEach(function (name) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'eq-preset-btn';
        btn.dataset.preset = name;
        btn.textContent = t(PRESET_KEYS[name], name);
        btn.setAttribute('aria-pressed', String(name === activePreset));
        btn.addEventListener('click', function () {
          var target = PRESETS[name] ? PRESETS[name].slice() : (name === 'Custom' ? customBands.slice() : bands.slice());
          markPreset(name);
          morphEqTo(target);
        });
        presetsBox.appendChild(btn);
      });

      var moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'eq-preset-btn';
      moreBtn.setAttribute('aria-expanded', String(showAllPresets));
      moreBtn.textContent = showAllPresets ? t('eq.less', 'Less') : t('eq.more', '+4 More');
      moreBtn.addEventListener('click', function () {
        showAllPresets = !showAllPresets;
        renderPresets();
      });
      presetsBox.appendChild(moreBtn);
    }

    if (preampInput && preampOut) {
      preampInput.addEventListener('input', function () {
        preamp = Number(preampInput.value);
        preampOut.textContent = (preamp > 0 ? '+' : '') + preamp + ' dB';
        syncAudioGains();
        renderEqCurve();
        paintBars();
      });
    }

    function buildLyricsButtons() {
      var tr = TRACKS[trackIdx];
      lyricsBox.innerHTML = '';
      tr.lyrics.forEach(function (line, i) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lyric-line';
        btn.textContent = t(line.key, line.fallback);
        btn.addEventListener('click', function () {
          elapsed = line.t;
          syncTrackProgress();
        });
        lyricsBox.appendChild(btn);
      });
    }

    function applyReelRotation() {
      if (isReducedMotion()) return;
      var deg = (window.scrollY * 0.4 + scrubAngleOffset + spinAngleOffset) % 360;
      reels.forEach(function (r) {
        r.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)';
      });
    }

    function syncTrackProgress() {
      var tr = TRACKS[trackIdx];
      titleEl.textContent = t(tr.titleKey, tr.titleFallback);
      durEl.textContent = fmtTime(tr.duration);
      curEl.textContent = fmtTime(elapsed);
      var pct = ((elapsed / tr.duration) * 100).toFixed(1) + '%';
      if (seekSlider) {
        seekSlider.max = String(tr.duration);
        seekSlider.value = String(elapsed);
        seekSlider.style.setProperty('--seek-pct', pct);
      }

      noteStep = Math.floor((elapsed / tr.duration) * SONG_STEPS.length) % SONG_STEPS.length;
      if (songPartEl) songPartEl.textContent = stepToPart(noteStep);

      if (dockTitle) dockTitle.textContent = t(tr.titleKey, tr.titleFallback);
      if (dockSub) dockSub.textContent = fmtTime(elapsed) + ' · ' + stepToPart(noteStep).split('·')[1].trim();

      var activeIdx = 0;
      tr.lyrics.forEach(function (line, i) {
        if (elapsed >= line.t) activeIdx = i;
      });
      lyricsBox.querySelectorAll('.lyric-line').forEach(function (btn, i) {
        btn.classList.toggle('active', i === activeIdx);
      });

      root.querySelectorAll('.track-tab').forEach(function (tab, i) {
        tab.setAttribute('aria-pressed', String(i === trackIdx));
      });
    }

    root.querySelectorAll('.track-tab').forEach(function (tab, idx) {
      tab.addEventListener('click', function () {
        trackIdx = idx;
        elapsed = 0;
        noteStep = 0;
        buildLyricsButtons();
        syncTrackProgress();
        animateSwap(lyricsBox);
        if (playing && synthEnabled) {
          clearInterval(stepTimer);
          triggerSynthNote();
          stepTimer = setInterval(triggerSynthNote, TRACKS[trackIdx].tempoMs);
        }
      });
    });

    function runMeterLoop(now) {
      if (!playing) return;
      var ts = now || performance.now();
      var dt = Math.min(50, ts - lastSpinTs);
      lastSpinTs = ts;
      spinAngleOffset = (spinAngleOffset + dt * 0.14) % 36000;
      applyReelRotation();
      paintBars();
      rafId = requestAnimationFrame(runMeterLoop);
    }

    function setPlaying(next) {
      playing = next;
      shell.classList.toggle('playing', playing);
      document.body.classList.toggle('is-tape-playing', playing);
      playBtn.textContent = playing ? '❚❚' : '▶';
      playBtn.setAttribute('aria-label', playing ? t('cassette.pauseAria', 'Pause demo tape') : t('cassette.playAria', 'Play demo tape'));
      if (dockToggle) {
        dockToggle.textContent = playing ? '❚❚' : '▶';
        dockToggle.setAttribute('aria-pressed', String(playing));
      }
      kaoEl.textContent = playing ? '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧' : '♪(´▽｀)';
      updateMascots(playing ? 'jamming' : null);

      clearInterval(clockTimer);
      clearInterval(stepTimer);
      cancelAnimationFrame(rafId);

      if (playing) {
        lastSpinTs = performance.now();
        if (synthEnabled) {
          ensureAudioGraph();
          if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume().catch(function () {});
          }
          triggerSynthNote();
          stepTimer = setInterval(triggerSynthNote, TRACKS[trackIdx].tempoMs);
        }
        clockTimer = setInterval(function () {
          var dur = TRACKS[trackIdx].duration;
          elapsed = elapsed + 1 >= dur ? 0 : elapsed + 1;
          syncTrackProgress();
        }, 1000);
        runMeterLoop(lastSpinTs);
      } else {
        if (audioCtx && audioCtx.state === 'running') {
          audioCtx.suspend().catch(function () {});
        }
        paintBars();
      }
    }

    playBtn.addEventListener('click', function (e) {
      var rect = playBtn.getBoundingClientRect();
      burstSparklesAt(e.clientX || rect.left + rect.width / 2, e.clientY || rect.top + rect.height / 2);
      setPlaying(!playing);
    });

    if (dockToggle) {
      dockToggle.addEventListener('click', function (e) {
        var rect = dockToggle.getBoundingClientRect();
        burstSparklesAt(e.clientX || rect.left + rect.width / 2, e.clientY || rect.top + rect.height / 2);
        setPlaying(!playing);
      });
    }

    // Hover-on-tape wheel scrubber!
    if (shell) {
      shell.addEventListener('pointerenter', function () { shell.classList.add('is-hover-scrub'); });
      shell.addEventListener('pointerleave', function () { shell.classList.remove('is-hover-scrub'); });
      shell.addEventListener('wheel', function (e) {
        if (!e.deltaY && !e.deltaX) return;
        e.preventDefault();
        var dur = TRACKS[trackIdx].duration;
        var raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        var clamped = Math.max(-60, Math.min(60, raw));
        elapsed = Math.max(0, Math.min(dur, elapsed + clamped * 0.085));
        scrubAngleOffset += clamped * 1.4;
        syncTrackProgress();
        applyReelRotation();
      }, { passive: false });
    }

    function syncDockAndReels() {
      applyReelRotation();
      if (miniDock) {
        var rect = root.getBoundingClientRect();
        miniDock.classList.toggle('is-shown', rect.bottom < 120);
      }
      if (dockCounter) {
        var maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        var ratio = Math.max(0, Math.min(1, window.scrollY / maxS));
        dockCounter.textContent = String(Math.min(999, Math.round(ratio * 999))).padStart(3, '0');
      }
    }
    var dockRaf = false;
    window.addEventListener('scroll', function () {
      if (dockRaf) return;
      dockRaf = true;
      requestAnimationFrame(function () {
        dockRaf = false;
        syncDockAndReels();
      });
    }, { passive: true });
    syncDockAndReels();

    if (audioBtn) {
      audioBtn.addEventListener('click', function () {
        synthEnabled = !synthEnabled;
        audioBtn.setAttribute('aria-pressed', String(synthEnabled));
        audioBtn.textContent = synthEnabled
          ? t('cassette.synthOn', 'Synth Audio On')
          : t('cassette.synthOff', 'Visual Only');
        if (!synthEnabled) {
          clearInterval(stepTimer);
          if (audioCtx && audioCtx.state === 'running') audioCtx.suspend().catch(function () {});
        } else if (playing) {
          ensureAudioGraph();
          if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
          triggerSynthNote();
          stepTimer = setInterval(triggerSynthNote, TRACKS[trackIdx].tempoMs);
        }
      });
    }

    if (seekSlider) {
      seekSlider.addEventListener('input', function () {
        elapsed = Number(seekSlider.value);
        syncTrackProgress();
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && playing) {
        setPlaying(false);
      }
    });

    renderPresets();
    renderEqCurve();
    buildLyricsButtons();
    syncTrackProgress();
    paintBars();

    onLangChange(function () {
      renderPresets();
      renderEqCurve();
      buildLyricsButtons();
      syncTrackProgress();
      playBtn.setAttribute('aria-label', playing ? t('cassette.pauseAria', 'Pause demo tape') : t('cassette.playAria', 'Play demo tape'));
      if (audioBtn) {
        audioBtn.textContent = synthEnabled
          ? t('cassette.synthOn', 'Synth Audio On')
          : t('cassette.synthOff', 'Visual Only');
      }
    });
  }

  /* ── Authentic Interactive App Mock-up + Theme Lab + Real Captures ───── */
  function hexToRgb(hex) {
    var clean = hex.replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function luminance(rgb) {
    var a = rgb.map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
  }

  function contrastRatio(hexA, hexB) {
    var l1 = luminance(hexToRgb(hexA));
    var l2 = luminance(hexToRgb(hexB));
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function initPlatformSwitcher() {
    var box = document.getElementById('platform-switcher');
    if (!box) return;

    var sandboxWrap = document.querySelector('[data-sandbox-wrap]');
    var pileRunway = document.querySelector('[data-pile-runway]');
    var appShell = box.querySelector('[data-app-shell]');
    var chromeEl = box.querySelector('[data-app-chrome]');
    var sideEl = box.querySelector('[data-os-sidebar]');
    var paneTitleEl = box.querySelector('[data-os-pane-title]');
    var rowsEl = box.querySelector('[data-os-rows]');
    var inspectorEl = box.querySelector('[data-app-inspector]');
    var snackbarEl = box.querySelector('[data-app-snackbar]');
    var snackbarMsg = box.querySelector('[data-snackbar-msg]');
    var snackbarUndo = box.querySelector('[data-snackbar-undo]');
    var playerbarEl = box.querySelector('[data-app-playerbar]');
    var m3NavEl = box.querySelector('[data-app-m3-nav]');
    var specsEl = box.querySelector('[data-os-specs]');
    var wcagEl = document.querySelector('[data-wcag-badge]');

    var THEME_PRESETS = {
      paper:    { bg: '#F8F6F1', sidebar: '#F1ECE3', card: '#FFFFFF', ink: '#1F1B24', muted: '#5C5468', accent: '#E85440', border: '#E2D9C8', bar: 'rgba(255,255,255,0.88)' },
      obsidian: { bg: '#09090B', sidebar: '#13121A', card: '#1B1A24', ink: '#FAF6EE', muted: '#B8AFC9', accent: '#8B5CF6', border: '#2D2A3D', bar: 'rgba(27,26,36,0.9)' },
      forest:   { bg: '#0F1D17', sidebar: '#152720', card: '#1B3128', ink: '#F3FAF6', muted: '#A9C8BA', accent: '#10B981', border: '#2B4A3D', bar: 'rgba(21,39,32,0.9)' },
      blossom:  { bg: '#FCF2F4', sidebar: '#F7E5EA', card: '#FFFFFF', ink: '#241820', muted: '#6D5460', accent: '#F43F5E', border: '#ECD1D9', bar: 'rgba(255,255,255,0.88)' }
    };

    var COVER_COLORS = ['#FF8A7A', '#6ED6B5', '#FFAAD0', '#FFE066', '#CBB8FF'];
    var currentOs = 'apple';
    var currentMode = pileRunway ? 'pile' : 'interactive';
    var currentView = 'Folders';
    var currentInspector = 'queue'; // 'queue' | 'lyrics' | null
    var nowPlayingTitle = 'Plastic Love (24-bit)';
    var nowPlayingArtist = 'Mariya Takeuchi';
    var isDemoPlaying = true;
    var removedBackup = null;

    var VIEWS_ORDER = ['Queues', 'Folders', 'Songs', 'Albums', 'Extensions'];

    function buildPlatformData() {
      return {
        apple: {
          windowTitle: t('platform.apple.windowTitle', 'Musico · Apple HIG (iOS / iPadOS / macOS)'),
          views: {
            Queues: [
              { id: 'q1', title: t('platform.apple.queues.r1t', 'Queue #1 · CityPop'), sub: t('platform.apple.queues.r1s', '5 tracks · Active 1:57'), cover: COVER_COLORS[0] },
              { id: 'q2', title: t('platform.apple.queues.r2t', 'Queue #2 · Midnight'), sub: t('platform.apple.queues.r2s', '12 tracks · Repeat All'), cover: COVER_COLORS[1] },
              { id: 'q3', title: t('platform.apple.queues.r3t', 'Queue #3 · Commute'), sub: t('platform.apple.queues.r3s', '8 tracks · Shuffle On'), cover: COVER_COLORS[2] }
            ],
            Folders: [
              { id: 'f1', title: 'Plastic Love (24-bit)', sub: '01 - Plastic Love.flac · 3:34', cover: COVER_COLORS[0] },
              { id: 'f2', title: 'Midnight Pretenders', sub: '02 - Midnight Pretenders.mp3 · 4:02', cover: COVER_COLORS[1] },
              { id: 'f3', title: 'Stay With Me', sub: '03 - Stay With Me.flac · 4:28', cover: COVER_COLORS[2] },
              { id: 'f4', title: 'Flyday Chinatown', sub: '04 - Flyday Chinatown.m4a · 3:25', cover: COVER_COLORS[3] }
            ],
            Songs: [
              { id: 's1', title: 'Plastic Love (24-bit)', sub: 'Mariya Takeuchi · FLAC 96kHz', cover: COVER_COLORS[0] },
              { id: 's2', title: 'Midnight Pretenders', sub: 'Tomoko Aran · MP3 320kbps', cover: COVER_COLORS[1] },
              { id: 's3', title: 'Sparkle (Remaster)', sub: 'Tatsuro Yamashita · FLAC', cover: COVER_COLORS[4] }
            ],
            Albums: [
              { id: 'a1', title: 'Variety (1984)', sub: 'Mariya Takeuchi · 11 tracks', cover: COVER_COLORS[0] },
              { id: 'a2', title: 'For You', sub: 'Tatsuro Yamashita · 8 tracks', cover: COVER_COLORS[4] },
              { id: 'a3', title: 'Pocket Park', sub: 'Miki Matsubara · 10 tracks', cover: COVER_COLORS[2] }
            ],
            Extensions: [
              { id: 'e1', title: 'Indie Archive Source v1.1.0', sub: 'JavaScriptCore · tree, stream, cookie', cover: COVER_COLORS[1] },
              { id: 'e2', title: 'Local LRC Cloud Bridge v1.0.2', sub: 'JavaScriptCore · lyrics hook', cover: COVER_COLORS[2] },
              { id: 'e3', title: 'Custom Web Login Sample', sub: 'Ephemeral WKWebView capture only', cover: COVER_COLORS[4] }
            ]
          },
          specs: [
            t('platform.apple.spec1', 'UI Toolkit: Swift & SwiftUI (@Observable): NSVisualEffectView translucency, confirmation-gated Folder swipes & WCAG 2.1 Auto-fix'),
            t('platform.apple.spec2', 'Audio & Media: AVAudioEngine + AVAudioUnitEQ, deduplicated Play Next, Queue Undo & Floating Mini-Player'),
            t('platform.apple.spec3', 'JS Runtime: Embedded JavaScriptCore + ephemeral WKWebView for web_login capture only'),
            t('platform.apple.spec4', 'Formats: mp3, m4a, aac, flac, wav, aif, aiff, caf, alac (plus Drag-and-Drop import)'),
            t('platform.apple.spec5', 'Shortcuts: Cmd+K palette, Cmd+, settings, Cmd+Shift+N mini-player, Cmd+1–8 tabs')
          ]
        },
        android: {
          windowTitle: t('platform.android.windowTitle', 'MusicoAndroid · Material 3 / Material You'),
          views: {
            Queues: [
              { id: 'aq1', title: t('platform.android.queues.r1t', 'Queue #1 · Commute'), sub: t('platform.android.queues.r1s', '24 tracks · Deduplicated Play Next'), cover: COVER_COLORS[1] },
              { id: 'aq2', title: t('platform.android.queues.r2t', 'Queue #2 · Sleep 30m'), sub: t('platform.android.queues.r2s', '2-stage swipe ← Remove + Undo snackbar'), cover: COVER_COLORS[2] }
            ],
            Folders: [
              { id: 'af1', title: 'SAF Music · CityPop', sub: 'FLAC · OPUS · 18 tracks', cover: COVER_COLORS[0] },
              { id: 'af2', title: 'Plastic Love (24-bit)', sub: 'FLAC · 96 kHz · Imported .lrc', cover: COVER_COLORS[1] },
              { id: 'af3', title: 'Midnight Pretenders', sub: 'M4A · Embedded cover art', cover: COVER_COLORS[2] },
              { id: 'af4', title: 'Sparkle (Remaster)', sub: 'OPUS · DragReorder ≡', cover: COVER_COLORS[4] }
            ],
            Songs: [
              { id: 'as1', title: 'Rainy Waltz (Hi-Res)', sub: 'FLAC · 96 kHz · Sidecar .lrc', cover: COVER_COLORS[0] },
              { id: 'as2', title: 'Aria Hangout Mix', sub: 'Swipe → Play Next · Swipe ← Remove', cover: COVER_COLORS[1] },
              { id: 'as3', title: 'Night Drive BGM', sub: 'OPUS · 192 kbps', cover: COVER_COLORS[3] }
            ],
            Albums: [
              { id: 'aa1', title: 'Summer Cassette Tape', sub: '12 tracks · Track-ordered', cover: COVER_COLORS[3] },
              { id: 'aa2', title: 'Lo-Fi Study Beats', sub: '28 tracks · Local SAF', cover: COVER_COLORS[1] }
            ],
            Extensions: [
              { id: 'ae1', title: 'Indie Archive Source v1.1.0', sub: 'QuickJS 32 MB VM · qr_login, stream', cover: COVER_COLORS[1] },
              { id: 'ae2', title: 'Custom Web Login Sample', sub: 'Ephemeral WebView + cookie redaction', cover: COVER_COLORS[4] }
            ]
          },
          specs: [
            t('platform.android.spec1', 'UI Toolkit: Kotlin & Jetpack Compose Material 3: Outlook × Material You 2-stage swipes, Queue Undo & WCAG 2.1 Auto-fix'),
            t('platform.android.spec2', 'Audio & Media: Media3 (ExoPlayer + MediaSessionService), DragReorder handle isolation & ~44% Folder swipe'),
            t('platform.android.spec3', 'JS Runtime: Embedded QuickJS (32 MB cap), ephemeral WebView web_login & cookies.txt import'),
            t('platform.android.spec4', 'Formats: mp3, m4a, aac, flac, wav, aif, aiff, caf, alac, ogg, opus, webm'),
            t('platform.android.spec5', 'Updates: Persistently signed release.apk with FileProvider installer & Drive OAuth 2.0')
          ]
        },
        windows: {
          windowTitle: t('platform.windows.windowTitle', 'MusicoWindows · Fluent Design (.NET 8 WPF)'),
          views: {
            Queues: [
              { id: 'wq1', title: t('platform.windows.queues.r1t', 'Queue #1 · Focus'), sub: t('platform.windows.queues.r1s', '42 tracks · BiQuad Pop EQ'), cover: COVER_COLORS[4] },
              { id: 'wq2', title: t('platform.windows.queues.r2t', 'Queue #2 · Late Night'), sub: t('platform.windows.queues.r2s', '11 tracks · Stop after song'), cover: COVER_COLORS[0] }
            ],
            Folders: [
              { id: 'wf1', title: 'D:\\MyMusic\\CityPop', sub: 'FLAC · 24-bit · 14 tracks', cover: COVER_COLORS[0] },
              { id: 'wf2', title: 'Portable .\\Data\\', sub: 'State & extensions self-contained', cover: COVER_COLORS[3] },
              { id: 'wf3', title: 'Plastic Love (24-bit)', sub: 'FLAC · 4.8 MB/s · 3:34', cover: COVER_COLORS[1] },
              { id: 'wf4', title: 'Stay With Me', sub: 'WAV · 1411 kbps · 4:28', cover: COVER_COLORS[2] }
            ],
            Songs: [
              { id: 'ws1', title: 'Soundtrack Disc 1 - 01', sub: 'FLAC · 24-bit · Same-folder .lrc', cover: COVER_COLORS[0] },
              { id: 'ws2', title: 'Studio Session Take 2', sub: 'WAV · 1411 kbps', cover: COVER_COLORS[1] }
            ],
            Albums: [
              { id: 'wa1', title: 'Chrono Acoustics', sub: '2 Discs · 34 tracks', cover: COVER_COLORS[4] },
              { id: 'wa2', title: 'Midnight Jazz Trio', sub: '8 tracks · TagLib# edited', cover: COVER_COLORS[2] }
            ],
            Extensions: [
              { id: 'we1', title: 'Indie Archive Source v1.1.0', sub: 'Jint + Windows HTTP Proxy', cover: COVER_COLORS[4] },
              { id: 'we2', title: 'Custom Web Login Sample', sub: 'WebView2 capture + masked cookies.txt', cover: COVER_COLORS[1] }
            ]
          },
          specs: [
            t('platform.windows.spec1', 'UI Toolkit: C# / .NET 8 WPF: Win11 DWM Acrylic & rounded corners, independent sidebar, WCAG 2.1 Auto-fix'),
            t('platform.windows.spec2', 'Audio & Media: NAudio (BiQuadFilter 10-band EQ), TagLibSharp, SMTC & Floating Mini-Player'),
            t('platform.windows.spec3', 'JS Runtime: Embedded Jint + proxy-aware HttpClient, WebView2 web_login & cookie redaction'),
            t('platform.windows.spec4', 'Formats: mp3, m4a, aac, flac, wav, aif, aiff, wma, ogg, opus (plus Drag-and-Drop import)'),
            t('platform.windows.spec5', 'Shortcuts: Ctrl+K palette, Ctrl+, settings, Ctrl+Shift+N mini-player, Space play/pause')
          ]
        }
      };
    }

    var stateListByOsView = {};

    function getRowsFor(osKey, viewName) {
      var k = osKey + ':' + viewName;
      if (!stateListByOsView[k]) {
        var d = buildPlatformData()[osKey];
        stateListByOsView[k] = (d.views[viewName] || d.views.Folders).slice();
      }
      return stateListByOsView[k];
    }

    function setShellVars(targetEl, p) {
      targetEl.style.setProperty('--app-bg', p.bg);
      targetEl.style.setProperty('--app-sidebar', p.sidebar);
      targetEl.style.setProperty('--app-card', p.card);
      targetEl.style.setProperty('--app-ink', p.ink);
      targetEl.style.setProperty('--app-muted', p.muted);
      targetEl.style.setProperty('--app-accent', p.accent);
      targetEl.style.setProperty('--app-border', p.border);
      targetEl.style.setProperty('--app-bar', p.bar);
    }

    function applyAppearancePreset(name, triggerBtn) {
      var p = THEME_PRESETS[name] || THEME_PRESETS.paper;
      var oldClone = appShell.querySelector('.app-wipe-clone');
      if (oldClone) oldClone.remove();

      document.querySelectorAll('[data-app-preset]').forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.dataset.appPreset === name));
      });
      if (wcagEl) {
        var ratio = contrastRatio(p.ink, p.bg);
        var grade = ratio >= 7 ? 'AAA' : 'AA';
        wcagEl.textContent = 'WCAG ' + grade + ' · ' + ratio.toFixed(1) + ':1';
      }

      if (triggerBtn && !isReducedMotion() && sandboxWrap && !sandboxWrap.hidden && typeof appShell.animate === 'function') {
        var sRect = appShell.getBoundingClientRect();
        var bRect = triggerBtn.getBoundingClientRect();
        var ox = sRect.width ? (bRect.left + bRect.width / 2 - sRect.left) : 120;
        var oy = sRect.height ? (bRect.top + bRect.height / 2 - sRect.top) : 32;
        var clone = document.createElement('div');
        clone.className = 'app-wipe-clone';
        clone.setAttribute('aria-hidden', 'true');
        clone.innerHTML = appShell.innerHTML;
        setShellVars(clone, p);
        appShell.appendChild(clone);
        var anim = clone.animate([
          { clipPath: 'circle(0px at ' + ox.toFixed(1) + 'px ' + oy.toFixed(1) + 'px)' },
          { clipPath: 'circle(150% at ' + ox.toFixed(1) + 'px ' + oy.toFixed(1) + 'px)' }
        ], { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        anim.onfinish = function () {
          setShellVars(appShell, p);
          clone.remove();
        };
        anim.oncancel = function () {
          setShellVars(appShell, p);
          clone.remove();
        };
      } else {
        setShellVars(appShell, p);
      }
    }

    function renderChrome() {
      if (currentOs === 'apple') {
        chromeEl.innerHTML =
          '<div class="chrome-mac-dots" aria-hidden="true"><span></span><span></span><span></span></div>' +
          '<span>Musico · Apple HIG</span>' +
          '<span style="opacity:0.7;">⌘K</span>';
      } else if (currentOs === 'windows') {
        chromeEl.innerHTML =
          '<span>♪ Musico</span>' +
          '<div class="chrome-win-btns" aria-hidden="true"><span>—</span><span>□</span><span>×</span></div>';
      } else {
        chromeEl.innerHTML =
          '<div class="chrome-android-status"><span>9:41</span><span>MusicoAndroid · M3</span><span>5G 100%</span></div>';
      }
    }

    function renderInspector() {
      if (!inspectorEl) return;
      if (currentOs === 'android' || !currentInspector) {
        inspectorEl.hidden = true;
        return;
      }
      inspectorEl.hidden = false;
      if (currentInspector === 'lyrics') {
        inspectorEl.innerHTML =
          '<div class="app-inspector-title">' + escHtml(t('platform.insp.lyrics', 'Lyrics')) + '</div>' +
          '<div class="app-inspector-item active">00:48 · Imported .lrc matched</div>' +
          '<div class="app-inspector-item">01:32 · Hierarchy kept intact</div>' +
          '<div class="app-inspector-item">02:18 · Native EQ active ♪</div>';
      } else {
        var rows = getRowsFor(currentOs, 'Folders');
        inspectorEl.innerHTML =
          '<div class="app-inspector-title">' + escHtml(t('platform.insp.queue', 'Queue · CityPop')) + '</div>' +
          rows.slice(0, 4).map(function (r) {
            var active = r.title === nowPlayingTitle ? ' active' : '';
            return '<div class="app-inspector-item' + active + '">' + escHtml(r.title) + '</div>';
          }).join('');
      }
    }

    function renderPlayerBar() {
      if (!playerbarEl) return;
      var inspectorButtons = currentOs === 'android'
        ? ''
        : '<button type="button" class="' + (currentInspector === 'lyrics' ? 'active' : '') + '" data-pb-insp="lyrics" title="Lyrics">❝</button>' +
          '<button type="button" class="' + (currentInspector === 'queue' ? 'active' : '') + '" data-pb-insp="queue" title="Queue">≡</button>';

      playerbarEl.innerHTML =
        '<div class="app-pb-now">' +
          '<span class="app-cover-disc" style="background:' + COVER_COLORS[0] + ';width:32px;height:32px;"></span>' +
          '<div class="app-track-meta">' +
            '<div class="app-track-title">' + escHtml(nowPlayingTitle) + '</div>' +
            '<div class="app-track-sub">' + escHtml(nowPlayingArtist) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="app-pb-btns">' +
          '<button type="button" data-pb-play aria-label="Play or Pause">' + (isDemoPlaying ? '❚❚' : '▶') + '</button>' +
          inspectorButtons +
        '</div>';

      playerbarEl.querySelector('[data-pb-play]').addEventListener('click', function () {
        isDemoPlaying = !isDemoPlaying;
        renderPlayerBar();
      });
      playerbarEl.querySelectorAll('[data-pb-insp]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var target = btn.getAttribute('data-pb-insp');
          currentInspector = currentInspector === target ? null : target;
          renderInspector();
          renderPlayerBar();
        });
      });
    }

    function renderAndroidNav() {
      if (!m3NavEl) return;
      if (currentOs !== 'android') {
        m3NavEl.hidden = true;
        return;
      }
      m3NavEl.hidden = false;
      var M3_TABS = [
        { view: 'Folders', label: t('platform.nav.folders', 'Folders') },
        { view: 'Songs', label: t('platform.nav.songs', 'Songs') },
        { view: 'Queues', label: t('platform.nav.queues', 'Queues') },
        { view: 'Extensions', label: t('platform.nav.extensions', 'Extensions') }
      ];
      m3NavEl.innerHTML = M3_TABS.map(function (item) {
        var act = item.view === currentView ? ' active' : '';
        return '<button type="button" class="app-m3-tab' + act + '" data-m3-view="' + item.view + '"><span>' + escHtml(item.label) + '</span></button>';
      }).join('');
      m3NavEl.querySelectorAll('[data-m3-view]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          currentView = btn.getAttribute('data-m3-view');
          renderMockup();
          animateSwap(rowsEl);
        });
      });
    }

    function renderRows() {
      var list = getRowsFor(currentOs, currentView);
      paneTitleEl.textContent = t('platform.nav.' + currentView.toLowerCase(), currentView);
      if (!list.length) {
        rowsEl.innerHTML = '<div class="app-track-row"><span>Queue empty — tap Undo or switch folder.</span></div>';
        return;
      }
      rowsEl.innerHTML = list.map(function (row, idx) {
        var isCur = row.title === nowPlayingTitle ? ' is-playing' : '';
        return (
          '<div class="app-track-row' + isCur + '" data-row-idx="' + idx + '">' +
            '<div class="app-track-left">' +
              '<span class="app-cover-disc" style="background:' + row.cover + ';"></span>' +
              '<div class="app-track-meta">' +
                '<div class="app-track-title">' + escHtml(row.title) + '</div>' +
                '<div class="app-track-sub">' + escHtml(row.sub) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="app-row-actions">' +
              '<button type="button" class="app-mini-act" data-act-next="' + idx + '" title="Move to Play Next">Next</button>' +
              '<button type="button" class="app-mini-act" data-act-rem="' + idx + '" title="Swipe Remove + Undo">×</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      rowsEl.querySelectorAll('.app-track-row').forEach(function (rowEl) {
        rowEl.addEventListener('click', function (e) {
          if (e.target.closest('button')) return;
          var idx = Number(rowEl.getAttribute('data-row-idx'));
          var item = list[idx];
          if (!item) return;
          nowPlayingTitle = item.title;
          nowPlayingArtist = item.sub.split('·')[0].trim();
          isDemoPlaying = true;
          renderRows();
          renderInspector();
          renderPlayerBar();
        });
      });

      rowsEl.querySelectorAll('[data-act-next]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-act-next'));
          if (idx > 0 && idx < list.length) {
            var moved = list.splice(idx, 1)[0];
            list.splice(1, 0, moved);
            renderRows();
            renderInspector();
            animateSwap(rowsEl);
            showToast(t('platform.toastNext', 'Moved "{t}" to Play Next').replace('{t}', moved.title));
          }
        });
      });

      rowsEl.querySelectorAll('[data-act-rem]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-act-rem'));
          if (idx >= 0 && idx < list.length) {
            var removed = list.splice(idx, 1)[0];
            removedBackup = { key: currentOs + ':' + currentView, idx: idx, item: removed };
            renderRows();
            renderInspector();
            if (snackbarEl && snackbarMsg) {
              snackbarMsg.textContent = t('platform.removedMsg', 'Removed "{t}"').replace('{t}', removed.title);
              snackbarEl.hidden = false;
            }
          }
        });
      });
    }

    if (snackbarUndo) {
      snackbarUndo.addEventListener('click', function () {
        if (!removedBackup) return;
        var list = stateListByOsView[removedBackup.key];
        if (list) list.splice(Math.min(removedBackup.idx, list.length), 0, removedBackup.item);
        removedBackup = null;
        if (snackbarEl) snackbarEl.hidden = true;
        renderRows();
        renderInspector();
        animateSwap(rowsEl);
      });
    }

    function renderMockup() {
      var d = buildPlatformData()[currentOs];
      if (!d) return;
      appShell.dataset.osTheme = currentOs;
      if (snackbarEl) snackbarEl.hidden = true;

      renderChrome();
      if (currentOs === 'android') {
        sideEl.style.display = 'none';
      } else {
        sideEl.style.display = 'flex';
        sideEl.innerHTML = '<div class="app-sidebar-grp">Musico</div>';
        VIEWS_ORDER.forEach(function (viewKey) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'app-nav-btn' + (viewKey === currentView ? ' active' : '');
          b.setAttribute('aria-pressed', String(viewKey === currentView));
          b.textContent = t('platform.nav.' + viewKey.toLowerCase(), viewKey);
          b.addEventListener('click', function () {
            currentView = viewKey;
            renderMockup();
            animateSwap(rowsEl);
          });
          sideEl.appendChild(b);
        });
      }

      renderRows();
      renderInspector();
      renderPlayerBar();
      renderAndroidNav();

      specsEl.innerHTML = d.specs.map(function (s) {
        var idx = s.search(/[:：]/);
        if (idx > 0) return '<li><strong>' + escHtml(s.slice(0, idx + 1)) + '</strong>' + escHtml(s.slice(idx + 1)) + '</li>';
        return '<li>' + escHtml(s) + '</li>';
      }).join('');
    }

    function switchOs(key) {
      currentOs = key;
      document.querySelectorAll('[data-platform-tab]').forEach(function (tab) {
        tab.setAttribute('aria-selected', String(tab.getAttribute('data-platform-tab') === key));
      });
      renderMockup();
      animateSwap(appShell);
      if (window.__syncPills) window.__syncPills();
    }

    /* ── Native UI Card Pile (8 Real Captures, Natural Ratios) ─────────── */
    var PILE_ITEMS = [
      {
        style: 'macos',
        os: 'macOS · Apple HIG',
        src: 'macos-now-playing.webp',
        titleKey: 'pile.item0.t',
        title: 'Now Playing & Blur Lyrics',
        descKey: 'pile.item0.d',
        desc: 'Native desktop split player with translucent artwork blur backdrop, synchronized lyric focus, and integrated queue sheet.'
      },
      {
        style: 'macos',
        os: 'macOS · Apple HIG',
        src: 'macos-workspace.webp',
        titleKey: 'pile.item1.t',
        title: '3-Pane Library & Live Queue Drawer',
        descKey: 'pile.item1.d',
        desc: 'Desktop sidebar navigation, Playlists workspace, right-hand active queue drawer, and persistent bottom transport bar.'
      },
      {
        style: 'ipados',
        os: 'iPadOS · Liquid Glass',
        src: 'ipados-lyrics.webp',
        titleKey: 'pile.item2.t',
        title: 'Widescreen Split Lyrics Sheet',
        descKey: 'pile.item2.d',
        desc: 'Full-tablet split screen with Liquid Glass pills, rich translucent background bloom, and crisp live lyrics scroll.'
      },
      {
        style: 'ios',
        os: 'iOS · Liquid Glass',
        src: 'ios-now-playing.webp',
        titleKey: 'pile.item3.t',
        title: 'Translucent Now Playing Sheet',
        descKey: 'pile.item3.d',
        desc: 'Fluid iOS Now Playing modal sheet with glassmorphic pill controls, hairline scrubbing bar, and queue/lyrics toggles.'
      },
      {
        style: 'ios',
        os: 'iOS · Liquid Glass',
        src: 'ios-queues.webp',
        titleKey: 'pile.item4.t',
        title: 'Queues & Floating Glass Tab Bar',
        descKey: 'pile.item4.d',
        desc: 'Multi-queue reorder list gliding underneath a frosted Liquid Glass mini-player pill and floating bottom tab bar.'
      },
      {
        style: 'android',
        os: 'Android · Material You',
        src: 'android-now-playing.webp',
        titleKey: 'pile.item5.t',
        title: 'Expressive Material You Player',
        descKey: 'pile.item5.d',
        desc: 'Dynamic pastel color extraction from album art with Android 16 wavy/pill progress indicator and tactile M3 controls.'
      },
      {
        style: 'android',
        os: 'Android · Material You',
        src: 'android-stats.webp',
        titleKey: 'pile.item6.t',
        title: 'Listening Stats & Insights Card',
        descKey: 'pile.item6.d',
        desc: 'Play counts, listening hours, library coverage bar, and top artists styled in elevated Material 3 tonal cards.'
      },
      {
        style: 'windows',
        os: 'Windows 11 · Fluent',
        src: 'windows-fluent.webp',
        titleKey: 'pile.item7.t',
        title: 'Mica & Fluent Split Player',
        descKey: 'pile.item7.d',
        desc: 'Native WPF Fluent player with Mica background blur, crisp Win11 window chrome, and live synced lyric panel.'
      }
    ];
    var PILE_GLOWS = {
      macos:   ['color-mix(in srgb, var(--mint-strong) 26%, transparent)', 'color-mix(in srgb, var(--butter-strong) 24%, transparent)'],
      ipados:  ['color-mix(in srgb, var(--mint-strong) 28%, transparent)', 'color-mix(in srgb, var(--coral-strong) 20%, transparent)'],
      ios:     ['color-mix(in srgb, var(--lavender-strong) 26%, transparent)', 'color-mix(in srgb, var(--mint-strong) 24%, transparent)'],
      android: ['color-mix(in srgb, var(--coral-strong) 26%, transparent)', 'color-mix(in srgb, var(--butter-strong) 24%, transparent)'],
      windows: ['color-mix(in srgb, var(--sky-strong) 26%, transparent)', 'color-mix(in srgb, var(--coral-strong) 20%, transparent)']
    };
    var STYLE_INDEX_MAP = {
      macos: [0, 1],
      ipados: [2],
      ios: [3, 4],
      android: [5, 6],
      windows: [7]
    };

    var activePileIdx = 0;
    var pileManualLockY = null;
    var pileViewport = pileRunway ? pileRunway.querySelector('[data-pile-viewport]') : null;
    var pileCounter = pileRunway ? pileRunway.querySelector('[data-pile-counter]') : null;
    var pileOsEl = pileRunway ? pileRunway.querySelector('[data-pile-os]') : null;
    var pileTitleEl = pileRunway ? pileRunway.querySelector('[data-pile-title]') : null;
    var pileDescEl = pileRunway ? pileRunway.querySelector('[data-pile-desc]') : null;
    var pileCards = pileRunway ? Array.prototype.slice.call(pileRunway.querySelectorAll('[data-pile-card]')) : [];
    var styleBtns = pileRunway ? Array.prototype.slice.call(pileRunway.querySelectorAll('[data-style-btn]')) : [];

    function renderCardPile(idx) {
      if (!pileRunway || !pileCards.length) return;
      activePileIdx = ((idx % PILE_ITEMS.length) + PILE_ITEMS.length) % PILE_ITEMS.length;
      var item = PILE_ITEMS[activePileIdx];
      var compact = window.innerWidth <= 640;

      pileCards.forEach(function (card, i) {
        var rel = i - activePileIdx;
        card.setAttribute('data-rel', String(rel));
        card.setAttribute('aria-current', String(rel === 0));
        if (rel < 0) {
          var backSteps = Math.abs(rel);
          card.style.zIndex = String(Math.max(1, 5 - backSteps));
          card.style.opacity = backSteps === 1 ? '0.08' : '0';
          card.style.pointerEvents = 'none';
          card.style.filter = 'none';
          card.style.transform = 'translate3d(calc(-50% - ' + (compact ? 110 : 175) + 'px), calc(-50% + 14px), 0) rotate(' + (-12 - backSteps * 2) + 'deg) scale(0.86)';
        } else if (rel === 0) {
          card.style.zIndex = '24';
          card.style.opacity = '1';
          card.style.pointerEvents = 'auto';
          card.style.filter = 'none';
          card.style.transform = 'translate3d(-50%, -50%, 0) rotate(-1.1deg) scale(1)';
        } else {
          var depth = Math.min(rel, 5);
          var dx = depth * (compact ? 12 : 24);
          var dy = depth * (compact ? 5 : 8);
          var rot = ((i % 2 === 0 ? 1 : -1) * depth * 1.6) + depth * 1.5;
          var scale = Math.max(0.75, 1 - depth * 0.055);
          card.style.zIndex = String(24 - depth);
          card.style.opacity = rel > 4 ? '0.18' : String(Math.max(0.32, 1 - depth * 0.14));
          card.style.pointerEvents = rel <= 4 ? 'auto' : 'none';
          card.style.filter = 'saturate(' + (1 - depth * 0.06).toFixed(2) + ')';
          card.style.transform = 'translate3d(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px), 0) rotate(' + rot.toFixed(1) + 'deg) scale(' + scale.toFixed(3) + ')';
        }
      });

      if (pileCounter) {
        pileCounter.textContent = '0' + (activePileIdx + 1) + ' / 0' + PILE_ITEMS.length;
      }
      if (pileOsEl) pileOsEl.textContent = item.os;
      if (pileTitleEl) pileTitleEl.textContent = t(item.titleKey, item.title);
      if (pileDescEl) pileDescEl.textContent = t(item.descKey, item.desc);

      if (pileViewport) {
        var glow = PILE_GLOWS[item.style] || PILE_GLOWS.macos;
        pileViewport.style.setProperty('--pile-glow-a', glow[0]);
        pileViewport.style.setProperty('--pile-glow-b', glow[1]);
      }

      styleBtns.forEach(function (btn) {
        var key = btn.getAttribute('data-style-btn');
        var isMatch = key === item.style;
        btn.classList.toggle('is-active', isMatch);
        btn.setAttribute('aria-pressed', String(isMatch));
        var indices = STYLE_INDEX_MAP[key] || [];
        var subIdx = indices.indexOf(activePileIdx);
        var dots = btn.querySelectorAll('.style-dot');
        dots.forEach(function (dot, di) {
          dot.classList.toggle('is-current', isMatch && di === subIdx);
        });
      });
    }

    if (pileRunway && pileCards.length) {
      var prevBtn = pileRunway.querySelector('[data-pile-prev]');
      var nextBtn = pileRunway.querySelector('[data-pile-next]');
      var stepPile = function (delta) {
        pileManualLockY = window.scrollY;
        renderCardPile(activePileIdx + delta);
      };
      if (prevBtn) prevBtn.addEventListener('click', function () { stepPile(-1); });
      if (nextBtn) nextBtn.addEventListener('click', function () { stepPile(1); });

      pileCards.forEach(function (card, idx) {
        card.addEventListener('click', function () {
          pileManualLockY = window.scrollY;
          if (idx === activePileIdx) renderCardPile(activePileIdx + 1);
          else renderCardPile(idx);
        });
      });

      styleBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          pileManualLockY = window.scrollY;
          var key = btn.getAttribute('data-style-btn');
          var indices = STYLE_INDEX_MAP[key] || [0];
          var curPos = indices.indexOf(activePileIdx);
          if (curPos !== -1 && indices.length > 1) {
            renderCardPile(indices[(curPos + 1) % indices.length]);
          } else {
            renderCardPile(indices[0]);
          }
        });
      });

      var pileRaf = 0;
      var syncPileScroll = function () {
        pileRaf = 0;
        if (currentMode !== 'pile' || window.innerWidth <= 900) return;
        if (pileManualLockY !== null) {
          if (Math.abs(window.scrollY - pileManualLockY) < 42) return;
          pileManualLockY = null;
        }
        var rect = pileRunway.getBoundingClientRect();
        var scrollable = pileRunway.offsetHeight - window.innerHeight;
        if (scrollable <= 80) return;
        var progress = Math.max(0, Math.min(1, -rect.top / scrollable));
        var nextIdx = Math.min(PILE_ITEMS.length - 1, Math.round(progress * (PILE_ITEMS.length - 1)));
        if (nextIdx !== activePileIdx) renderCardPile(nextIdx);
      };

      window.addEventListener('scroll', function () {
        if (!pileRaf) pileRaf = requestAnimationFrame(syncPileScroll);
      }, { passive: true });
      window.addEventListener('resize', function () { renderCardPile(activePileIdx); }, { passive: true });
      renderCardPile(0);
    }

    function switchShowcaseMode(mode) {
      currentMode = mode;
      document.querySelectorAll('[data-showcase-mode]').forEach(function (btn) {
        btn.setAttribute('aria-selected', String(btn.getAttribute('data-showcase-mode') === mode));
      });
      if (pileRunway && sandboxWrap) {
        if (mode === 'pile') {
          sandboxWrap.hidden = true;
          pileRunway.hidden = false;
          renderCardPile(activePileIdx);
          animateSwap(pileViewport || pileRunway);
        } else {
          pileRunway.hidden = true;
          sandboxWrap.hidden = false;
          animateSwap(appShell);
        }
      }
      if (window.__syncPills) window.__syncPills();
    }

    document.querySelectorAll('[data-platform-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchOs(btn.getAttribute('data-platform-tab'));
      });
    });

    document.querySelectorAll('[data-showcase-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchShowcaseMode(btn.getAttribute('data-showcase-mode'));
      });
    });

    document.querySelectorAll('[data-app-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyAppearancePreset(btn.getAttribute('data-app-preset'), btn);
      });
    });

    // Lightbox for full-size Native UI screenshot inspection
    var lightbox = document.getElementById('screen-lightbox');
    if (lightbox) {
      var lbImg = lightbox.querySelector('[data-lightbox-img]');
      var lbTitle = lightbox.querySelector('[data-lightbox-title]');
      var lbClose = lightbox.querySelector('[data-lightbox-close]');
      var zoomBtn = document.querySelector('[data-pile-zoom]');
      if (zoomBtn) {
        zoomBtn.addEventListener('click', function () {
          var item = PILE_ITEMS[activePileIdx] || PILE_ITEMS[0];
          lbImg.src = BASE + 'assets/screens/' + item.src;
          lbImg.alt = item.os + ' — ' + t(item.titleKey, item.title);
          lbTitle.textContent = item.os + ' · ' + t(item.titleKey, item.title);
          if (typeof lightbox.showModal === 'function') lightbox.showModal();
        });
      }
      if (lbClose) lbClose.addEventListener('click', function () { lightbox.close(); });
      lightbox.addEventListener('click', function (e) {
        if (e.target === lightbox) lightbox.close();
      });
    }

    applyAppearancePreset('paper');
    switchOs('apple');
    onLangChange(function () {
      renderMockup();
      renderCardPile(activePileIdx);
    });
  }

  /* ── Asymmetric Bento Interactive Micro-Demos ────────────────────────── */
  function initBentoDemos() {
    // 1. Folder Tree & Relocate Demo
    var folderBox = document.querySelector('[data-demo-folders]');
    if (folderBox) {
      var toggleBtn = folderBox.querySelector('[data-folder-toggle]');
      var relocateBtn = folderBox.querySelector('[data-folder-relocate]');
      var childrenEl = folderBox.querySelector('[data-folder-children]');
      var pathEl = folderBox.querySelector('[data-folder-path]');
      var relocated = false;
      if (toggleBtn && childrenEl) {
        toggleBtn.addEventListener('click', function () {
          var expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
          toggleBtn.setAttribute('aria-expanded', String(!expanded));
          childrenEl.hidden = expanded;
        });
      }
      if (relocateBtn && pathEl) {
        relocateBtn.addEventListener('click', function () {
          relocated = !relocated;
          pathEl.textContent = relocated ? '/Volumes/StudioSSD/CityPop' : '~/Music/CityPop';
          showToast(relocated
            ? t('bento.folder.relocatedToast', 'Relocated path · Play stats & playlists preserved!')
            : t('bento.folder.restoredToast', 'Path restored to ~/Music/CityPop'));
        });
      }
    }

    // 2. Translucent Blurred Lyrics Demo
    var lyricsDemo = document.querySelector('[data-demo-lyrics]');
    if (lyricsDemo) {
      var alignBtn = lyricsDemo.querySelector('[data-lyrics-align]');
      var lines = lyricsDemo.querySelectorAll('[data-blur-line]');
      lines.forEach(function (btn) {
        btn.addEventListener('click', function () {
          lines.forEach(function (x) { x.classList.remove('active'); });
          btn.classList.add('active');
        });
      });
      if (alignBtn) {
        alignBtn.addEventListener('click', function () {
          var centered = alignBtn.getAttribute('aria-pressed') === 'true';
          alignBtn.setAttribute('aria-pressed', String(!centered));
          lines.forEach(function (x) { x.classList.toggle('is-center', !centered); });
        });
      }
    }

    // 3. Multi-Queue Switcher Demo
    var queueDemo = document.querySelector('[data-demo-queues]');
    if (queueDemo) {
      var qStatus = queueDemo.querySelector('[data-q-status]');
      var STATES = {
        work: 'Playing: Plastic Love · 01:57 · Repeat All',
        night: 'Playing: Midnight Pretenders · 02:34 · Shuffle On'
      };
      queueDemo.querySelectorAll('[data-q-switch]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var key = btn.getAttribute('data-q-switch');
          queueDemo.querySelectorAll('[data-q-switch]').forEach(function (x) {
            x.setAttribute('aria-pressed', String(x === btn));
          });
          if (qStatus && STATES[key]) qStatus.textContent = STATES[key];
        });
      });
    }
  }

  /* ── OS-Aware Downloads & First-Launch Liner Notes ───────────────────── */
  function detectVisitorOs() {
    var ua = (navigator.userAgent || '').toLowerCase();
    var plat = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '').toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) return 'ios';
    if (/android/.test(ua)) return 'and';
    if (/mac/.test(plat) || /mac os/.test(ua)) return 'mac';
    if (/win/.test(plat) || /windows/.test(ua)) return 'win';
    return 'mac';
  }

  function initDownloadsAndLiner() {
    var tiles = document.querySelectorAll('.dl-tile[data-dl-os]');
    var linerBox = document.querySelector('[data-liner-notes]');
    if (!tiles.length && !linerBox) return;

    var detected = detectVisitorOs();
    tiles.forEach(function (tile) {
      tile.classList.toggle('dl-tile--recommended', tile.getAttribute('data-dl-os') === detected);
    });

    function selectLiner(os) {
      if (!linerBox) return;
      var bodyEl = linerBox.querySelector('[data-liner-body]');
      linerBox.querySelectorAll('[data-liner-tab]').forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-liner-tab') === os));
      });
      var notes = {
        mac: t('liner.mac', 'macOS Sequoia 15+: Drag Musico.app into Applications. On first launch if Gatekeeper warns, open System Settings → Privacy & Security → Open Anyway.'),
        win: t('liner.win', 'Windows 10/11: If Defender SmartScreen pauses an unsigned indie installer, click "More info" → "Run anyway". Portable users: keep portable.txt next to MusicoWindows.exe.'),
        and: t('liner.and', 'Android 8.0+: Allow "Install unknown apps" once for your browser. The persistently signed release.apk enables smooth future in-app updates.'),
        ios: t('liner.ios', 'iOS 17+ / iPadOS: Personal-team sideload via AltStore, SideStore, Sideloadly, or Xcode signing using your free Apple ID.')
      };
      if (bodyEl) bodyEl.textContent = notes[os] || notes.mac;
    }

    if (linerBox) {
      linerBox.querySelectorAll('[data-liner-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectLiner(btn.getAttribute('data-liner-tab'));
        });
      });
      document.querySelectorAll('[data-liner-os]').forEach(function (link) {
        link.addEventListener('click', function () {
          selectLiner(link.getAttribute('data-liner-os'));
        });
      });
      selectLiner(detected);
      onLangChange(function () {
        var active = linerBox.querySelector('[data-liner-tab][aria-pressed="true"]');
        selectLiner(active ? active.getAttribute('data-liner-tab') : detected);
      });
    }
  }

  /* ── Latest GitHub Release Direct Downloads ──────────────────────────── */
  function initLatestDownloads() {
    var nodes = document.querySelectorAll('[data-dl-asset],[data-release-tag]');
    if (!nodes.length) return;

    function fmtMb(bytes) {
      if (!bytes || typeof bytes !== 'number') return '';
      return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    function applyRelease(data) {
      if (!data || !data.tag_name) return;
      document.querySelectorAll('[data-release-tag]').forEach(function (el) {
        el.textContent = data.tag_name;
      });
      var assets = data.assets || [];
      document.querySelectorAll('[data-dl-asset]').forEach(function (link) {
        var suffix = link.getAttribute('data-dl-asset');
        var found = assets.find(function (a) {
          return a.name === suffix || (a.name && a.name.slice(-suffix.length) === suffix);
        });
        if (found && found.browser_download_url) {
          link.setAttribute('href', found.browser_download_url);
          var sizeEl = link.querySelector('[data-dl-size]');
          if (sizeEl && found.size) sizeEl.textContent = fmtMb(found.size);
        }
      });
    }

    var CACHE_KEY = 'musico-latest-release-v2';
    var synced = window.__MUSICO_LATEST_RELEASE__;
    if (synced && synced.tag_name) {
      applyRelease(synced);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: synced }));
      } catch (e) {}
      return;
    }

    var shouldFetch = true;
    try {
      var cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && cached.data && cached.data.tag_name) {
        applyRelease(cached.data);
        if (cached.ts && Date.now() - cached.ts < 15 * 60 * 1000) {
          shouldFetch = false;
        }
      }
    } catch (e) {}

    if (!shouldFetch || typeof fetch !== 'function') return;
    fetch('https://api.github.com/repos/SEANPNEX/Musico/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' }
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !data.tag_name) return;
        applyRelease(data);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: data }));
        } catch (e) {}
      })
      .catch(function () {});
  }

  /* ── Install Platform Tabs (/guide/) ─────────────────────────────────── */
  function initInstallTabs() {
    var box = document.getElementById('install-switcher');
    if (!box) return;
    var tabs = box.querySelectorAll('[data-install-tab]');
    var panels = box.querySelectorAll('[data-install-panel]');
    function select(key) {
      tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.installTab === key)); });
      panels.forEach(function (p) {
        var show = p.getAttribute('data-install-panel') === key;
        p.hidden = !show;
        if (show) animateSwap(p);
      });
      if (window.__syncPills) window.__syncPills();
    }
    tabs.forEach(function (t) {
      t.addEventListener('click', function () { select(t.dataset.installTab); });
    });
    select('apple');
  }

  /* ── Interactive .musico.js Starter Generator (/developers/) ─────────── */
  function highlightJs(raw) {
    return escHtml(raw)
      .replace(/(\/\/[^\n]*)/g, '<span class="tok-cm">$1</span>')
      .replace(/\b(var|function|async|await|return|if|throw|new|true|false|null)\b/g, '<span class="tok-kw">$1</span>')
      .replace(/('(?:\\.|[^'\\])*')/g, '<span class="tok-str">$1</span>');
  }

  function initStarterGenerator() {
    var box = document.getElementById('starter-generator');
    if (!box) return;

    var STORAGE_KEY = 'musico-gen-state-v1';
    var idInput = document.getElementById('gen-id');
    var nameInput = document.getElementById('gen-name');
    var badgeInput = document.getElementById('gen-badge');
    var hostsInput = document.getElementById('gen-hosts');
    var statusEl = document.getElementById('gen-status');
    var resetBtn = document.getElementById('gen-reset');
    var outCode = document.getElementById('gen-code');
    var outCmd = document.getElementById('gen-cmd');
    var dlBtn = document.getElementById('gen-download');
    var capInputs = box.querySelectorAll('input[name="gen-cap"]');

    // Restore persisted inputs if present
    try {
      var saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      if (saved) {
        if (saved.id) idInput.value = saved.id;
        if (saved.name) nameInput.value = saved.name;
        if (saved.badge) badgeInput.value = saved.badge;
        if (saved.hosts) hostsInput.value = saved.hosts;
        if (Array.isArray(saved.caps)) {
          capInputs.forEach(function (cb) { cb.checked = saved.caps.indexOf(cb.value) !== -1; });
        }
      }
    } catch (e) {}

    function selectedCaps() {
      var list = [];
      capInputs.forEach(function (cb) { if (cb.checked) list.push(cb.value); });
      return list;
    }

    function buildCode() {
      var warnings = [];
      var rawId = (idInput.value || '').trim();
      if (!/^[a-z0-9._-]{3,64}$/.test(rawId)) {
        warnings.push(t('gen.warn.id', 'Extension ID must match ^[a-z0-9._-]{3,64}$ (lowercase, dots, hyphens).'));
      }
      var id = rawId || 'com.example.musico.starter';
      var name = (nameInput.value || 'My Cozy Source').trim();
      var badge = (badgeInput.value || 'CozyExt').trim().slice(0, 16);

      var hosts = (hostsInput.value || '')
        .split(',')
        .map(function (s) {
          var clean = s.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
          if (s.trim() && clean !== s.trim()) {
            warnings.push(t('gen.warn.host', 'Stripped scheme/path from permissions.hosts entry; use bare domains only.'));
          }
          return clean;
        })
        .filter(Boolean);
      if (hosts.length === 0) hosts = ['api.music.example.com'];

      var caps = selectedCaps();
      if (caps.length === 0) {
        caps = ['stream'];
        warnings.push(t('gen.warn.caps', 'No capability selected — defaulting to ["stream"] so manifest remains valid.'));
      }

      if (statusEl) {
        if (warnings.length) {
          statusEl.textContent = warnings[0];
          statusEl.hidden = false;
        } else {
          statusEl.hidden = true;
        }
      }

      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
          id: idInput.value,
          name: nameInput.value,
          badge: badgeInput.value,
          hosts: hostsInput.value,
          caps: selectedCaps()
        }));
      } catch (e) {}

      var has = function (c) { return caps.indexOf(c) !== -1; };
      var primaryHost = hosts[0].replace(/^\*\./, '');

      var lines = [];
      lines.push('// ' + t('gen.code.header', 'Musico Extension API v1 Starter ({name})').replace('{name}', name));
      lines.push("'use strict';");
      lines.push('');
      lines.push('var manifest = {');
      lines.push('  apiVersion: 1,');
      lines.push('  id: ' + JSON.stringify(id).replace(/"/g, "'") + ',');
      lines.push('  name: ' + JSON.stringify(name).replace(/"/g, "'") + ',');
      lines.push("  version: '1.0.0',");
      lines.push('  badgeLabel: ' + JSON.stringify(badge).replace(/"/g, "'") + ',');
      lines.push('  capabilities: ' + JSON.stringify(caps) + ',');
      if (has('playlist') || has('tree')) {
        lines.push("  urlPatterns: ['^https?://(www\\\\.)?" + primaryHost.replace(/\./g, '\\\\.') + "/(playlist|folder)/[a-zA-Z0-9_-]+'],");
      } else {
        lines.push('  urlPatterns: [],');
      }
      if (has('search')) {
        lines.push("  searchKinds: ['track', 'playlist', 'album'],");
      }
      if (has('web_login')) {
        lines.push('  webLogin: {');
        lines.push("    loginUrl: 'https://" + primaryHost + "/login',");
        lines.push("    cookieDomains: ['." + primaryHost + "'],");
        lines.push("    requiredCookies: ['SESSION_ID']");
        lines.push('  },');
      }
      lines.push('  permissions: {');
      lines.push('    hosts: ' + JSON.stringify(hosts));
      lines.push('  }');
      lines.push('};');
      lines.push('');
      lines.push('// ' + t('gen.code.errHelper', 'Standard error helper with err.code for localized host UX'));
      lines.push('function extError(code, message) {');
      lines.push('  var err = new Error(message);');
      lines.push('  err.code = code;');
      lines.push('  return err;');
      lines.push('}');

      var exportsList = ['manifest: manifest'];

      if (has('playlist') || has('tree')) {
        lines.push('');
        lines.push('// ' + t('gen.code.collectionHooks', 'URL matching & cloud collection fetcher'));
        lines.push('function canHandle(input) {');
        lines.push("  var raw = String((input && (input.extractedUrl || input.rawText)) || '');");
        lines.push("  var m = raw.match(/\\/(playlist|folder)\\/([a-zA-Z0-9_-]+)/i);");
        lines.push('  if (!m) return { matched: false };');
        lines.push("  return { matched: true, remoteId: m[2], kind: m[1] === 'folder' ? 'folder' : 'playlist' };");
        lines.push('}');
        lines.push('');
        lines.push('async function fetchCollection(ctx, req) {');
        lines.push('  var match = canHandle({ rawText: req.url, extractedUrl: req.url });');
        lines.push("  if (!match.matched) throw extError('INVALID_URL', 'Unsupported URL.');");
        lines.push("  var headers = { Accept: 'application/json' };");
        if (has('cookie') || has('qr_login') || has('web_login')) {
          lines.push('  if (req.cookie) headers.Cookie = req.cookie;');
        }
        lines.push("  var res = await ctx.http.request({ method: 'GET', url: 'https://" + primaryHost + "/v1/collections/' + encodeURIComponent(match.remoteId), headers: headers });");
        lines.push("  if (res.status === 401 || res.status === 403) throw extError('AUTH_REQUIRED', 'Cookie required or expired.');");
        lines.push("  if (res.status >= 400) throw extError('NETWORK_ERROR', 'HTTP ' + String(res.status));");
        lines.push("  var data = JSON.parse(res.text || '{}');");
        lines.push('  return {');
        lines.push('    remoteId: match.remoteId,');
        lines.push("    title: String(data.title || match.remoteId),");
        lines.push('    tracks: (data.tracks || []).map(function (t, i) {');
        lines.push('      return {');
        lines.push('        remoteTrackId: String(t.id),');
        lines.push("        relativePath: String(i + 1).padStart(2, '0') + ' - ' + String(t.title || 'Untitled') + '.mp3',");
        lines.push("        title: String(t.title || 'Untitled'),");
        lines.push("        artist: t.artist || 'Unknown Artist',");
        lines.push('        durationSec: typeof t.durationSec === "number" ? t.durationSec : 0');
        lines.push('      };');
        lines.push('    }),');
        if (has('tree')) {
          lines.push('    subfolders: (data.folders || []).map(function (d) {');
          lines.push('      return { id: String(d.id), name: String(d.name), pathSegments: [String(d.name)] };');
          lines.push('    }),');
        }
        lines.push('    nextCursor: data.nextCursor || null');
        lines.push('  };');
        lines.push('}');
        exportsList.push('canHandle: canHandle', 'fetchCollection: fetchCollection');
      }

      if (has('tree')) {
        lines.push('');
        lines.push('// ' + t('gen.code.treeHook', 'Nested subfolder tree fetcher'));
        lines.push('async function fetchFolder(ctx, req) {');
        lines.push("  var headers = { Accept: 'application/json' };");
        if (has('cookie') || has('qr_login') || has('web_login')) {
          lines.push('  if (req.cookie) headers.Cookie = req.cookie;');
        }
        lines.push("  var res = await ctx.http.request({ method: 'GET', url: 'https://" + primaryHost + "/v1/folders/' + encodeURIComponent(req.folderId), headers: headers });");
        lines.push("  var data = JSON.parse(res.text || '{}');");
        lines.push("  var prefix = (req.pathSegments || []).join('/');");
        lines.push('  return {');
        lines.push('    folderId: req.folderId,');
        lines.push('    tracks: (data.files || []).map(function (f, i) {');
        lines.push("      return { remoteTrackId: String(f.id), relativePath: (prefix ? prefix + '/' : '') + String(f.name), title: String(f.title || f.name), trackNumber: i + 1 };");
        lines.push('    }),');
        lines.push('    subfolders: (data.folders || []).map(function (d) {');
        lines.push('      return { id: String(d.id), name: String(d.name), pathSegments: (req.pathSegments || []).concat([String(d.name)]) };');
        lines.push('    }),');
        lines.push('    nextCursor: data.nextCursor || null');
        lines.push('  };');
        lines.push('}');
        exportsList.push('fetchFolder: fetchFolder');
      }

      if (has('stream')) {
        lines.push('');
        lines.push('// ' + t('gen.code.streamHook', 'Audio stream URL resolver'));
        lines.push('async function resolveStream(ctx, req) {');
        lines.push("  var headers = { Accept: 'application/json' };");
        if (has('cookie') || has('qr_login') || has('web_login')) {
          lines.push('  if (req.cookie) headers.Cookie = req.cookie;');
        }
        lines.push("  var res = await ctx.http.request({ method: 'GET', url: 'https://" + primaryHost + "/v1/tracks/' + encodeURIComponent(req.remoteTrackId) + '/stream', headers: headers });");
        lines.push("  if (res.status >= 400) throw extError('NO_PLAYABLE_STREAM', 'Upstream HTTP ' + String(res.status));");
        lines.push("  var stream = JSON.parse(res.text || '{}');");
        lines.push("  return { url: String(stream.url), fileExtension: stream.ext || 'mp3', mimeType: stream.mime || 'audio/mpeg' };");
        lines.push('}');
        exportsList.push('resolveStream: resolveStream');
      }

      if (has('search')) {
        lines.push('');
        lines.push('// ' + t('gen.code.searchHook', 'Opt-in cloud search hook'));
        lines.push('async function search(ctx, req) {');
        lines.push("  var headers = { Accept: 'application/json' };");
        if (has('cookie') || has('qr_login') || has('web_login')) {
          lines.push('  if (req.cookie) headers.Cookie = req.cookie;');
        }
        lines.push("  var url = 'https://" + primaryHost + "/v1/search?q=' + encodeURIComponent(req.query) + '&kind=' + encodeURIComponent(req.kind || 'all') + '&limit=' + encodeURIComponent(String(req.limit || 20));");
        lines.push("  var res = await ctx.http.request({ method: 'GET', url: url, headers: headers });");
        lines.push("  var data = JSON.parse(res.text || '{}');");
        lines.push('  return {');
        lines.push('    items: (data.items || []).map(function (it) {');
        lines.push("      return { kind: 'track', remoteTrackId: String(it.id), title: String(it.title || 'Untitled'), artist: it.artist || 'Unknown Artist', durationSec: it.durationSec || 0 };");
        lines.push('    }),');
        lines.push('    nextCursor: data.nextCursor || null');
        lines.push('  };');
        lines.push('}');
        exportsList.push('search: search');
      }

      if (has('lyrics')) {
        lines.push('');
        lines.push('// ' + t('gen.code.lyricsHook', 'On-demand cloud lyrics search hook'));
        lines.push('async function searchLyrics(ctx, req) {');
        lines.push("  var q = encodeURIComponent((req.title || '') + ' ' + (req.artist || ''));");
        lines.push("  var res = await ctx.http.request({ method: 'GET', url: 'https://" + primaryHost + "/v1/lyrics?q=' + q });");
        lines.push("  var rows = JSON.parse(res.text || '[]');");
        lines.push('  return rows.map(function (row) {');
        lines.push('    return { externalId: row.id ? String(row.id) : null, title: row.title || req.title, artist: row.artist || req.artist, syncedLyrics: row.lrc || null, plainLyrics: row.plain || null };');
        lines.push('  });');
        lines.push('}');
        exportsList.push('searchLyrics: searchLyrics');
      }

      if (has('qr_login')) {
        lines.push('');
        lines.push('// ' + t('gen.code.qrHooks', 'QR code login session start & polling hooks'));
        lines.push('async function startQrLogin(ctx) {');
        lines.push("  var res = await ctx.http.request({ method: 'POST', url: 'https://" + primaryHost + "/v1/auth/qr/start' });");
        lines.push("  var d = JSON.parse(res.text || '{}');");
        lines.push('  return { sessionId: String(d.sessionId), qrContent: String(d.qrUrl), pollIntervalMs: 2000 };');
        lines.push('}');
        lines.push('');
        lines.push('async function pollQrLogin(ctx, req) {');
        lines.push("  var res = await ctx.http.request({ method: 'GET', url: 'https://" + primaryHost + "/v1/auth/qr/poll?id=' + encodeURIComponent(req.sessionId) });");
        lines.push("  var d = JSON.parse(res.text || '{}');");
        lines.push('  return { status: d.status, cookie: d.cookie || null, accountName: d.accountName || null };');
        lines.push('}');
        exportsList.push('startQrLogin: startQrLogin', 'pollQrLogin: pollQrLogin');
      }

      lines.push('');
      lines.push('module.exports = {');
      lines.push('  ' + exportsList.join(',\n  '));
      lines.push('};');

      var slug = id.split('.').pop().replace(/[^a-z0-9_-]/gi, '') || 'custom-ext';
      var file = slug + '.musico.js';
      outCode.innerHTML = highlightJs(lines.join('\n'));

      var cmd = 'node docs/extensions/tools/mock-runner.mjs ' + file + ' ';
      if (has('search')) cmd += 'search "Yoasobi" --kind track --limit 10';
      else if (has('lyrics')) cmd += 'search-lyrics "Idol" --artist "YOASOBI"';
      else if (has('playlist') || has('tree')) cmd += 'can-handle "https://' + primaryHost + '/playlist/demo_1"';
      else cmd += 'resolve-stream "track_1"';
      outCmd.innerHTML = '<span class="tok-cm"># ' + escHtml(t('gen.cli.header', 'Run locally with mock-runner.mjs (Node 18+)')) + '</span>\n' + escHtml(cmd);
      dlBtn.dataset.filename = file;
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        idInput.value = 'com.example.musico.starter';
        nameInput.value = 'My Cozy Source';
        badgeInput.value = 'CozyExt';
        hostsInput.value = 'api.music.example.com, *.cdn.music.example.com';
        var defaults = ['playlist', 'stream', 'search', 'cookie'];
        capInputs.forEach(function (cb) { cb.checked = defaults.indexOf(cb.value) !== -1; });
        try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) {}
        buildCode();
      });
    }

    [idInput, nameInput, badgeInput, hostsInput].forEach(function (inp) {
      inp.addEventListener('input', buildCode);
    });
    capInputs.forEach(function (cb) {
      cb.addEventListener('change', buildCode);
    });

    dlBtn.addEventListener('click', function () {
      var blob = new Blob([outCode.textContent], { type: 'application/javascript;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      var fname = dlBtn.dataset.filename || 'extension.musico.js';
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(t('toast.downloaded', 'Downloaded {file} ♪').replace('{file}', fname));
    });

    buildCode();
    onLangChange(buildCode);
  }

  /* ── Docs Mechanical Tape Counter + Cmd+K Palette ────────────────────── */
  function initDocsTools() {
    var counters = document.querySelectorAll('[data-tape-counter]');
    if (counters.length) {
      var updateCounter = function () {
        var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        var val = Math.min(999, Math.max(0, Math.round((window.scrollY / max) * 999)));
        var str = String(val).padStart(4, '0');
        counters.forEach(function (el) { el.textContent = str; });
      };
      updateCounter();
      window.addEventListener('scroll', updateCounter, { passive: true });
    }

    var mobileToc = document.querySelector('.docs-mobile-toc');
    if (mobileToc) {
      mobileToc.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () {
          mobileToc.open = false;
        });
      });
    }

    var palette = document.getElementById('docs-palette');
    if (!palette) return;
    var input = palette.querySelector('[data-palette-input]');
    var listEl = palette.querySelector('[data-palette-list]');
    var closeBtn = palette.querySelector('[data-palette-close]');
    var activeIndex = 0;

    function collectItems() {
      var items = [];
      document.querySelectorAll('.docs-main section[id] h2, .docs-main section[id] .guide-subhead').forEach(function (h) {
        var sec = h.closest('section[id]');
        if (!sec) return;
        items.push({
          title: h.textContent.trim(),
          id: sec.id,
          kind: h.tagName === 'H2' ? '#' + sec.id : 'sub'
        });
      });
      return items;
    }

    function renderPalette(q) {
      var query = (q || '').toLowerCase().trim();
      var items = collectItems().filter(function (it) {
        return !query || it.title.toLowerCase().indexOf(query) !== -1 || it.id.indexOf(query) !== -1;
      }).slice(0, 14);

      if (!items.length) {
        listEl.innerHTML = '<div style="padding:10px;color:var(--ink-muted);">No matching section</div>';
        return;
      }
      activeIndex = Math.min(activeIndex, items.length - 1);
      listEl.innerHTML = items.map(function (it, idx) {
        return '<button type="button" class="palette-item' + (idx === activeIndex ? ' active' : '') + '" data-jump-id="' + it.id + '">' +
          '<span>' + escHtml(it.title) + '</span><small>' + escHtml(it.kind) + '</small></button>';
      }).join('');

      listEl.querySelectorAll('[data-jump-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var target = document.getElementById(btn.getAttribute('data-jump-id'));
          palette.close();
          if (target) target.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth' });
        });
      });
    }

    function openPalette() {
      activeIndex = 0;
      input.value = '';
      renderPalette('');
      if (typeof palette.showModal === 'function') palette.showModal();
      input.focus();
    }

    document.querySelectorAll('[data-palette-open]').forEach(function (btn) {
      btn.addEventListener('click', openPalette);
    });
    if (closeBtn) closeBtn.addEventListener('click', function () { palette.close(); });
    palette.addEventListener('click', function (e) {
      if (e.target === palette) palette.close();
    });
    input.addEventListener('input', function () {
      activeIndex = 0;
      renderPalette(input.value);
    });
    input.addEventListener('keydown', function (e) {
      var btns = listEl.querySelectorAll('[data-jump-id]');
      if (!btns.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIndex = (activeIndex + 1) % btns.length;
        renderPalette(input.value);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIndex = (activeIndex - 1 + btns.length) % btns.length;
        renderPalette(input.value);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        btns[activeIndex].click();
      }
    });

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (palette.open) palette.close();
        else openPalette();
      }
    });
  }

  /* ── Header Scroll, Mobile Drawer & Scroll Spy ───────────────────────── */
  function initChrome() {
    var header = document.querySelector('.site-header');
    if (header && !header.classList.contains('site-header--solid')) {
      var onScroll = function () {
        header.classList.toggle('scrolled', window.scrollY > 18);
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    var menuBtn = document.getElementById('mobile-menu-btn');
    var drawer = document.getElementById('mobile-drawer');
    if (menuBtn && drawer) {
      var closeDrawer = function () {
        drawer.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
      };
      menuBtn.addEventListener('click', function () {
        var open = !drawer.classList.contains('open');
        drawer.classList.toggle('open', open);
        menuBtn.setAttribute('aria-expanded', String(open));
        document.body.style.overflow = open ? 'hidden' : '';
      });
      drawer.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', closeDrawer);
      });
      drawer.addEventListener('click', function (e) {
        if (e.target === drawer) closeDrawer();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && drawer.classList.contains('open')) closeDrawer();
      });
    }

    var links = Array.prototype.slice.call(document.querySelectorAll('.sidebar-nav a[href^="#"]'));
    if (links.length && 'IntersectionObserver' in window) {
      var map = new Map();
      links.forEach(function (a) {
        var sec = document.querySelector(a.getAttribute('href'));
        if (sec) map.set(sec, a);
      });
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            links.forEach(function (l) { l.classList.remove('active'); });
            var active = map.get(entry.target);
            if (active) active.classList.add('active');
          }
        });
      }, { rootMargin: '-20% 0px -65% 0px' });
      map.forEach(function (_, sec) { io.observe(sec); });
    }
  }

  /* ── Sliding Active Pill + Arrow-Key Tablist Navigation ──────────────── */
  function initSlidingPills() {
    var groups = document.querySelectorAll('.segmented');
    if (!groups.length) return;

    var pills = [];
    groups.forEach(function (group) {
      var pill = document.createElement('span');
      pill.className = 'segmented-pill';
      pill.setAttribute('aria-hidden', 'true');
      group.insertBefore(pill, group.firstChild);
      group.classList.add('has-pill');
      pills.push({ group: group, pill: pill });

      // ArrowLeft / ArrowRight keyboard support on tablists
      var tabs = Array.prototype.slice.call(group.querySelectorAll('button[role="tab"]'));
      if (tabs.length) {
        tabs.forEach(function (tab, idx) {
          tab.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault();
              var next = e.key === 'ArrowRight'
                ? tabs[(idx + 1) % tabs.length]
                : tabs[(idx - 1 + tabs.length) % tabs.length];
              next.focus();
              next.click();
            }
          });
        });
      }
    });

    function syncAll() {
      pills.forEach(function (entry) {
        var active = entry.group.querySelector('button[aria-selected="true"]');
        if (!active) return;
        entry.pill.style.width = active.offsetWidth + 'px';
        entry.pill.style.height = active.offsetHeight + 'px';
        entry.pill.style.top = active.offsetTop + 'px';
        entry.pill.style.transform = 'translate3d(' + active.offsetLeft + 'px, 0, 0)';
      });
    }

    window.__syncPills = syncAll;
    window.addEventListener('resize', syncAll, { passive: true });
    if (typeof ResizeObserver === 'function') {
      var ro = new ResizeObserver(syncAll);
      pills.forEach(function (entry) { ro.observe(entry.group); });
    }
    onLangChange(function () {
      requestAnimationFrame(syncAll);
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncAll);
    }
    requestAnimationFrame(syncAll);
  }

  /* ── Bulletproof Scroll-Triggered Reveals (Slow & Tactile) ───────────── */
  function initScrollReveals() {
    if (isReducedMotion() || !('IntersectionObserver' in window)) return;
    var groups = document.querySelectorAll('.bento-grid, .portal-grid, .download-grid, .guide-dl-grid');
    if (!groups.length) return;

    var targets = [];
    groups.forEach(function (g) {
      var children = Array.prototype.slice.call(g.children);
      children.forEach(function (el, idx) {
        var rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 1.05) return;
        el.style.setProperty('--reveal-delay', Math.min(idx * 120, 480) + 'ms');
        el.classList.add('reveal-ready');
        targets.push(el);
      });
    });

    if (!targets.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '60px 0px 60px 0px' });

    targets.forEach(function (el) { io.observe(el); });

    // Safety sweep: ensure anything above, inside, or jumped past reveals cleanly
    var sweep = function () {
      targets.forEach(function (el) {
        if (el.classList.contains('is-visible')) return;
        var rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight + 360) {
          el.classList.add('is-visible');
          io.unobserve(el);
        }
      });
    };
    var revealAll = function () {
      targets.forEach(function (el) {
        el.classList.add('is-visible');
        io.unobserve(el);
      });
    };
    document.addEventListener('click', function (e) {
      var link = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (link) revealAll();
    });
    window.addEventListener('hashchange', revealAll);
    window.addEventListener('scroll', sweep, { passive: true });
    window.addEventListener('scrollend', sweep, { passive: true });
  }

  /* ── Directional View Transitions + Scroll Fallback ──────────────────── */
  function pageOrderFromPath(pathname) {
    if (!pathname) return 0;
    if (pathname.indexOf('/guide') !== -1) return 1;
    if (pathname.indexOf('/developers') !== -1) return 2;
    if (pathname.indexOf('/404') !== -1) return 3;
    return 0;
  }

  function applyDirectionType(vt, fromPath, toPath) {
    if (!vt || !vt.types || typeof vt.types.add !== 'function') return;
    var fromOrd = pageOrderFromPath(fromPath);
    var toOrd = pageOrderFromPath(toPath);
    vt.types.add(toOrd < fromOrd ? 'nav-back' : 'nav-forward');
  }

  function initPageTransitions() {
    var root = document.documentElement;
    var hasNativeMpaVT = 'onpagereveal' in window;

    if (hasNativeMpaVT && !isReducedMotion()) {
      window.addEventListener('pageswap', function (e) {
        if (!e.viewTransition) return;
        var fromUrl = e.activation && e.activation.from ? e.activation.from.url : location.href;
        var toUrl = e.activation && e.activation.entry ? e.activation.entry.url : '';
        try {
          applyDirectionType(e.viewTransition, new URL(fromUrl).pathname, toUrl ? new URL(toUrl).pathname : location.pathname);
        } catch (err) {}
      });
      window.addEventListener('pagereveal', function (e) {
        if (!e.viewTransition) return;
        var fromUrl = e.activation && e.activation.from ? e.activation.from.url : '';
        try {
          var fromPath = fromUrl ? new URL(fromUrl).pathname : '';
          if (fromPath) applyDirectionType(e.viewTransition, fromPath, location.pathname);
          else if (e.viewTransition.types && typeof e.viewTransition.types.add === 'function') e.viewTransition.types.add('nav-forward');
        } catch (err) {}
      });
    }

    if (!hasNativeMpaVT && !isReducedMotion()) {
      try {
        if (sessionStorage.getItem('musico-nav-enter') === '1') {
          sessionStorage.removeItem('musico-nav-enter');
          root.classList.add('page-entering');
          setTimeout(function () { root.classList.remove('page-entering'); }, 280);
        }
      } catch (e) {}

      document.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var a = e.target && e.target.closest ? e.target.closest('a[data-internal-link]') : null;
        if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
        var dest;
        try { dest = new URL(a.href, location.href); } catch (err) { return; }
        if (dest.origin !== location.origin || dest.pathname === location.pathname) return;
        e.preventDefault();
        root.classList.add('page-leaving');
        try { sessionStorage.setItem('musico-nav-enter', '1'); } catch (err) {}
        setTimeout(function () { location.href = dest.href; }, 120);
      });
    }

    window.addEventListener('pageshow', function (e) {
      root.classList.remove('page-leaving');
      root.classList.remove('is-booting');
      if (e.persisted) {
        var savedTheme = localStorage.getItem('musico-theme');
        var sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        applyTheme(savedTheme || (sysDark ? 'dark' : 'light'), false);
        var params = new URLSearchParams(location.search);
        var qLang = params.get('lang');
        if (qLang === 'jp') qLang = 'ja';
        var desiredLang = qLang || localStorage.getItem('musico-lang') || 'en';
        if (desiredLang !== currentLang) setLanguage(desiredLang);
      }
    });
  }

  /* ── Header Scroll Hairline, Click Ring Ripples & J-Card 3D Tilt ─────── */
  function initScrollProgressAndInteractions() {
    var barEl = document.querySelector('.scroll-progress-bar');
    if (barEl) {
      var progressRaf = 0;
      var updateBar = function () {
        progressRaf = 0;
        var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        var ratio = Math.max(0, Math.min(1, window.scrollY / docH));
        barEl.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      };
      window.addEventListener('scroll', function () {
        if (!progressRaf) progressRaf = requestAnimationFrame(updateBar);
      }, { passive: true });
      window.addEventListener('resize', updateBar, { passive: true });
      updateBar();
    }

    if (!isReducedMotion()) {
      document.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.btn-primary') : null;
        if (!btn || typeof btn.animate !== 'function') return;
        var rect = btn.getBoundingClientRect();
        var size = Math.max(rect.width, rect.height) * 1.4;
        var x = (e.clientX ? e.clientX - rect.left : rect.width / 2) - size / 2;
        var y = (e.clientY ? e.clientY - rect.top : rect.height / 2) - size / 2;
        var ring = document.createElement('span');
        ring.className = 'click-ring';
        ring.style.width = size + 'px';
        ring.style.height = size + 'px';
        ring.style.left = x + 'px';
        ring.style.top = y + 'px';
        btn.appendChild(ring);
        var anim = ring.animate([
          { transform: 'scale(0.15)', opacity: 0.65 },
          { transform: 'scale(1.25)', opacity: 0 }
        ], { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        anim.onfinish = function () { ring.remove(); };
      });

      var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (finePointer) {
        document.querySelectorAll('.portal-card').forEach(function (card) {
          if (!card.querySelector('.tilt-sheen')) {
            var sheen = document.createElement('span');
            sheen.className = 'tilt-sheen';
            sheen.setAttribute('aria-hidden', 'true');
            card.insertBefore(sheen, card.firstChild);
          }
          card.addEventListener('pointermove', function (e) {
            var r = card.getBoundingClientRect();
            var px = (e.clientX - r.left) / r.width;
            var py = (e.clientY - r.top) / r.height;
            var rx = (0.5 - py) * 7;
            var ry = (px - 0.5) * 7;
            card.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-2px)';
            card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
            card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
          });
          card.addEventListener('pointerleave', function () {
            card.style.transform = '';
          });
        });
      }
    }
  }

  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    initFloatingBackground();
    initTheme();
    initMascots();
    initChrome();
    initCopyButtons();
    initCassettePlayer();
    initPlatformSwitcher();
    initBentoDemos();
    initDownloadsAndLiner();
    initLatestDownloads();
    initInstallTabs();
    initStarterGenerator();
    initDocsTools();
    initSlidingPills();
    initScrollReveals();
    initScrollProgressAndInteractions();
    initI18n();
    initPageTransitions();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          document.documentElement.classList.remove('is-booting');
        });
      });
    } else {
      document.documentElement.classList.remove('is-booting');
    }
  }

  if (document.readyState !== 'loading' || document.querySelector('main, .docs-shell')) {
    boot();
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
