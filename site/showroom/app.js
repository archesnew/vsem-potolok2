(() => {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const isScreenshot = params.get('screenshot') === '1';
  const forceReducedMotion = params.get('reducedMotion') === '1';
  const queryP = params.has('p') ? Math.max(0, Math.min(1, parseFloat(params.get('p')) || 0)) : null;

  const prefersReduced =
    forceReducedMotion ||
    (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const isCoarsePointer =
    window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  const loader = document.getElementById('stage-loader');
  const cornerNav = document.getElementById('cornerNav');
  const brandTop = document.getElementById('brandTop');
  const wipePier = document.getElementById('wipe-pier');
  const coverTitleLayer = document.getElementById('coverTitleLayer');

  const scenes = [
    {
      el: document.getElementById('scene-1'),
      base: document.getElementById('s1-scene'),
      mid: null,
      near: document.getElementById('s1-near'),
      beat: null,
    },
    {
      el: document.getElementById('scene-2'),
      base: document.getElementById('s2-scene'),
      mid: null,
      near: document.getElementById('s2-near'),
      beat: document.getElementById('beat-2'),
    },
    {
      el: document.getElementById('scene-3'),
      base: document.getElementById('s3-scene'),
      mid: null,
      near: document.getElementById('s3-near'),
      beat: document.getElementById('beat-3'),
    },
    {
      el: document.getElementById('scene-4'),
      base: document.getElementById('s4-scene'),
      mid: null,
      near: document.getElementById('s4-near'),
      beat: document.getElementById('beat-4'),
    },
    {
      el: document.getElementById('scene-5'),
      base: document.getElementById('s5-scene'),
      mid: null,
      near: document.getElementById('s5-near'),
      beat: document.getElementById('beat-5'),
    },
  ];

  // Strict one-way transition windows: [start, end]
  const transitions = [
    { from: 0, to: 1, start: 0.15, end: 0.22 },
    { from: 1, to: 2, start: 0.37, end: 0.44 },
    { from: 2, to: 3, start: 0.59, end: 0.66 },
    { from: 3, to: 4, start: 0.81, end: 0.88 },
  ];

  // Chapter rest spans for copy beats
  const beatSpans = [
    null,
    { inStart: 0.21, inEnd: 0.24, outStart: 0.34, outEnd: 0.375 },
    { inStart: 0.43, inEnd: 0.46, outStart: 0.56, outEnd: 0.595 },
    { inStart: 0.65, inEnd: 0.68, outStart: 0.78, outEnd: 0.815 },
    { inStart: 0.87, inEnd: 0.90, outStart: 1.05, outEnd: 1.1 },
  ];

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smoothstep = (a, b, x) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  let targetP = queryP !== null ? queryP : 0;
  let currentP = targetP;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;

  function renderAt(p) {
    const px = prefersReduced || isCoarsePointer || isScreenshot ? 0 : smoothPX;
    const py = prefersReduced || isCoarsePointer || isScreenshot ? 0 : smoothPY;

    // 1. Corner header hidden at p = 0, visible once scrolling starts
    const showNav = p > 0.04;
    cornerNav.classList.toggle('is-visible', showNav);
    if (showNav) cornerNav.removeAttribute('inert');
    else cornerNav.setAttribute('inert', '');

    // 2. Determine active scene(s) and wipe state strictly with zero pre-activation padding
    let activeTrans = null;
    for (const tr of transitions) {
      if (p >= tr.start && p <= tr.end) {
        activeTrans = tr;
        break;
      }
    }

    let primaryIdx = 0;
    if (!activeTrans) {
      if (p < transitions[0].start) primaryIdx = 0;
      else if (p < transitions[1].start) primaryIdx = 1;
      else if (p < transitions[2].start) primaryIdx = 2;
      else if (p < transitions[3].start) primaryIdx = 3;
      else primaryIdx = 4;
    }

    // Reset all scenes visibility & clipPath
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const isVisible = activeTrans
        ? i === activeTrans.from || i === activeTrans.to
        : i === primaryIdx;
      s.el.classList.toggle('is-active', isVisible);
      if (!isVisible) {
        s.el.style.clipPath = 'none';
        s.el.style.zIndex = '1';
      }
    }

    // 3. Apply one-way lateral pier wipe (right -> left) with incoming clip-path locked inside pier center
    if (activeTrans) {
      const t = clamp01((p - activeTrans.start) / (activeTrans.end - activeTrans.start));
      // Pier sweeps continuously from +75% (off right) to -75% (off left)
      const pierShiftPct = 75 - 150 * t;
      // Seam is at pier's center (50% + pierShiftPct), clamped 0..100%
      const seamLeftPct = clamp01((50 + pierShiftPct) / 100) * 100;

      const fromScene = scenes[activeTrans.from];
      const toScene = scenes[activeTrans.to];
      fromScene.el.style.zIndex = '10';
      fromScene.el.style.clipPath = 'none';

      toScene.el.style.zIndex = '20';
      toScene.el.style.clipPath = `inset(0 0 0 ${seamLeftPct.toFixed(2)}%)`;

      wipePier.style.visibility = prefersReduced ? 'hidden' : 'visible';
      wipePier.style.transform = `translate3d(${pierShiftPct.toFixed(2)}%, 0, 0)`;
    } else {
      const cur = scenes[primaryIdx];
      cur.el.style.zIndex = '10';
      cur.el.style.clipPath = 'none';
      wipePier.style.visibility = 'hidden';
    }

    // 4. Within-scene multi-plane parallax transforms
    const motionMult = prefersReduced ? 0 : 1;

    // Scene 1: Cover with monumental title gliding cleanly until the Scene 2 wipe
    if (scenes[0].el.classList.contains('is-active')) {
      const local = clamp01(p / 0.19);
      const scaleBase = 1 + 0.05 * local * motionMult;
      const baseTx = (-px * 0.6).toFixed(2);
      const baseTy = (-py * 0.4 - local * 1.0 * motionMult).toFixed(2);
      scenes[0].base.style.transform = `translate3d(${baseTx}%, ${baseTy}%, 0) scale(${scaleBase.toFixed(4)})`;

      // Keep cover title & subtitle legible until the architectural pier wipes Scene 1 out
      const titleAlpha = 1 - smoothstep(0.13, 0.185, p);
      const titleY = (-local * 5.5 * motionMult).toFixed(2);
      coverTitleLayer.style.opacity = titleAlpha.toFixed(3);
      coverTitleLayer.style.transform = `translate3d(${(-px * 1.1).toFixed(2)}%, ${titleY}%, 0)`;

      // Near doorway frame moves outward & 2.5x faster
      const nearScale = 1 + 0.16 * local * motionMult;
      const nearTx = (px * 1.6).toFixed(2);
      scenes[0].near.style.transform = `translate3d(${nearTx}%, 0, 0) scale(${nearScale.toFixed(4)})`;
    }

    // Scenes 2..5: distinct base + near-lens foreground speeds
    const chapterRanges = [
      null,
      [0.18, 0.42],
      [0.40, 0.64],
      [0.62, 0.86],
      [0.84, 1.00],
    ];
    for (let i = 1; i < scenes.length; i++) {
      const s = scenes[i];
      if (!s.el.classList.contains('is-active')) continue;
      const [a, b] = chapterRanges[i];
      const local = clamp01((p - a) / (b - a));
      const baseScale = 1.02 + 0.04 * local * motionMult;
      const baseTx = (-px * 0.7 + (i % 2 === 0 ? 1 : -1) * (local - 0.5) * 1.4 * motionMult).toFixed(2);
      const baseTy = (-py * 0.5).toFixed(2);
      s.base.style.transform = `translate3d(${baseTx}%, ${baseTy}%, 0) scale(${baseScale.toFixed(4)})`;

      if (s.near) {
        // Right-anchored scenes (1, 3, 4) tuck outward +tx; left-anchored (2) tucks outward -tx
        const isLeftAnchored = i === 2;
        const outwardBase = isLeftAnchored ? -local * 6 * motionMult : local * 6 * motionMult;
        const nearTx = (outwardBase + px * 1.8).toFixed(2);
        const nearScale = 1 + 0.07 * local * motionMult;
        s.near.style.transform = `translate3d(${nearTx}%, ${(py * 0.8).toFixed(2)}%, 0) scale(${nearScale.toFixed(4)})`;
      }
    }

    // 5. Copy beats opacity & subtle vertical drift
    for (let i = 1; i < scenes.length; i++) {
      const beat = scenes[i].beat;
      const span = beatSpans[i];
      if (!beat || !span) continue;
      const fadeIn = smoothstep(span.inStart, span.inEnd, p);
      const fadeOut = 1 - smoothstep(span.outStart, span.outEnd, p);
      const alpha = fadeIn * fadeOut;
      const visible = alpha > 0.01;
      beat.classList.toggle('is-visible', visible);
      beat.style.opacity = alpha.toFixed(3);
      if (window.innerWidth > 768) {
        const yOffset = (1 - fadeIn) * 18 * motionMult;
        beat.style.transform = `translate3d(0, calc(-50% + ${yOffset.toFixed(1)}px), 0)`;
      } else {
        beat.style.transform = 'none';
      }
    }
  }

  // Scroll listener
  function updateTargetFromScroll() {
    if (queryP !== null) return;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetP = clamp01(window.scrollY / maxScroll);
  }

  window.addEventListener('scroll', updateTargetFromScroll, { passive: true });
  window.addEventListener('resize', () => renderAt(currentP), { passive: true });

  if (!isCoarsePointer && !prefersReduced && !isScreenshot) {
    window.addEventListener(
      'pointermove',
      (e) => {
        pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
        pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
      },
      { passive: true }
    );
  }

  brandTop.addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  });

  // Native <dialog> wiring
  document.querySelectorAll('[data-open-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.getAttribute('data-open-dialog'));
      if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
    });
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = btn.closest('dialog');
      if (dlg) dlg.close();
    });
  });

  document.querySelectorAll('dialog.vp-dialog').forEach((dlg) => {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  // Lead form submission to existing /api/lead backend
  const leadForm = document.getElementById('showroomLeadForm');
  const leadStatus = document.getElementById('leadStatus');
  if (leadForm) {
    leadForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(leadForm);
      const payload = {
        name: String(fd.get('name') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        comment: String(fd.get('comment') || '').trim(),
        source: 'showroom-2.5d',
        page: window.location.href,
      };
      leadStatus.textContent = 'Отправляем заявку...';
      try {
        const res = await fetch('/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        leadStatus.textContent = 'Заявка принята! Инженер перезвонит в течение 10 минут.';
        leadForm.reset();
      } catch {
        leadStatus.textContent = 'Свяжитесь напрямую: 8 (843) 503-01-01 (ежедневно 9:00–21:00).';
      }
    });
  }

  // Main animation loop
  function tick() {
    if (isScreenshot || prefersReduced) {
      currentP = targetP;
      smoothPX = 0;
      smoothPY = 0;
    } else {
      currentP += (targetP - currentP) * 0.14;
      smoothPX += (pointerX - smoothPX) * 0.08;
      smoothPY += (pointerY - smoothPY) * 0.08;
    }
    renderAt(currentP);
    if (!isScreenshot) requestAnimationFrame(tick);
  }

  // Boot readiness: gate on visible images loaded + fonts ready
  function waitForImages(imgList) {
    return Promise.all(
      imgList.map(
        (img) =>
          new Promise((resolve) => {
            if (!img || (img.complete && img.naturalWidth > 0)) return resolve();
            const done = () => resolve();
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
            setTimeout(done, 4000);
          })
      )
    );
  }

  const allImgs = Array.from(document.querySelectorAll('img.layer'));
  const bootImgs = isScreenshot
    ? allImgs
    : [scenes[0].base, scenes[0].near];

  if (isScreenshot) {
    loader.style.display = 'none';
  }

  renderAt(currentP);

  Promise.all([
    waitForImages(bootImgs),
    document.fonts ? document.fonts.ready : Promise.resolve(),
  ]).then(() => {
    renderAt(currentP);
    if (isScreenshot) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.body.id = 'screenshot-ready';
        });
      });
    } else {
      loader.classList.add('is-done');
      requestAnimationFrame(tick);
      // Warm-decode remaining 4K layers asynchronously after Beat 0 boots
      setTimeout(() => {
        allImgs.forEach((img) => {
          if (typeof img.decode === 'function') img.decode().catch(() => {});
        });
      }, 200);
    }
  });
})();
