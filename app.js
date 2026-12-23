(() => {
  const deckStage = document.getElementById('deckStage');
  const STAGE_W = 1600;
  const STAGE_H = 853;
  const CHROME_H = 47;

  function fitStage() {
    if (!deckStage) return;
    const availW = window.innerWidth;
    const availH = Math.max(200, window.innerHeight - CHROME_H);
    const scale = Math.min(availW / STAGE_W, availH / STAGE_H);
    const offsetX = Math.round((availW - STAGE_W * scale) / 2);
    const offsetY = Math.round((availH - STAGE_H * scale) / 2);
    deckStage.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
  }

  function scheduleFitStage() {
    fitStage();
    requestAnimationFrame(fitStage);
    setTimeout(fitStage, 120);
  }

  window.addEventListener('resize', fitStage);
  document.addEventListener('fullscreenchange', scheduleFitStage);
  if (window.ResizeObserver) {
    new ResizeObserver(fitStage).observe(document.documentElement);
  }

  const slides = Array.from(document.querySelectorAll('.slide'));
  const totalSlides = slides.length;
  const slideCounter = document.getElementById('slideCounter');
  const stepDots = document.getElementById('stepDots');
  const progressFill = document.getElementById('progressFill');
  const btnPrev = document.getElementById('btnPrev');
  const btnNext = document.getElementById('btnNext');
  const edgeNext = document.getElementById('edgeNext');
  const btnRevealAll = document.getElementById('btnRevealAll');
  const btnOverview = document.getElementById('btnOverview');
  const btnCloseOverview = document.getElementById('btnCloseOverview');
  const btnFullscreen = document.getElementById('btnFullscreen');
  const overviewOverlay = document.getElementById('overviewOverlay');
  const overviewGrid = document.getElementById('overviewGrid');

  let currentIndex = 0;
  let currentStep = 0;

  function getMaxStep(slideEl) {
    const steps = slideEl.querySelectorAll('[data-step]');
    let max = 0;
    steps.forEach(el => {
      const n = parseInt(el.getAttribute('data-step'), 10);
      if (!isNaN(n) && n > max) max = n;
    });
    return max;
  }

  function applyStepState(slideEl, step) {
    slideEl.querySelectorAll('[data-step]').forEach(el => {
      const n = parseInt(el.getAttribute('data-step'), 10);
      if (n <= step) el.classList.add('revealed');
      else el.classList.remove('revealed');
    });
    // Auto-switch BVH-VIC chart tab on Slide 15 when advancing to step 2
    if (slideEl.id === 'slide-15') {
      if (step >= 2) switchCrashTab('fig3');
      else switchCrashTab('fig2');
    }
  }

  function updateChrome() {
    const s = slides[currentIndex];
    const maxStep = getMaxStep(s);
    const pad = n => String(n).padStart(2, '0');
    slideCounter.textContent = `${pad(currentIndex + 1)} / ${pad(totalSlides)}`;
    progressFill.style.width = `${((currentIndex + 1) / totalSlides) * 100}%`;

    stepDots.innerHTML = '';
    for (let i = 1; i <= maxStep; i++) {
      const d = document.createElement('span');
      d.className = 'step-dot' + (i < currentStep ? ' done' : i === currentStep ? ' current' : '');
      stepDots.appendChild(d);
    }

    if (currentIndex === totalSlides - 1 && currentStep >= maxStep) {
      btnNext.textContent = 'Done ✓';
    } else if (currentStep < maxStep) {
      btnNext.textContent = 'Next Step →';
    } else {
      btnNext.textContent = 'Next Slide →';
    }
    if (edgeNext) {
      const isEnd = currentIndex === totalSlides - 1 && currentStep >= maxStep;
      edgeNext.classList.toggle('is-end', isEnd);
      edgeNext.title = currentStep < maxStep ? 'Next Step (→)' : 'Next Slide (→)';
    }
  }

  function goToSlide(idx, revealAll = false) {
    const target = Math.max(0, Math.min(totalSlides - 1, idx));
    slides.forEach((s, i) => {
      s.classList.remove('active', 'prev');
      if (i < target) s.classList.add('prev');
      if (i === target) s.classList.add('active');
    });
    currentIndex = target;
    const maxStep = getMaxStep(slides[currentIndex]);
    currentStep = revealAll ? maxStep : (maxStep > 0 ? 1 : 0);
    applyStepState(slides[currentIndex], currentStep);
    updateChrome();
    history.replaceState(null, '', `#slide-${currentIndex + 1}`);
  }

  function nextAction() {
    const maxStep = getMaxStep(slides[currentIndex]);
    if (currentStep < maxStep) {
      currentStep++;
      applyStepState(slides[currentIndex], currentStep);
      updateChrome();
    } else if (currentIndex < totalSlides - 1) {
      goToSlide(currentIndex + 1, false);
    }
  }

  function prevAction() {
    if (currentStep > 1) {
      currentStep--;
      applyStepState(slides[currentIndex], currentStep);
      updateChrome();
    } else if (currentIndex > 0) {
      goToSlide(currentIndex - 1, true);
    }
  }

  function revealCurrentAll() {
    const maxStep = getMaxStep(slides[currentIndex]);
    currentStep = maxStep;
    applyStepState(slides[currentIndex], currentStep);
    updateChrome();
  }

  function switchCrashTab(key) {
    const img = document.getElementById('crashChartImg');
    const cap = document.getElementById('crashChartCaption');
    const tabs = document.querySelectorAll('.crash-tab');
    if (!img) return;
    tabs.forEach(t => t.classList.toggle('active', t.dataset.fig === key));
    if (key === 'fig3') {
      img.src = 'assets/figures/fig3_bvh_vic_regime_lag_en.png';
      if (cap) cap.textContent = 'Fig 3: Double Regime-Lag — M=1260d held 55–97% VIC through the -58% crash and lagged the 12x rebound (2.29x vs. 5.25x for 324d).';
    } else {
      img.src = 'assets/figures/fig2_bvh_vic_counterexample_en.png';
      if (cap) cap.textContent = 'Fig 2: Extending M beyond M* = 647d destroys utility (ΔU = -7.08% at 1260d) as the 1Y spread undergoes a massive reversal.';
    }
  }

  document.querySelectorAll('.crash-tab').forEach(btn => {
    btn.addEventListener('click', () => switchCrashTab(btn.dataset.fig));
  });

  // Live M* = D / Δ² Simulator (Slide 11)
  function initSimulator() {
    const elDelta = document.getElementById('simDelta');
    const elVol = document.getElementById('simVol');
    const elM = document.getElementById('simM');
    const outDelta = document.getElementById('valDelta');
    const outVol = document.getElementById('valVol');
    const outM = document.getElementById('valM');
    const outMStar = document.getElementById('simMStar');
    const outYears = document.getElementById('simYears');
    const outVerdict = document.getElementById('simVerdict');
    if (!elDelta || !elVol || !elM) return;

    function updateSim() {
      const deltaAnn = parseFloat(elDelta.value); // e.g. 0.12 = 12%/yr
      const volAnn = parseFloat(elVol.value);     // e.g. 0.42 = 42%/yr
      const mDays = parseInt(elM.value, 10);

      // Daily scale: D_daily = volAnn^2 / 252, Delta_daily = deltaAnn / 252
      // M* = D_daily / Delta_daily^2 = 252 * (volAnn / deltaAnn)^2
      const mStar = Math.round(252 * Math.pow(volAnn / deltaAnn, 2));
      const yrs = (mStar / 252).toFixed(2);

      outDelta.textContent = `${(deltaAnn * 100).toFixed(1)}% / yr`;
      outVol.textContent = `${(volAnn * 100).toFixed(0)}% / yr`;
      outM.textContent = `${mDays.toLocaleString()}d (${(mDays / 252).toFixed(1)} yrs)`;
      outMStar.textContent = `${mStar.toLocaleString()}d`;
      outYears.textContent = `≈ ${yrs} years needed`;

      if (mDays > mStar) {
        outVerdict.textContent = 'MVO WINS';
        outVerdict.className = 'sim-verdict win';
      } else {
        outVerdict.textContent = '50/50 EW WINS';
        outVerdict.className = 'sim-verdict lose';
      }
    }

    [elDelta, elVol, elM].forEach(el => el.addEventListener('input', updateSim));
    updateSim();
  }

  function openOverview() {
    overviewGrid.innerHTML = '';
    slides.forEach((s, i) => {
      const item = document.createElement('div');
      item.className = 'ov-item' + (i === currentIndex ? ' active' : '');
      item.innerHTML = `<div class="ov-num">SLIDE ${String(i + 1).padStart(2, '0')}</div><div>${s.dataset.title || ''}</div>`;
      item.addEventListener('click', () => {
        closeOverview();
        goToSlide(i, true);
      });
      overviewGrid.appendChild(item);
    });
    overviewOverlay.classList.add('open');
  }

  function closeOverview() {
    overviewOverlay.classList.remove('open');
  }

  btnNext.addEventListener('click', nextAction);
  if (edgeNext) edgeNext.addEventListener('click', nextAction);
  btnPrev.addEventListener('click', prevAction);
  btnRevealAll.addEventListener('click', revealCurrentAll);
  btnOverview.addEventListener('click', openOverview);
  btnCloseOverview.addEventListener('click', closeOverview);
  btnFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  });

  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (overviewOverlay.classList.contains('open')) {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'o') closeOverview();
      return;
    }
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
      e.preventDefault();
      nextAction();
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      prevAction();
    } else if (e.key.toLowerCase() === 's') {
      revealCurrentAll();
    } else if (e.key.toLowerCase() === 'o') {
      openOverview();
    } else if (e.key.toLowerCase() === 'f') {
      btnFullscreen.click();
    }
  });

  window.__DECK__ = { goToSlide, nextAction, prevAction, revealCurrentAll, totalSlides };

  window.addEventListener('DOMContentLoaded', () => {
    if (window.renderMathInElement) {
      renderMathInElement(document.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    }
    fitStage();
    initSimulator();
    const hashMatch = window.location.hash.match(/^#slide-(\d+)$/);
    const startIdx = hashMatch ? parseInt(hashMatch[1], 10) - 1 : 0;
    goToSlide(startIdx, false);
  });
})();
