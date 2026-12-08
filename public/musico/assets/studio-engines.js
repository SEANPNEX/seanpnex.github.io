/* ============================================================================
   Musico Studio Engines — Pure Studio Editorial Interactive Runtime
   - Pattern 11: WebGL2 Fluted Glass Editorial Hero (+ HiDPI Canvas2D fallback)
   - Pattern 07: Living Particle Feature Cards (Canvas2D soft-body physics)
   - Pattern 12: Spatial Micro-Surfaces (3D Fanned Deck + Viewport-Portal Phone)
   - Pattern 10: Architectural Side Navigation Drawer + GPU-Gliding Rail Pill
   Strict 0fps idle sleep, DPR <= 2, pointer gating, and reduced-motion parity.
   ============================================================================ */
(function () {
  'use strict';

  var reducedMotionMQ = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  var finePointerMQ = window.matchMedia
    ? window.matchMedia('(hover: hover) and (pointer: fine)')
    : { matches: false };

  function isReducedMotion() {
    return Boolean(reducedMotionMQ && reducedMotionMQ.matches);
  }

  function isFinePointer() {
    return Boolean(finePointerMQ && finePointerMQ.matches);
  }

  function getTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function t(key, fallback) {
    if (window.MusicoApp && typeof window.MusicoApp.t === 'function') {
      return window.MusicoApp.t(key, fallback);
    }
    return fallback !== undefined ? fallback : key;
  }

  function onThemeChange(fn) {
    if (window.MusicoApp && typeof window.MusicoApp.onThemeChange === 'function') {
      window.MusicoApp.onThemeChange(fn);
      return;
    }
    if (typeof MutationObserver === 'function') {
      var last = getTheme();
      var mo = new MutationObserver(function () {
        var next = getTheme();
        if (next !== last) {
          last = next;
          fn(next);
        }
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }

  function onLangChange(fn) {
    if (window.MusicoApp && typeof window.MusicoApp.onLangChange === 'function') {
      window.MusicoApp.onLangChange(fn);
    }
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function wrapSigned(diff, n) {
    var half = n / 2;
    var r = ((diff + half) % n + n) % n - half;
    return r;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var k = Math.imul(a ^ (a >>> 15), 1 | a);
      k = (k + Math.imul(k ^ (k >>> 7), 61 | k)) ^ k;
      return ((k ^ (k >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ==========================================================================
     1. PATTERN 11 — WEBGL2 FLUTED GLASS EDITORIAL HERO
     ========================================================================== */
  function initFlutedHero() {
    var canvas = document.getElementById('fluted-hero-canvas');
    if (!canvas) return;
    var stage = canvas.closest('.hero-stage') || canvas.parentElement;

    var SCENE_W = 1200;
    var SCENE_H = 800;
    var sceneCache = {};

    function addSubtleGrain(ctx, w, h, strength, seed) {
      var img = ctx.getImageData(0, 0, w, h);
      var d = img.data;
      var s = seed >>> 0;
      for (var i = 0; i < d.length; i += 4) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        var n = ((s >>> 24) / 255 - 0.5) * strength;
        d[i] = clamp(d[i] + n, 0, 255);
        d[i + 1] = clamp(d[i + 1] + n, 0, 255);
        d[i + 2] = clamp(d[i + 2] + n, 0, 255);
      }
      ctx.putImageData(img, 0, 0);
    }

    function buildAtmosphericScene(polarity) {
      if (sceneCache[polarity]) return sceneCache[polarity];
      var c = document.createElement('canvas');
      c.width = SCENE_W;
      c.height = SCENE_H;
      var ctx = c.getContext('2d');
      var w = SCENE_W;
      var h = SCENE_H;

      if (polarity === 'dark') {
        // Matte Obsidian + Slate-Emerald Dusk + Restrained Champagne Rim
        var bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#0B0C0F');
        bg.addColorStop(0.45, '#11161D');
        bg.addColorStop(0.80, '#102421');
        bg.addColorStop(1, '#0C1216');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Deep emerald-slate studio horizon glow on right half
        var emeraldGlow = ctx.createRadialGradient(w * 0.74, h * 0.44, 30, w * 0.74, h * 0.46, w * 0.46);
        emeraldGlow.addColorStop(0, 'rgba(34, 197, 139, 0.34)');
        emeraldGlow.addColorStop(0.42, 'rgba(20, 92, 72, 0.24)');
        emeraldGlow.addColorStop(1, 'rgba(11, 12, 15, 0)');
        ctx.fillStyle = emeraldGlow;
        ctx.fillRect(0, 0, w, h);

        // Warm champagne architectural softbox pillar
        var amberPillar = ctx.createRadialGradient(w * 0.88, h * 0.26, 20, w * 0.86, h * 0.34, w * 0.32);
        amberPillar.addColorStop(0, 'rgba(240, 154, 88, 0.30)');
        amberPillar.addColorStop(0.50, 'rgba(185, 85, 36, 0.14)');
        amberPillar.addColorStop(1, 'rgba(11, 12, 15, 0)');
        ctx.fillStyle = amberPillar;
        ctx.fillRect(0, 0, w, h);

        // Sculptural dark architectural diagonal shadow band
        var arch = ctx.createLinearGradient(w * 0.42, 0, w * 0.82, h);
        arch.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
        arch.addColorStop(0.48, 'rgba(229, 202, 166, 0.12)');
        arch.addColorStop(0.56, 'rgba(10, 12, 16, 0.48)');
        arch.addColorStop(1, 'rgba(10, 12, 16, 0)');
        ctx.fillStyle = arch;
        ctx.fillRect(0, 0, w, h);

        // Subtle lower-left cool slate reflection
        var leftWash = ctx.createRadialGradient(w * 0.16, h * 0.76, 20, w * 0.18, h * 0.76, w * 0.36);
        leftWash.addColorStop(0, 'rgba(84, 112, 146, 0.22)');
        leftWash.addColorStop(1, 'rgba(11, 12, 15, 0)');
        ctx.fillStyle = leftWash;
        ctx.fillRect(0, 0, w, h);

        addSubtleGrain(ctx, w, h, 6, 4041);
      } else {
        // Warm Mineral Porcelain + Sunlit Alabaster + Champagne-Amber Softbox
        var lbg = ctx.createLinearGradient(0, 0, w, h);
        lbg.addColorStop(0, '#F5F4F1');
        lbg.addColorStop(0.42, '#EFECE5');
        lbg.addColorStop(0.78, '#E4DBD0');
        lbg.addColorStop(1, '#D8CEBF');
        ctx.fillStyle = lbg;
        ctx.fillRect(0, 0, w, h);

        // Warm sunlit amber-terracotta architectural sweep behind right-hand visual
        var warmSweep = ctx.createRadialGradient(w * 0.78, h * 0.36, 24, w * 0.76, h * 0.42, w * 0.45);
        warmSweep.addColorStop(0, 'rgba(240, 124, 52, 0.44)');
        warmSweep.addColorStop(0.42, 'rgba(224, 156, 94, 0.28)');
        warmSweep.addColorStop(0.75, 'rgba(202, 178, 150, 0.12)');
        warmSweep.addColorStop(1, 'rgba(245, 244, 241, 0)');
        ctx.fillStyle = warmSweep;
        ctx.fillRect(0, 0, w, h);

        // Sculptural travertine architectural diagonal plane
        var travertine = ctx.createLinearGradient(w * 0.44, h * 0.08, w * 0.92, h * 0.88);
        travertine.addColorStop(0, 'rgba(255, 253, 248, 0.56)');
        travertine.addColorStop(0.46, 'rgba(198, 168, 136, 0.30)');
        travertine.addColorStop(0.55, 'rgba(84, 72, 62, 0.16)');
        travertine.addColorStop(1, 'rgba(245, 244, 241, 0)');
        ctx.fillStyle = travertine;
        ctx.fillRect(0, 0, w, h);

        // Quiet sage-mineral counter-tone on lower right
        var sageMist = ctx.createRadialGradient(w * 0.62, h * 0.84, 20, w * 0.62, h * 0.84, w * 0.38);
        sageMist.addColorStop(0, 'rgba(46, 158, 114, 0.16)');
        sageMist.addColorStop(1, 'rgba(245, 244, 241, 0)');
        ctx.fillStyle = sageMist;
        ctx.fillRect(0, 0, w, h);

        addSubtleGrain(ctx, w, h, 5, 3031);
      }

      sceneCache[polarity] = c;
      return c;
    }

    var VERT_SRC = [
      '#version 300 es',
      'precision highp float;',
      'const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));',
      'out vec2 vUv;',
      'void main() {',
      '  vec2 p = POS[gl_VertexID];',
      '  vUv = p * 0.5 + 0.5;',
      '  gl_Position = vec4(p, 0.0, 1.0);',
      '}'
    ].join('\n');

    var FRAG_SRC = [
      '#version 300 es',
      'precision highp float;',
      'in vec2 vUv;',
      'out vec4 fragColor;',
      'uniform sampler2D uTex;',
      'uniform vec2 uResolution;',
      'uniform vec2 uFocus;',
      'uniform float uFlutes;',
      'uniform float uRefract;',
      'uniform float uFocusRadius;',
      'uniform float uDispersion;',
      'uniform float uFolds;',
      'uniform float uLightPhase;',
      '',
      'float hash11(float p) {',
      '  p = fract(p * 0.1031);',
      '  p *= p + 33.33;',
      '  p *= p + p;',
      '  return fract(p);',
      '}',
      '',
      'vec2 coverUv(vec2 localUv, float paneAspect, float texAspect) {',
      '  vec2 uv = localUv;',
      '  if (paneAspect > texAspect) {',
      '    float scale = texAspect / paneAspect;',
      '    uv.y = (uv.y - 0.5) * scale + 0.5;',
      '  } else {',
      '    float scale = paneAspect / texAspect;',
      '    uv.x = (uv.x - 0.5) * scale + 0.5;',
      '  }',
      '  return clamp(uv, vec2(0.001), vec2(0.999));',
      '}',
      '',
      'vec3 renderFlutedGlass(vec2 paneUv, vec2 screenUv, float fluteScale) {',
      '  float d = length((paneUv - uFocus) * vec2(1.12, 0.90));',
      '  float periph = smoothstep(uFocusRadius * 0.42, uFocusRadius * 1.82, d);',
      '  float flutesEff = max(28.0, uFlutes * fluteScale);',
      '  float ribPos = screenUv.x * flutesEff;',
      '  float ribIdx = floor(ribPos);',
      '  float uRaw = fract(ribPos) * 2.0 - 1.0;',
      '  float ribHash = hash11(ribIdx);',
      '  float uMod = clamp(uRaw * (0.96 + 0.08 * ribHash), -1.0, 1.0);',
      '  float nx = sin(uMod * 1.5707963);',
      '  float ribWidth = 1.0 / flutesEff;',
      '  float dxLens = -nx * ribWidth * (0.18 + 2.20 * pow(periph, 1.2) * uRefract);',
      '  float dxWave = sin(paneUv.y * 4.8 + ribHash * 6.2831853 + uLightPhase * 0.55) * 0.004 * periph * uRefract',
      '               + nx * 0.011 * periph * periph * uRefract;',
      '  float baseX = paneUv.x + dxLens + dxWave;',
      '  float vySpan = (0.0012 + 0.21 * pow(periph, 1.38)) * uRefract * (0.84 + 0.34 * ribHash);',
      '  float disp = 0.011 * pow(periph, 1.72) * uDispersion * (0.35 + 0.65 * abs(nx));',
      '  float horizSpread = ribWidth * 0.82 * pow(periph, 1.45) * uRefract;',
      '',
      '  vec3 accum = vec3(0.0);',
      '  float wSum = 0.0;',
      '  for (int k = -6; k <= 6; k++) {',
      '    float fk = float(k) / 6.0;',
      '    float w = exp(-0.5 * (fk / 0.44) * (fk / 0.44));',
      '    float sy = clamp(paneUv.y + fk * vySpan, 0.001, 0.999);',
      '    float jitterX = horizSpread * (fract(float(k) * 0.37 + ribHash) - 0.5);',
      '    float sx = baseX + jitterX;',
      '    float r = texture(uTex, vec2(clamp(sx + disp, 0.001, 0.999), sy)).r;',
      '    float g = texture(uTex, vec2(clamp(sx,        0.001, 0.999), sy)).g;',
      '    float b = texture(uTex, vec2(clamp(sx - disp, 0.001, 0.999), sy)).b;',
      '    accum += vec3(r, g, b) * w;',
      '    wSum += w;',
      '  }',
      '  vec3 col = accum / wSum;',
      '',
      '  float luma = dot(col, vec3(0.299, 0.587, 0.114));',
      '  float grooveDepth = (0.085 + 0.095 * periph) * (0.75 + 0.30 * luma);',
      '  float groove = 1.0 - grooveDepth * smoothstep(0.74, 1.0, abs(uRaw));',
      '  col *= groove;',
      '',
      '  float ridge = pow(max(0.0, cos((uRaw + 0.22) * 1.95)), 5.0) * (0.045 + 0.075 * periph);',
      '  float edgeRim = pow(smoothstep(0.56, 0.95, abs(uRaw)), 2.2) * (0.02 + 0.045 * periph);',
      '  vec3 glassSheenTint = mix(vec3(0.94, 0.97, 1.0), vec3(1.0, 0.96, 0.89), clamp(luma + 0.2, 0.0, 1.0));',
      '  col += glassSheenTint * (ridge * (0.45 + 0.65 * luma) + edgeRim * 0.72);',
      '',
      '  float edgeDist = abs(screenUv.x - 0.5) * 2.0;',
      '  float edgeWeight = smoothstep(0.36, 0.98, edgeDist);',
      '  float pillarA = pow(0.5 + 0.5 * sin(screenUv.x * 15.5 + uLightPhase * 1.05 + 0.65), 2.4);',
      '  float pillarB = pow(0.5 + 0.5 * cos(screenUv.x * 26.0 - uLightPhase * 0.82 + 2.05), 3.0);',
      '  float pillarC = pow(0.5 + 0.5 * sin(screenUv.x * 41.0 + uLightPhase * 0.62 - 0.85), 3.6);',
      '  float verticalRibbon = 0.64 + 0.36 * sin(paneUv.y * 3.1 + ribHash * 4.8 + uLightPhase * 0.42);',
      '  float ribSpecular = 0.45 + 0.55 * pow(max(0.0, 1.0 - abs(uRaw + 0.14)), 1.8);',
      '  float causticEnvelope = edgeWeight * (0.46 * pillarA + 0.34 * pillarB + 0.20 * pillarC + 0.24 * pow(edgeWeight, 1.4));',
      '  float foldAmt = causticEnvelope * verticalRibbon * ribSpecular * uFolds;',
      '',
      '  vec3 warmPrism = vec3(1.08, 0.96, 0.82);',
      '  vec3 coolPrism = vec3(0.84, 0.95, 1.08);',
      '  vec3 prismEdge = mix(warmPrism, coolPrism, smoothstep(-0.55, 0.55, nx));',
      '  vec3 pillarTint = mix(vec3(1.0, 0.96, 0.89), vec3(0.97, 0.95, 0.99), smoothstep(0.65, 0.92, luma)) * prismEdge;',
      '  float boost = mix(0.34, 0.22, smoothstep(0.55, 0.9, luma));',
      '  col += pillarTint * foldAmt * boost;',
      '',
      '  col = col / (vec3(1.0) + max(vec3(0.0), col - vec3(0.86)) * 0.62);',
      '  return clamp(col, 0.0, 1.0);',
      '}',
      '',
      'void main() {',
      '  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);',
      '  float canvasAspect = uResolution.x / max(uResolution.y, 1.0);',
      '  vec2 sceneUv = coverUv(uv, canvasAspect, 1.5);',
      '  float fluteScale = canvasAspect > 1.25 ? 1.35 : 0.88;',
      '  vec3 col = renderFlutedGlass(sceneUv, uv, fluteScale);',
      '  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;',
      '  col = clamp(col + ign * (3.0 / 255.0), 0.0, 1.0);',
      '  fragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');

    var gl = null;
    var ctx2d = null;
    var isWebGL = false;
    var contextLost = false;
    var program = null;
    var vao = null;
    var tex = null;
    var uniforms = {};
    var sourceCanvas = null;

    function compileShader(g, type, src) {
      var sh = g.createShader(type);
      g.shaderSource(sh, src);
      g.compileShader(sh);
      if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) {
        var log = g.getShaderInfoLog(sh);
        g.deleteShader(sh);
        throw new Error(log || 'Shader compile error');
      }
      return sh;
    }

    function initGL() {
      isWebGL = false;
      try {
        gl = canvas.getContext('webgl2', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          preserveDrawingBuffer: false,
          powerPreference: 'default'
        });
        if (!gl) throw new Error('No WebGL2');
        var vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
        var fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
        var prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          throw new Error(gl.getProgramInfoLog(prog) || 'Link failed');
        }
        program = prog;
        vao = gl.createVertexArray();
        tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        var names = ['uTex', 'uResolution', 'uFocus', 'uFlutes', 'uRefract', 'uFocusRadius', 'uDispersion', 'uFolds', 'uLightPhase'];
        uniforms = {};
        for (var i = 0; i < names.length; i++) {
          uniforms[names[i]] = gl.getUniformLocation(prog, names[i]);
        }
        isWebGL = true;
      } catch (_err) {
        isWebGL = false;
        gl = null;
        ctx2d = canvas.getContext('2d');
      }
    }

    function uploadThemeTexture() {
      sourceCanvas = buildAtmosphericScene(getTheme());
      if (!isWebGL || !gl || contextLost) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    }

    var state = {
      focusX: 0.66,
      focusY: 0.46,
      targetFocusX: 0.66,
      targetFocusY: 0.46,
      lightPhase: 0.12,
      targetLightPhase: 0.12,
      rafId: null,
      lastTime: 0,
      visible: true
    };

    function syncSize() {
      if (!stage) return;
      var rect = stage.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var pw = Math.max(2, Math.round(rect.width * dpr));
      var ph = Math.max(2, Math.round(rect.height * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
    }

    function renderFallback2D() {
      if (!ctx2d || !sourceCanvas) return;
      var w = canvas.width;
      var h = canvas.height;
      if (w < 2 || h < 2) return;
      ctx2d.clearRect(0, 0, w, h);
      var flutes = w > h * 1.2 ? 92 : 52;
      var ribW = w / flutes;
      var dark = getTheme() === 'dark';

      for (var i = 0; i < flutes; i++) {
        var x0 = i * ribW;
        var xn = (i + 0.5) / flutes;
        var distX = Math.abs(xn - state.focusX) * 1.15;
        var periph = clamp((distX - 0.12) / 0.55, 0.08, 1);
        var srcX = clamp((xn + Math.sin(i * 1.7 + state.lightPhase) * 0.008 * periph) * sourceCanvas.width, 0, sourceCanvas.width - 4);
        var sliceW = Math.max(2, (sourceCanvas.width / flutes) * (1 + periph * 1.1));
        ctx2d.drawImage(sourceCanvas, Math.max(0, srcX - sliceW * 0.5), 0, sliceW, sourceCanvas.height, x0, 0, ribW + 0.6, h);

        ctx2d.fillStyle = dark
          ? 'rgba(0, 0, 0, ' + (0.14 + 0.10 * periph).toFixed(3) + ')'
          : 'rgba(17, 18, 22, ' + (0.05 + 0.06 * periph).toFixed(3) + ')';
        ctx2d.fillRect(x0, 0, Math.max(1, ribW * 0.15), h);

        ctx2d.fillStyle = dark
          ? 'rgba(255, 250, 242, ' + (0.04 + 0.06 * periph).toFixed(3) + ')'
          : 'rgba(255, 255, 255, ' + (0.09 + 0.10 * periph).toFixed(3) + ')';
        ctx2d.fillRect(x0 + ribW * 0.28, 0, Math.max(1, ribW * 0.22), h);
      }
    }

    function renderFrame() {
      if (contextLost || !sourceCanvas) return;
      var w = canvas.width;
      var h = canvas.height;
      if (w < 2 || h < 2) return;

      if (isWebGL && gl) {
        gl.viewport(0, 0, w, h);
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(uniforms.uTex, 0);
        gl.uniform2f(uniforms.uResolution, w, h);
        gl.uniform2f(uniforms.uFocus, state.focusX, state.focusY);
        gl.uniform1f(uniforms.uFlutes, 84.0);
        gl.uniform1f(uniforms.uRefract, 0.72);
        gl.uniform1f(uniforms.uFocusRadius, 0.36);
        gl.uniform1f(uniforms.uDispersion, 0.38);
        gl.uniform1f(uniforms.uFolds, 0.58);
        gl.uniform1f(uniforms.uLightPhase, state.lightPhase);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        renderFallback2D();
      }
    }

    function stopLoop() {
      if (state.rafId !== null) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
    }

    function wakeLoop() {
      if (contextLost || document.hidden || !state.visible) return;
      if (isReducedMotion()) {
        state.focusX = state.targetFocusX;
        state.focusY = state.targetFocusY;
        state.lightPhase = state.targetLightPhase;
        renderFrame();
        return;
      }
      if (state.rafId !== null) return;
      state.lastTime = performance.now();
      state.rafId = requestAnimationFrame(tick);
    }

    function tick(now) {
      if (contextLost || document.hidden || !state.visible || isReducedMotion()) {
        state.rafId = null;
        return;
      }
      var dt = Math.min(0.032, Math.max(0.001, (now - state.lastTime) / 1000));
      state.lastTime = now;
      var rate = 1 - Math.exp(-7.5 * dt);

      state.focusX += (state.targetFocusX - state.focusX) * rate;
      state.focusY += (state.targetFocusY - state.focusY) * rate;
      state.lightPhase += (state.targetLightPhase - state.lightPhase) * rate;

      renderFrame();

      var dx = Math.abs(state.targetFocusX - state.focusX);
      var dy = Math.abs(state.targetFocusY - state.focusY);
      var dp = Math.abs(state.targetLightPhase - state.lightPhase);
      if (dx < 0.0004 && dy < 0.0004 && dp < 0.0004) {
        state.focusX = state.targetFocusX;
        state.focusY = state.targetFocusY;
        state.lightPhase = state.targetLightPhase;
        renderFrame();
        state.rafId = null; // Strict 0fps idle sleep
        return;
      }
      state.rafId = requestAnimationFrame(tick);
    }

    // Handle WebGL context loss/restoration cleanly
    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      contextLost = true;
      stopLoop();
    });

    canvas.addEventListener('webglcontextrestored', function () {
      contextLost = false;
      initGL();
      syncSize();
      uploadThemeTexture();
      renderFrame();
    });

    // Subtle pointer-steered optical focus on fine pointers only
    if (stage) {
      stage.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch' || !isFinePointer() || isReducedMotion()) return;
        var rect = stage.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return;
        var nx = clamp((e.clientX - rect.left) / rect.width, 0.12, 0.90);
        var ny = clamp((e.clientY - rect.top) / rect.height, 0.14, 0.86);
        state.targetFocusX = 0.56 + (nx - 0.5) * 0.36;
        state.targetFocusY = 0.46 + (ny - 0.5) * 0.24;
        state.targetLightPhase = 0.12 + (nx - 0.5) * 0.65;
        wakeLoop();
      }, { passive: true });

      stage.addEventListener('pointerleave', function () {
        if (!isFinePointer() || isReducedMotion()) return;
        state.targetFocusX = 0.66;
        state.targetFocusY = 0.46;
        state.targetLightPhase = 0.12;
        wakeLoop();
      });
    }

    if (typeof ResizeObserver === 'function' && stage) {
      var ro = new ResizeObserver(function () {
        syncSize();
        renderFrame();
      });
      ro.observe(stage);
    } else {
      window.addEventListener('resize', function () {
        syncSize();
        renderFrame();
      }, { passive: true });
    }

    if (typeof IntersectionObserver === 'function' && stage) {
      var io = new IntersectionObserver(function (entries) {
        state.visible = Boolean(entries[0] && entries[0].isIntersecting);
        if (!state.visible) stopLoop();
      }, { threshold: 0.02 });
      io.observe(stage);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop();
    });

    onThemeChange(function () {
      uploadThemeTexture();
      renderFrame();
    });

    initGL();
    syncSize();
    uploadThemeTexture();
    renderFrame();
  }

  /* ==========================================================================
     2. PATTERN 07 — LIVING PARTICLE FEATURE CARDS
     ========================================================================== */
  function initParticleCards() {
    var grid = document.querySelector('.particle-grid');
    if (!grid) return;
    var cardEls = Array.prototype.slice.call(grid.querySelectorAll('.pcard'));
    if (!cardEls.length) return;

    var CURATED_RADII = [
      9.2, 8.0, 7.4, 6.7, 6.2, 5.7, 5.3, 5.0,
      4.6, 4.4, 4.1, 3.9, 3.7, 3.5, 3.3, 3.2,
      3.0, 2.9, 2.8, 2.7, 2.65, 2.6, 2.55, 2.5
    ];

    function buildGlyphRestPoints(emblem) {
      var padX = 28;
      var padY = 28;
      var pts = [];
      var r, c;

      if (emblem === 'folders' || emblem === 'cluster') {
        // 5x5 chamfered diamond / structured folder dot-matrix (21 particles)
        var pitch = 6.5;
        for (r = 0; r < 5; r++) {
          for (c = 0; c < 5; c++) {
            if ((r === 0 || r === 4) && (c === 0 || c === 4)) continue;
            var manhattan = Math.abs(r - 2) + Math.abs(c - 2);
            pts.push({
              x: padX + c * pitch,
              y: padY + r * pitch,
              r: manhattan <= 1 ? 2.45 : manhattan === 2 ? 2.2 : 1.95
            });
          }
        }
      } else if (emblem === 'queues' || emblem === 'cascade') {
        // 3 stepped diagonal queue blocks (24 particles)
        var pitchX = 6.1;
        var pitchY = 5.6;
        var tierGap = 2.6;
        for (var tier = 0; tier < 3; tier++) {
          for (var row = 0; row < 2; row++) {
            for (var col = 0; col < 4; col++) {
              pts.push({
                x: padX + (col + tier) * pitchX,
                y: padY + tier * (pitchY * 2 + tierGap) + row * pitchY,
                r: row === 0 && (col === 0 || col === 3) ? 2.05 : 2.15
              });
            }
          }
        }
      } else {
        // Symmetric 4-arm modular cross for multi-device harmony (20 particles)
        var cPitch = 6.2;
        for (r = 0; r < 6; r++) {
          for (c = 0; c < 6; c++) {
            var inV = c === 2 || c === 3;
            var inH = r === 2 || r === 3;
            if (!inV && !inH) continue;
            pts.push({
              x: padX + c * cPitch,
              y: padY + r * cPitch,
              r: inV && inH ? 2.45 : 2.05
            });
          }
        }
      }
      return pts;
    }

    function buildParticles(emblem, seed, restAlpha) {
      var rand = mulberry32(seed);
      var restPts = buildGlyphRestPoints(emblem);
      var count = restPts.length;
      var goldenAngle = 2.399963229728653;
      var order = [];
      var i;
      for (i = 0; i < count; i++) order.push(i);
      for (i = count - 1; i > 0; i--) {
        var j = Math.floor(rand() * (i + 1));
        var tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
      }

      var list = [];
      for (i = 0; i < count; i++) {
        var slot = order[i];
        var ratio = (slot + 0.5) / count;
        var radialNorm = Math.sqrt(ratio);
        var angle = slot * goldenAngle + (rand() - 0.5) * 0.34;
        var activeR = CURATED_RADII[slot % CURATED_RADII.length];
        var isRing = slot % 5 === 1 || slot % 5 === 3;
        var activeAlpha = isRing
          ? 0.70 + rand() * 0.24
          : slot < 5
            ? 0.92 + rand() * 0.08
            : 0.74 + rand() * 0.24;

        list.push({
          restX: restPts[i].x,
          restY: restPts[i].y,
          restR: restPts[i].r,
          normX: Math.cos(angle) * radialNorm * (0.94 + rand() * 0.16),
          normY: Math.sin(angle) * radialNorm * (0.86 + rand() * 0.16),
          activeR: activeR,
          isRing: isRing,
          activeAlpha: activeAlpha,
          x: restPts[i].x,
          y: restPts[i].y,
          vx: 0,
          vy: 0,
          r: restPts[i].r,
          alpha: restAlpha,
          ringMix: 0,
          stiffness: 118 + rand() * 48,
          driftAmp: 2.6 + rand() * 3.4,
          phaseA: rand() * Math.PI * 2,
          phaseB: rand() * Math.PI * 2,
          phaseC: rand() * Math.PI * 2,
          swirlDir: rand() > 0.5 ? 1 : -1
        });
      }
      return list;
    }

    var state = {
      damping: 0.85,
      cursorRadius: 85,
      hoveredIndex: -1,
      focusedIndex: -1,
      pinnedIndex: -1,
      visible: true,
      rafId: null,
      lastFrameMs: 0,
      simTime: 0
    };

    var cards = cardEls.map(function (el, index) {
      var canvas = el.querySelector('canvas.pcard-canvas') || el.querySelector('canvas');
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.className = 'pcard-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        el.insertBefore(canvas, el.firstChild);
      }
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
      if (!el.hasAttribute('aria-pressed')) el.setAttribute('aria-pressed', 'false');

      var emblem = el.getAttribute('data-emblem') || (index === 0 ? 'folders' : index === 1 ? 'queues' : 'devices');
      var isPorcelain = el.classList.contains('pcard--porcelain');
      var theme = isPorcelain
        ? { colorRgb: [229, 80, 18], restAlpha: 0.92, dimAlpha: 0.28 }
        : { colorRgb: [255, 255, 255], restAlpha: 0.94, dimAlpha: 0.28 };

      return {
        index: index,
        el: el,
        canvas: canvas,
        ctx: canvas.getContext('2d'),
        emblem: emblem,
        theme: theme,
        particles: buildParticles(emblem, 104729 + index * 7919, theme.restAlpha),
        width: 300,
        height: 368,
        dpr: 1,
        mode: 'rest',
        pointer: { active: false, x: 0, y: 0, vx: 0, vy: 0 }
      };
    });

    function activeCardIndex() {
      if (state.hoveredIndex !== -1) return state.hoveredIndex;
      if (state.pinnedIndex !== -1) return state.pinnedIndex;
      if (state.focusedIndex !== -1) return state.focusedIndex;
      return -1;
    }

    function syncCardCanvas(card) {
      var rect = card.el.getBoundingClientRect();
      var w = Math.max(1, Math.round(rect.width));
      var h = Math.max(1, Math.round(rect.height));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      if (
        card.width === w &&
        card.height === h &&
        card.dpr === dpr &&
        card.canvas.width === Math.round(w * dpr) &&
        card.canvas.height === Math.round(h * dpr)
      ) {
        return false;
      }
      card.width = w;
      card.height = h;
      card.dpr = dpr;
      card.canvas.width = Math.round(w * dpr);
      card.canvas.height = Math.round(h * dpr);
      return true;
    }

    function activeClusterAnchor(card) {
      return {
        cx: card.width * 0.5,
        cy: card.height * 0.36,
        rx: Math.min(card.width * 0.30, 94),
        ry: Math.min(card.height * 0.21, 78)
      };
    }

    function triggerRadialRipple(card) {
      if (isReducedMotion()) return;
      var anchor = activeClusterAnchor(card);
      for (var i = 0; i < card.particles.length; i++) {
        var p = card.particles[i];
        var dx = p.x - anchor.cx;
        var dy = p.y - anchor.cy;
        var dist = Math.hypot(dx, dy) || 1;
        var nx = dx / dist;
        var ny = dy / dist;
        var boost = 140 + p.activeR * 12;
        p.vx += nx * boost + -ny * 35 * p.swirlDir;
        p.vy += ny * boost + nx * 35 * p.swirlDir;
      }
    }

    function snapCardToStaticState(card) {
      var anchor = activeClusterAnchor(card);
      var isActive = card.mode === 'active';
      var isDimmed = card.mode === 'dimmed';
      for (var i = 0; i < card.particles.length; i++) {
        var p = card.particles[i];
        if (isActive) {
          p.x = anchor.cx + p.normX * anchor.rx;
          p.y = anchor.cy + p.normY * anchor.ry;
          p.r = p.activeR;
          p.alpha = p.activeAlpha;
          p.ringMix = p.isRing ? 1 : 0;
        } else {
          p.x = p.restX;
          p.y = p.restY;
          p.r = p.restR;
          p.alpha = isDimmed ? card.theme.dimAlpha : card.theme.restAlpha;
          p.ringMix = 0;
        }
        p.vx = 0;
        p.vy = 0;
      }
    }

    function drawCard(card) {
      var ctx = card.ctx;
      if (!ctx) return;
      var rgb = card.theme.colorRgb;
      ctx.setTransform(card.dpr, 0, 0, card.dpr, 0, 0);
      ctx.clearRect(0, 0, card.width, card.height);

      for (var i = 0; i < card.particles.length; i++) {
        var p = card.particles[i];
        if (p.alpha <= 0.004) continue;

        if (p.ringMix > 0.02) {
          var fillAlpha = p.alpha * (1 - p.ringMix);
          if (fillAlpha > 0.008) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + fillAlpha.toFixed(3) + ')';
            ctx.fill();
          }
          var strokeAlpha = p.alpha * p.ringMix;
          if (strokeAlpha > 0.008) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(1.2, p.r - 0.625), 0, Math.PI * 2);
            ctx.lineWidth = 1.25;
            ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + strokeAlpha.toFixed(3) + ')';
            ctx.stroke();
          }
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + p.alpha.toFixed(3) + ')';
          ctx.fill();
        }
      }
    }

    function stepCardPhysics(card, dt, simTime) {
      var isActive = card.mode === 'active';
      var isDimmed = card.mode === 'dimmed';
      var anchor = activeClusterAnchor(card);
      var particles = card.particles;
      var count = particles.length;
      var zeta = state.damping;
      var cRadius = state.cursorRadius;

      var substeps = dt > 0.018 ? 2 : 1;
      var subDt = dt / substeps;
      var lerpAlphaRate = 1 - Math.exp(-10.5 * dt);
      var lerpRadiusRate = 1 - Math.exp(-11.0 * dt);
      var lerpRingRate = 1 - Math.exp(-9.5 * dt);
      var i, j, p;

      for (var step = 0; step < substeps; step++) {
        for (i = 0; i < count; i++) {
          p = particles[i];
          var tx = p.restX;
          var ty = p.restY;
          if (isActive) {
            var driftX = (Math.sin(simTime * 0.61 + p.phaseA) * 0.56 + Math.cos(simTime * 1.13 + p.phaseB) * 0.44) * p.driftAmp;
            var driftY = (Math.cos(simTime * 0.83 + p.phaseB) * 0.56 + Math.sin(simTime * 0.61 + p.phaseC) * 0.44) * p.driftAmp;
            tx = anchor.cx + p.normX * anchor.rx + driftX;
            ty = anchor.cy + p.normY * anchor.ry + driftY;
          }

          var k = isActive ? p.stiffness : p.stiffness * 1.08;
          var c = 2 * zeta * Math.sqrt(k);
          var ax = (tx - p.x) * k - p.vx * c;
          var ay = (ty - p.y) * k - p.vy * c;

          if (isActive && card.pointer.active) {
            var dx = p.x - card.pointer.x;
            var dy = p.y - card.pointer.y;
            var dist = Math.hypot(dx, dy);
            if (dist < cRadius && dist > 0.001) {
              var norm = 1 - dist / cRadius;
              var falloff = norm * norm;
              var nx = dx / dist;
              var ny = dy / dist;
              ax += (nx * 1650 + -ny * (340 * p.swirlDir)) * falloff + card.pointer.vx * 0.32 * falloff;
              ay += (ny * 1650 + nx * (340 * p.swirlDir)) * falloff + card.pointer.vy * 0.32 * falloff;
            }
          }

          p.vx += ax * subDt;
          p.vy += ay * subDt;
          p.x += p.vx * subDt;
          p.y += p.vy * subDt;
        }

        if (isActive) {
          for (i = 0; i < count; i++) {
            var a = particles[i];
            for (j = i + 1; j < count; j++) {
              var b = particles[j];
              var pdx = b.x - a.x;
              var pdy = b.y - a.y;
              var minDist = a.r + b.r + 4.5;
              var distSq = pdx * pdx + pdy * pdy;
              if (distSq < minDist * minDist) {
                var pdist = Math.sqrt(distSq) || 0.001;
                var overlap = (minDist - pdist) * 0.42;
                var pnx = pdx / pdist;
                var pny = pdy / pdist;
                a.x -= pnx * overlap;
                a.y -= pny * overlap;
                b.x += pnx * overlap;
                b.y += pny * overlap;
              }
            }
          }

          var minX = 18;
          var maxX = card.width - 18;
          var minY = 18;
          var maxY = card.height * 0.62;
          for (i = 0; i < count; i++) {
            p = particles[i];
            if (p.x - p.r < minX) { p.x = minX + p.r; if (p.vx < 0) p.vx *= -0.35; }
            else if (p.x + p.r > maxX) { p.x = maxX - p.r; if (p.vx > 0) p.vx *= -0.35; }
            if (p.y - p.r < minY) { p.y = minY + p.r; if (p.vy < 0) p.vy *= -0.35; }
            else if (p.y + p.r > maxY) { p.y = maxY - p.r; if (p.vy > 0) p.vy *= -0.35; }
          }
        }
      }

      card.pointer.vx *= Math.exp(-14 * dt);
      card.pointer.vy *= Math.exp(-14 * dt);

      var maxPosErr = 0;
      var maxVel = 0;
      var maxAlphaErr = 0;
      var maxRadiusErr = 0;

      for (i = 0; i < count; i++) {
        p = particles[i];
        var targetR = isActive ? p.activeR : p.restR;
        var targetAlpha = isActive ? p.activeAlpha : isDimmed ? card.theme.dimAlpha : card.theme.restAlpha;
        var targetRing = isActive && p.isRing ? 1 : 0;

        p.r += (targetR - p.r) * lerpRadiusRate;
        p.alpha += (targetAlpha - p.alpha) * lerpAlphaRate;
        p.ringMix += (targetRing - p.ringMix) * lerpRingRate;

        if (!isActive) {
          var posErr = Math.hypot(p.x - p.restX, p.y - p.restY);
          var vel = Math.hypot(p.vx, p.vy);
          var alphaErr = Math.abs(p.alpha - targetAlpha);
          var radiusErr = Math.abs(p.r - targetR);
          if (posErr > maxPosErr) maxPosErr = posErr;
          if (vel > maxVel) maxVel = vel;
          if (alphaErr > maxAlphaErr) maxAlphaErr = alphaErr;
          if (radiusErr > maxRadiusErr) maxRadiusErr = radiusErr;
        }
      }

      return !isActive && maxPosErr < 0.08 && maxVel < 0.05 && maxAlphaErr < 0.01 && maxRadiusErr < 0.05;
    }

    function stopLoop() {
      if (state.rafId !== null) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
    }

    function wakeLoop() {
      if (isReducedMotion() || document.hidden || !state.visible) return;
      if (state.rafId !== null) return;
      state.lastFrameMs = performance.now();
      state.rafId = requestAnimationFrame(tick);
    }

    function tick(now) {
      if (document.hidden || !state.visible || isReducedMotion()) {
        state.rafId = null;
        return;
      }
      var dt = Math.min(0.032, Math.max(0.001, (now - state.lastFrameMs) / 1000));
      state.lastFrameMs = now;
      state.simTime += dt;

      var allSettled = activeCardIndex() === -1;
      for (var i = 0; i < cards.length; i++) {
        if (!stepCardPhysics(cards[i], dt, state.simTime)) allSettled = false;
        drawCard(cards[i]);
      }

      if (allSettled) {
        for (var j = 0; j < cards.length; j++) {
          snapCardToStaticState(cards[j]);
          drawCard(cards[j]);
        }
        state.rafId = null; // Strict 0fps idle sleep
        return;
      }
      state.rafId = requestAnimationFrame(tick);
    }

    function syncModesAndWake(impulseIndex) {
      var activeIdx = activeCardIndex();
      var changed = false;

      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        var nextMode = activeIdx === -1 ? 'rest' : card.index === activeIdx ? 'active' : 'dimmed';
        if (card.mode !== nextMode) {
          card.mode = nextMode;
          changed = true;
        }
        card.el.classList.toggle('is-active', nextMode === 'active');
        card.el.classList.toggle('is-dimmed', nextMode === 'dimmed');
        card.el.setAttribute('aria-pressed', state.pinnedIndex === card.index ? 'true' : 'false');
      }

      if (isReducedMotion()) {
        stopLoop();
        cards.forEach(function (card) {
          if (changed) card.canvas.style.opacity = '0.25';
          snapCardToStaticState(card);
          drawCard(card);
          if (changed) {
            requestAnimationFrame(function () { card.canvas.style.opacity = '1'; });
          }
        });
        return;
      }

      if (typeof impulseIndex === 'number' && impulseIndex >= 0 && cards[impulseIndex]) {
        triggerRadialRipple(cards[impulseIndex]);
      }
      if (changed || activeIdx !== -1) wakeLoop();
    }

    cards.forEach(function (card) {
      var el = card.el;

      el.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'touch' || !isFinePointer()) return;
        var rect = el.getBoundingClientRect();
        card.pointer.active = true;
        card.pointer.x = e.clientX - rect.left;
        card.pointer.y = e.clientY - rect.top;
        card.pointer.vx = 0;
        card.pointer.vy = 0;
        state.hoveredIndex = card.index;
        syncModesAndWake(-1);
      });

      el.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch' || !isFinePointer()) return;
        var rect = el.getBoundingClientRect();
        var nx = e.clientX - rect.left;
        var ny = e.clientY - rect.top;
        card.pointer.vx = clamp((nx - card.pointer.x) * 40, -1400, 1400);
        card.pointer.vy = clamp((ny - card.pointer.y) * 40, -1400, 1400);
        card.pointer.x = nx;
        card.pointer.y = ny;
        card.pointer.active = true;
        if (state.hoveredIndex !== card.index) {
          state.hoveredIndex = card.index;
          syncModesAndWake(-1);
        }
      });

      el.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'touch') return;
        card.pointer.active = false;
        card.pointer.vx = 0;
        card.pointer.vy = 0;
        if (state.hoveredIndex === card.index) {
          state.hoveredIndex = -1;
          syncModesAndWake(-1);
        }
      });

      el.addEventListener('click', function () {
        if (state.pinnedIndex === card.index) {
          state.pinnedIndex = -1;
          syncModesAndWake(-1);
        } else {
          state.pinnedIndex = card.index;
          syncModesAndWake(card.index);
        }
      });

      el.addEventListener('focus', function () {
        state.focusedIndex = card.index;
        syncModesAndWake(-1);
      });

      el.addEventListener('blur', function () {
        if (state.focusedIndex === card.index) {
          state.focusedIndex = -1;
          syncModesAndWake(-1);
        }
      });

      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (state.pinnedIndex === card.index) {
            state.pinnedIndex = -1;
            syncModesAndWake(-1);
          } else {
            state.pinnedIndex = card.index;
            syncModesAndWake(card.index);
          }
        }
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && (state.pinnedIndex !== -1 || state.focusedIndex !== -1 || state.hoveredIndex !== -1)) {
        state.pinnedIndex = -1;
        state.focusedIndex = -1;
        state.hoveredIndex = -1;
        cards.forEach(function (c) { c.pointer.active = false; });
        syncModesAndWake(-1);
      }
    });

    if (typeof ResizeObserver === 'function') {
      var ro = new ResizeObserver(function () {
        cards.forEach(function (c) {
          if (syncCardCanvas(c)) {
            if (state.rafId === null) snapCardToStaticState(c);
            drawCard(c);
          }
        });
      });
      cards.forEach(function (c) { ro.observe(c.el); });
    }

    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function (entries) {
        state.visible = Boolean(entries[0] && entries[0].isIntersecting);
        if (!state.visible) stopLoop();
        else if (activeCardIndex() !== -1) wakeLoop();
      }, { threshold: 0.05 });
      io.observe(grid);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop();
      else if (activeCardIndex() !== -1 && state.visible) wakeLoop();
    });

    // Initial crisp static paint (0 fps)
    cards.forEach(function (c) {
      syncCardCanvas(c);
      snapCardToStaticState(c);
      drawCard(c);
    });
  }

  /* ==========================================================================
     3. PATTERN 12 — SPATIAL MICRO-SURFACES & NATIVE STUDIO LIGHTBOX
     ========================================================================== */
  function readItemMeta(el) {
    var img = el.tagName === 'IMG' ? el : el.querySelector('img');
    var src = el.getAttribute('data-lightbox-src') || (img ? img.getAttribute('src') : '') || '';
    var titleKey = el.getAttribute('data-title-key') || el.getAttribute('data-lightbox-title-key') || '';
    var descKey = el.getAttribute('data-desc-key') || el.getAttribute('data-lightbox-caption-key') || '';
    var titleFallback = el.getAttribute('data-title') || (img ? img.getAttribute('alt') : '') || 'Musico';
    var descFallback = el.getAttribute('data-desc') || el.getAttribute('data-caption') || '';
    return {
      src: src,
      titleKey: titleKey,
      descKey: descKey,
      titleFallback: titleFallback,
      descFallback: descFallback
    };
  }

  function createLightboxController() {
    var dialog = document.getElementById('screen-lightbox');
    if (!dialog) {
      return { registerItems: function () {}, openBySrc: function () {} };
    }

    var imgEl = dialog.querySelector('[data-lightbox-img]') || dialog.querySelector('img');
    var titleEl = dialog.querySelector('[data-lightbox-title]');
    var descEl = dialog.querySelector('[data-lightbox-desc]') || dialog.querySelector('[data-lightbox-caption]');
    var counterEl = dialog.querySelector('[data-lightbox-counter]');
    var prevBtn = dialog.querySelector('[data-lightbox-prev]');
    var nextBtn = dialog.querySelector('[data-lightbox-next]');
    var closeBtn = dialog.querySelector('[data-lightbox-close]');

    var items = [];
    var currentIdx = 0;
    var lastTrigger = null;

    function registerItems(list) {
      list.forEach(function (item) {
        if (!item || !item.src) return;
        var exists = items.some(function (x) { return x.src === item.src; });
        if (!exists) items.push(item);
      });
    }

    function renderCurrent() {
      var item = items[currentIdx];
      if (!item) return;
      var titleText = item.titleKey ? t(item.titleKey, item.titleFallback) : item.titleFallback;
      var descText = item.descKey ? t(item.descKey, item.descFallback) : item.descFallback;
      if (imgEl) {
        imgEl.src = item.src;
        imgEl.alt = titleText;
      }
      if (titleEl) titleEl.textContent = titleText;
      if (descEl) descEl.textContent = descText;
      if (counterEl) counterEl.textContent = pad2(currentIdx + 1) + ' / ' + pad2(items.length);
      var single = items.length <= 1;
      if (prevBtn) prevBtn.hidden = single;
      if (nextBtn) nextBtn.hidden = single;
    }

    function openBySrc(src, fallbackMeta, triggerEl) {
      if (!src) return;
      var idx = -1;
      for (var i = 0; i < items.length; i++) {
        if (items[i].src === src) { idx = i; break; }
      }
      if (idx === -1) {
        items.push(fallbackMeta || { src: src, titleKey: '', descKey: '', titleFallback: 'Musico', descFallback: '' });
        idx = items.length - 1;
      }
      currentIdx = idx;
      lastTrigger = (triggerEl && typeof triggerEl.focus === 'function')
        ? triggerEl
        : (document.activeElement && typeof document.activeElement.focus === 'function' ? document.activeElement : null);
      renderCurrent();
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
      if (closeBtn && typeof closeBtn.focus === 'function') {
        closeBtn.focus();
      }
    }

    function step(delta) {
      if (items.length <= 1) return;
      currentIdx = mod(currentIdx + delta, items.length);
      renderCurrent();
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { step(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { step(1); });
    if (closeBtn) closeBtn.addEventListener('click', function () { dialog.close(); });

    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) dialog.close();
    });

    dialog.addEventListener('keydown', function (e) {
      if (!dialog.open) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    });

    dialog.addEventListener('close', function () {
      var target = lastTrigger;
      lastTrigger = null;
      if (target && typeof target.focus === 'function') {
        target.focus();
      }
    });

    // Wire standalone [data-lightbox-src] triggers (e.g., Hero screenshot)
    document.querySelectorAll('[data-lightbox-src]').forEach(function (btn) {
      var meta = readItemMeta(btn);
      registerItems([meta]);
      btn.addEventListener('click', function () {
        openBySrc(meta.src, meta, btn);
      });
    });

    onLangChange(function () {
      if (dialog.open) renderCurrent();
    });

    return {
      registerItems: registerItems,
      openBySrc: openBySrc
    };
  }

  function wireRovingTabs(tabs, onSelect) {
    tabs.forEach(function (tab, idx) {
      tab.addEventListener('click', function () { onSelect(idx); });
      tab.addEventListener('keydown', function (e) {
        var next = -1;
        if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        if (next !== -1) {
          e.preventDefault();
          tabs[next].focus();
          onSelect(next);
        }
      });
    });
  }

  function initDesktopDeck(lightbox) {
    var root = document.getElementById('desktop-deck');
    if (!root) return;
    var stage = root.querySelector('.deck-stage') || root;
    var cards = Array.prototype.slice.call(root.querySelectorAll('[data-deck-card]'));
    if (!cards.length) return;

    var prevBtn = root.querySelector('[data-deck-prev]');
    var nextBtn = root.querySelector('[data-deck-next]');
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[data-deck-tab]'));
    var titleEl = root.querySelector('[data-deck-title]');
    var descEl = root.querySelector('[data-deck-desc]');
    var zoomBtn = root.querySelector('[data-deck-zoom]');
    var counterEl = root.querySelector('[data-deck-counter]');

    var N = cards.length;
    var metas = cards.map(readItemMeta);
    lightbox.registerItems(metas);

    var deckPos = 0;
    var targetPos = 0;
    var velocity = 0;
    var rafId = null;
    var lastTime = 0;

    var isDragging = false;
    var didDrag = false;
    var dragStartX = 0;
    var dragStartPos = 0;
    var lastDragX = 0;
    var lastDragTime = 0;
    var dragVelocity = 0;

    function getFanSpacing() {
      var w = stage.clientWidth || 640;
      if (window.innerWidth <= 820) return Math.min(82, w * 0.22);
      return Math.min(148, Math.max(96, w * 0.165));
    }

    function updateCaptionAndTabs(activeIdx) {
      var meta = metas[activeIdx] || metas[0];
      if (titleEl) titleEl.textContent = meta.titleKey ? t(meta.titleKey, meta.titleFallback) : meta.titleFallback;
      if (descEl) descEl.textContent = meta.descKey ? t(meta.descKey, meta.descFallback) : meta.descFallback;
      if (counterEl) counterEl.textContent = pad2(activeIdx + 1) + ' / ' + pad2(N);
      tabs.forEach(function (tab, i) {
        var sel = i === activeIdx;
        tab.setAttribute('aria-selected', String(sel));
        tab.setAttribute('tabindex', sel ? '0' : '-1');
      });
    }

    function renderDeck() {
      var spacing = getFanSpacing();
      var nearestIdx = mod(Math.round(deckPos), N);
      var dark = getTheme() === 'dark';
      var dimStep = dark ? 0.12 : 0.06;

      updateCaptionAndTabs(nearestIdx);

      for (var i = 0; i < N; i++) {
        var d = wrapSigned(i - deckPos, N);
        var absD = Math.abs(d);
        var tx = d * spacing;
        var ty = absD * absD * 9.5;
        var tz = -absD * 72;
        var rz = d * 4.6;
        var ry = -d * 6.5;
        var scale = Math.max(0.76, 1 - absD * 0.085);
        // 100% opaque cards across visible fan to guarantee zero bleed-through
        var opacity = absD > 1.75 ? clamp(1 - (absD - 1.75) * 2.5, 0, 1) : 1;
        var brightness = clamp(1 - absD * dimStep, 0.72, 1);
        var zIndex = Math.round(50 - absD * 12);

        var card = cards[i];
        card.style.transform =
          'translate3d(' + tx.toFixed(2) + 'px, ' + ty.toFixed(2) + 'px, ' + tz.toFixed(2) + 'px) ' +
          'rotateZ(' + rz.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) scale(' + scale.toFixed(3) + ')';
        card.style.opacity = opacity.toFixed(3);
        card.style.filter = absD < 0.05 ? 'none' : 'brightness(' + brightness.toFixed(3) + ')';
        card.style.zIndex = String(zIndex);
        card.classList.toggle('is-active', absD < 0.35);
        card.setAttribute('aria-current', absD < 0.35 ? 'true' : 'false');
      }
    }

    function wake() {
      if (rafId !== null) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    function tick(now) {
      var dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!isDragging) {
        if (isReducedMotion()) {
          deckPos = targetPos;
          velocity = 0;
        } else {
          velocity += (targetPos - deckPos) * 195 * dt;
          velocity *= Math.exp(-23 * dt);
          deckPos += velocity * dt;
        }
      }

      renderDeck();

      if (isDragging || Math.abs(targetPos - deckPos) > 0.0008 || Math.abs(velocity) > 0.002) {
        rafId = requestAnimationFrame(tick);
      } else {
        deckPos = targetPos;
        velocity = 0;
        renderDeck();
        rafId = null; // Strict 0fps idle sleep
      }
    }

    function goToIndex(idx) {
      var curIdx = Math.round(targetPos);
      var diff = wrapSigned(idx - mod(curIdx, N), N);
      targetPos = curIdx + diff;
      wake();
    }

    function step(delta) {
      targetPos = Math.round(targetPos) + delta;
      wake();
    }

    cards.forEach(function (card, idx) {
      card.addEventListener('click', function () {
        if (didDrag) return;
        var activeIdx = mod(Math.round(targetPos), N);
        if (activeIdx === idx) {
          lightbox.openBySrc(metas[idx].src, metas[idx], card);
        } else {
          goToIndex(idx);
        }
      });
    });

    if (prevBtn) prevBtn.addEventListener('click', function () { step(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { step(1); });
    if (zoomBtn) {
      zoomBtn.addEventListener('click', function () {
        var idx = mod(Math.round(targetPos), N);
        lightbox.openBySrc(metas[idx].src, metas[idx], zoomBtn);
      });
    }
    if (tabs.length) wireRovingTabs(tabs, goToIndex);

    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDragging = true;
      didDrag = false;
      dragStartX = e.clientX;
      lastDragX = e.clientX;
      lastDragTime = performance.now();
      dragStartPos = deckPos;
      dragVelocity = 0;
      velocity = 0;
      stage.classList.add('is-dragging');
      try { stage.setPointerCapture(e.pointerId); } catch (_err) {}
      wake();
    });

    stage.addEventListener('pointermove', function (e) {
      if (!isDragging) return;
      var dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 6) didDrag = true;
      var spacing = Math.max(90, getFanSpacing() * 1.45);
      deckPos = dragStartPos - dx / spacing;
      targetPos = deckPos;
      var now = performance.now();
      var dt = Math.max(1, now - lastDragTime) / 1000;
      dragVelocity = -((e.clientX - lastDragX) / spacing) / dt;
      lastDragX = e.clientX;
      lastDragTime = now;
    });

    function endDrag(e) {
      if (!isDragging) return;
      isDragging = false;
      stage.classList.remove('is-dragging');
      try { stage.releasePointerCapture(e.pointerId); } catch (_err) {}
      var projected = deckPos + clamp(dragVelocity * 0.16, -1.2, 1.2);
      targetPos = Math.round(projected);
      velocity = clamp(dragVelocity * 0.35, -4, 4);
      wake();
      setTimeout(function () { didDrag = false; }, 40);
    }

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    });

    window.addEventListener('resize', renderDeck, { passive: true });
    onThemeChange(renderDeck);
    onLangChange(renderDeck);
    renderDeck();
  }

  function initMobilePortal(lightbox) {
    var root = document.getElementById('mobile-portal');
    if (!root) return;
    var track = root.querySelector('[data-portal-track]');
    if (!track) return;
    var slides = Array.prototype.slice.call(track.querySelectorAll('[data-portal-slide]'));
    if (!slides.length) return;

    var prevBtn = root.querySelector('[data-portal-prev]');
    var nextBtn = root.querySelector('[data-portal-next]');
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[data-portal-tab]'));
    var titleEl = root.querySelector('[data-portal-title]');
    var descEl = root.querySelector('[data-portal-desc]');
    var zoomBtn = root.querySelector('[data-portal-zoom]');
    var counterEl = root.querySelector('[data-portal-counter]');

    // Ensure Pattern 12 stationary phone frame + isolated outer flanking ribbon
    var stage = root.querySelector('.portal-stage') || track.parentElement;
    var phoneFrame = root.querySelector('.phone-frame');
    var phoneScreen = root.querySelector('.phone-screen');

    if (!phoneFrame) {
      phoneFrame = document.createElement('div');
      phoneFrame.className = 'phone-frame';
      phoneScreen = document.createElement('div');
      phoneScreen.className = 'phone-screen';
      var sheen = document.createElement('div');
      sheen.className = 'phone-sheen';
      sheen.setAttribute('aria-hidden', 'true');
      track.parentNode.insertBefore(phoneFrame, track);
      phoneScreen.appendChild(track);
      phoneScreen.appendChild(sheen);
      phoneFrame.appendChild(phoneScreen);
    } else if (!phoneScreen) {
      phoneScreen = track.parentElement;
    }

    var outerLayer = stage.querySelector('.portal-outer-layer');
    if (!outerLayer) {
      outerLayer = document.createElement('div');
      outerLayer.className = 'portal-outer-layer';
      outerLayer.setAttribute('aria-hidden', 'true');
      stage.insertBefore(outerLayer, phoneFrame);
    }

    var M = slides.length;
    var metas = slides.map(readItemMeta);
    lightbox.registerItems(metas);

    // Build synchronized outer flanking plates matching inner slide images
    var outerEls = [];
    outerLayer.innerHTML = '';
    metas.forEach(function (meta, idx) {
      var outer = document.createElement('button');
      outer.type = 'button';
      outer.className = 'portal-outer-plate';
      outer.setAttribute('tabindex', '-1');
      outer.setAttribute('aria-hidden', 'true');
      var oImg = document.createElement('img');
      oImg.src = meta.src;
      oImg.alt = '';
      outer.appendChild(oImg);
      outer.addEventListener('click', function () {
        if (didDrag) return;
        goToIndex(idx);
      });
      outerLayer.appendChild(outer);
      outerEls.push(outer);
    });

    var portalPos = 0;
    var targetPos = 0;
    var velocity = 0;
    var rafId = null;
    var lastTime = 0;

    var isDragging = false;
    var didDrag = false;
    var dragStartX = 0;
    var dragStartPos = 0;
    var lastDragX = 0;
    var lastDragTime = 0;
    var dragVelocity = 0;

    // Exact phase-locked stride === inner phone screen width (0.00px drift across bezel)
    function getPortalStride() {
      var sw = phoneScreen ? phoneScreen.clientWidth : 0;
      if (sw > 80) return sw;
      return window.innerWidth <= 820 ? 168 : 200;
    }

    function updateCaptionAndTabs(activeIdx) {
      var meta = metas[activeIdx] || metas[0];
      if (titleEl) titleEl.textContent = meta.titleKey ? t(meta.titleKey, meta.titleFallback) : meta.titleFallback;
      if (descEl) descEl.textContent = meta.descKey ? t(meta.descKey, meta.descFallback) : meta.descFallback;
      if (counterEl) counterEl.textContent = pad2(activeIdx + 1) + ' / ' + pad2(M);
      tabs.forEach(function (tab, i) {
        var sel = i === activeIdx;
        tab.setAttribute('aria-selected', String(sel));
        tab.setAttribute('tabindex', sel ? '0' : '-1');
      });
    }

    function renderPortal() {
      var stride = getPortalStride();
      var nearestIdx = mod(Math.round(portalPos), M);
      updateCaptionAndTabs(nearestIdx);

      for (var i = 0; i < M; i++) {
        var d = wrapSigned(i - portalPos, M);
        var absD = Math.abs(d);
        var x = d * stride;

        // Inner clipped viewport slide: 100% phase-locked, full vivid clarity
        var slide = slides[i];
        var isCurrent = i === nearestIdx;
        slide.style.transform = 'translate3d(' + x.toFixed(2) + 'px, 0, 0)';
        slide.style.visibility = absD < 1.35 ? 'visible' : 'hidden';
        slide.setAttribute('aria-hidden', isCurrent ? 'false' : 'true');
        if ('inert' in slide) slide.inert = !isCurrent;

        // Outer flanking plate: exact same center X = d * stride, subtly receded outside bezel
        var outer = outerEls[i];
        var scale = absD < 0.5 ? 0.92 : Math.max(0.84, 0.92 - (absD - 0.5) * 0.04);
        var edgeFade = absD > 1.75 ? clamp(1 - (absD - 1.75) * 2.4, 0, 1) : 1;
        var opacity = (absD < 0.45 ? 0.84 : Math.max(0.56, 0.80 - (absD - 0.5) * 0.12)) * edgeFade;

        outer.style.transform = 'translate3d(' + x.toFixed(2) + 'px, 0, 0) scale(' + scale.toFixed(3) + ')';
        outer.style.opacity = opacity.toFixed(3);
        outer.style.zIndex = String(Math.round(16 - absD * 3));
        outer.style.pointerEvents = absD > 0.45 && absD < 1.85 ? 'auto' : 'none';
      }
    }

    function wake() {
      if (rafId !== null) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    function tick(now) {
      var dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!isDragging) {
        if (isReducedMotion()) {
          portalPos = targetPos;
          velocity = 0;
        } else {
          velocity += (targetPos - portalPos) * 175 * dt;
          velocity *= Math.exp(-24 * dt);
          portalPos += velocity * dt;
        }
      }

      renderPortal();

      if (isDragging || Math.abs(targetPos - portalPos) > 0.0008 || Math.abs(velocity) > 0.002) {
        rafId = requestAnimationFrame(tick);
      } else {
        portalPos = targetPos;
        velocity = 0;
        renderPortal();
        rafId = null; // Strict 0fps idle sleep
      }
    }

    function goToIndex(idx) {
      var curIdx = Math.round(targetPos);
      var diff = wrapSigned(idx - mod(curIdx, M), M);
      targetPos = curIdx + diff;
      wake();
    }

    function step(delta) {
      targetPos = Math.round(targetPos) + delta;
      wake();
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { step(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { step(1); });
    if (zoomBtn) {
      zoomBtn.addEventListener('click', function () {
        var idx = mod(Math.round(targetPos), M);
        lightbox.openBySrc(metas[idx].src, metas[idx], zoomBtn);
      });
    }
    phoneFrame.addEventListener('click', function () {
      if (didDrag) return;
      var idx = mod(Math.round(targetPos), M);
      lightbox.openBySrc(metas[idx].src, metas[idx], zoomBtn || phoneFrame);
    });
    if (tabs.length) wireRovingTabs(tabs, goToIndex);

    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDragging = true;
      didDrag = false;
      dragStartX = e.clientX;
      lastDragX = e.clientX;
      lastDragTime = performance.now();
      dragStartPos = portalPos;
      dragVelocity = 0;
      velocity = 0;
      stage.classList.add('is-dragging');
      try { stage.setPointerCapture(e.pointerId); } catch (_err) {}
      wake();
    });

    stage.addEventListener('pointermove', function (e) {
      if (!isDragging) return;
      var dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 6) didDrag = true;
      var stride = getPortalStride();
      portalPos = dragStartPos - dx / stride;
      targetPos = portalPos;
      var now = performance.now();
      var dt = Math.max(1, now - lastDragTime) / 1000;
      dragVelocity = -((e.clientX - lastDragX) / stride) / dt;
      lastDragX = e.clientX;
      lastDragTime = now;
    });

    function endDrag(e) {
      if (!isDragging) return;
      isDragging = false;
      stage.classList.remove('is-dragging');
      try { stage.releasePointerCapture(e.pointerId); } catch (_err) {}
      var projected = portalPos + clamp(dragVelocity * 0.18, -1.4, 1.4);
      targetPos = Math.round(projected);
      velocity = clamp(dragVelocity * 0.40, -5, 5);
      wake();
      setTimeout(function () { didDrag = false; }, 40);
    }

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    });

    window.addEventListener('resize', renderPortal, { passive: true });
    onLangChange(renderPortal);
    renderPortal();
  }

  /* ==========================================================================
     4. PATTERN 10 — ARCHITECTURAL DOCS SIDE NAVIGATION DRAWER & RAIL PILL
     ========================================================================== */
  function initDocsDrawer() {
    var sidebar = document.getElementById('docs-sidebar');
    if (!sidebar) return;
    var layout = sidebar.closest('.docs-layout') || sidebar.closest('.docs-shell') || sidebar.parentElement;
    var toggles = Array.prototype.slice.call(document.querySelectorAll('[data-sidebar-toggle]'));
    var treeWrap = sidebar.querySelector('.sidebar-tree-wrap') || sidebar;
    var railPill = sidebar.querySelector('.rail-pill');
    var links = Array.prototype.slice.call(sidebar.querySelectorAll('a[href^="#"]'));

    if (!railPill && links.length && treeWrap) {
      railPill = document.createElement('span');
      railPill.className = 'rail-pill';
      railPill.setAttribute('aria-hidden', 'true');
      treeWrap.insertBefore(railPill, treeWrap.firstChild);
    }

    // Ensure scrim exists for <= 820px mobile slide-over
    var scrim = document.querySelector('.docs-scrim');
    if (!scrim) {
      scrim = document.createElement('div');
      scrim.className = 'docs-scrim';
      scrim.setAttribute('aria-hidden', 'true');
      document.body.appendChild(scrim);
    }

    var isMobileMQ = window.matchMedia ? window.matchMedia('(max-width: 820px)') : { matches: false };
    var lastTrigger = null;

    function isMobile() {
      return Boolean(isMobileMQ && isMobileMQ.matches);
    }

    function syncToggleAria(expanded) {
      toggles.forEach(function (btn) {
        btn.setAttribute('aria-expanded', String(expanded));
      });
    }

    function openMobileDrawer(triggerEl) {
      lastTrigger = (triggerEl && typeof triggerEl.focus === 'function') ? triggerEl : null;
      sidebar.classList.add('is-open');
      scrim.classList.add('is-visible');
      syncToggleAria(true);
      positionRailPill(true);
    }

    function closeMobileDrawer(restoreFocus) {
      sidebar.classList.remove('is-open');
      scrim.classList.remove('is-visible');
      syncToggleAria(false);
      if (restoreFocus && lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
      lastTrigger = null;
    }

    function toggleSidebar(triggerEl) {
      if (isMobile()) {
        if (sidebar.classList.contains('is-open')) closeMobileDrawer(true);
        else openMobileDrawer(triggerEl);
      } else if (layout) {
        var collapsed = layout.classList.toggle('is-sidebar-collapsed');
        syncToggleAria(!collapsed);
        if (!collapsed) requestAnimationFrame(function () { positionRailPill(true); });
      }
    }

    toggles.forEach(function (btn) {
      btn.addEventListener('click', function () { toggleSidebar(btn); });
    });

    scrim.addEventListener('click', function () { closeMobileDrawer(true); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isMobile() && sidebar.classList.contains('is-open')) {
        closeMobileDrawer(true);
        return;
      }
      if (e.key === '[' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        var tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
        e.preventDefault();
        toggleSidebar(toggles[0] || null);
      }
    });

    if (typeof isMobileMQ.addEventListener === 'function') {
      isMobileMQ.addEventListener('change', function (e) {
        if (e.matches) {
          closeMobileDrawer(false);
        } else {
          scrim.classList.remove('is-visible');
          sidebar.classList.remove('is-open');
          syncToggleAria(!(layout && layout.classList.contains('is-sidebar-collapsed')));
          requestAnimationFrame(function () { positionRailPill(true); });
        }
      });
    }

    // GPU-Gliding Active Rail Pill (width-delta ResizeObserver guarded)
    function positionRailPill(instant) {
      if (!railPill || !treeWrap) return;
      var activeLink = sidebar.querySelector('a.active') || links[0];
      if (!activeLink) {
        railPill.classList.add('is-hidden');
        return;
      }
      var wrapRect = treeWrap.getBoundingClientRect();
      var linkRect = activeLink.getBoundingClientRect();
      if (linkRect.height === 0) return;

      var y = linkRect.top - wrapRect.top + treeWrap.scrollTop;
      railPill.classList.remove('is-hidden');
      if (instant || isReducedMotion()) {
        railPill.classList.add('no-transition');
        railPill.style.height = Math.round(linkRect.height) + 'px';
        railPill.style.transform = 'translate3d(0, ' + Math.round(y) + 'px, 0)';
        void railPill.offsetHeight;
        railPill.classList.remove('no-transition');
      } else {
        railPill.style.height = Math.round(linkRect.height) + 'px';
        railPill.style.transform = 'translate3d(0, ' + Math.round(y) + 'px, 0)';
      }
    }

    function setActiveLink(targetLink, instant) {
      links.forEach(function (a) {
        var isMatch = a === targetLink;
        a.classList.toggle('active', isMatch);
        if (isMatch) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      positionRailPill(instant);
    }

    links.forEach(function (a) {
      a.addEventListener('click', function () {
        setActiveLink(a, false);
        if (isMobile()) closeMobileDrawer(false);
      });
    });

    // Scroll spy driving the GPU-gliding rail pill
    if (links.length && 'IntersectionObserver' in window) {
      var sectionToLink = new Map();
      links.forEach(function (a) {
        var href = a.getAttribute('href');
        if (!href || href.charAt(0) !== '#') return;
        var sec = document.querySelector(href);
        if (sec) sectionToLink.set(sec, a);
      });

      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var active = sectionToLink.get(entry.target);
            if (active) setActiveLink(active, false);
          }
        });
      }, { rootMargin: '-18% 0px -65% 0px' });

      sectionToLink.forEach(function (_, sec) { io.observe(sec); });
    }

    if (typeof ResizeObserver === 'function' && treeWrap) {
      var lastW = -1;
      var ro = new ResizeObserver(function (entries) {
        var w = entries[0] && entries[0].contentRect ? Math.round(entries[0].contentRect.width) : 0;
        if (lastW !== -1 && Math.abs(w - lastW) < 2) return;
        lastW = w;
        positionRailPill(true);
      });
      ro.observe(treeWrap);
    }

    onLangChange(function () {
      requestAnimationFrame(function () { positionRailPill(true); });
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { positionRailPill(true); });
    }

    syncToggleAria(!isMobile());
    requestAnimationFrame(function () { positionRailPill(true); });
  }

  /* ==========================================================================
     PUBLIC ENTRYPOINT
     ========================================================================== */
  var initialized = false;
  function initStudioEngines() {
    if (initialized) return;
    initialized = true;

    initFlutedHero();
    initParticleCards();
    var lightbox = createLightboxController();
    initDesktopDeck(lightbox);
    initMobilePortal(lightbox);
    initDocsDrawer();
  }

  window.MusicoStudio = {
    init: initStudioEngines
  };

  if (document.readyState !== 'loading') {
    // Allow app.js to wire window.MusicoApp first if loaded right after
    Promise.resolve().then(initStudioEngines);
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      Promise.resolve().then(initStudioEngines);
    });
  }
})();
