// 《正義：一場思辨之旅》3D知識星球 — 互動教學控制器、個人正義羅盤與狀態管理

(function () {
  const STORAGE_KEY = 'justice_3d_planet_state_v1';

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { visited: [], choices: {}, quizzes: {} };
      const parsed = JSON.parse(raw);
      return {
        visited: Array.isArray(parsed.visited) ? parsed.visited : [],
        choices: parsed.choices && typeof parsed.choices === 'object' ? parsed.choices : {},
        quizzes: parsed.quizzes && typeof parsed.quizzes === 'object' ? parsed.quizzes : {}
      };
    } catch (_) {
      return { visited: [], choices: {}, quizzes: {} };
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          visited: Array.from(state.visitedSet),
          choices: state.choices,
          quizzes: state.quizzes
        })
      );
    } catch (_) {}
  }

  function initJusticePlanetApp() {
    const chapters = window.JUSTICE_CHAPTERS || [];
    const axes = window.JUSTICE_AXES || {};
    const saved = loadSavedState();

    const appState = {
      mode: 'panorama', // 'panorama' | 'planet' | 'core'
      activeChapter: null,
      activeTab: 'lecture', // 'lecture' | 'dilemma' | 'quiz'
      visitedSet: new Set(saved.visited),
      choices: saved.choices, // { [chapterId]: optionId }
      quizzes: saved.quizzes // { [chapterId]: choiceIndex }
    };

    const sound = new window.JusticeSoundEngine();

    // DOM 節點
    const stageEl = document.getElementById('canvas-stage');
    const labelsEl = document.getElementById('labels-layer');
    const loadingEl = document.getElementById('loading-veil');
    const dockEl = document.getElementById('orbit-dock');
    const btnPanorama = document.getElementById('btn-panorama');
    const btnCoreCompass = document.getElementById('btn-core-compass');
    const btnAudio = document.getElementById('btn-audio');
    const audioLabel = document.getElementById('audio-label');
    const progressText = document.getElementById('progress-count');

    const drawerEl = document.getElementById('study-drawer');
    const drawerSheetHandle = document.getElementById('drawer-sheet-handle');
    const gestureHintEl = document.getElementById('gesture-hint');
    const drawerUnitPill = document.getElementById('drawer-unit-pill');
    const drawerAxisPill = document.getElementById('drawer-axis-pill');
    const drawerTitle = document.getElementById('drawer-title');
    const drawerSubtitle = document.getElementById('drawer-subtitle');
    const drawerTabsWrap = document.getElementById('drawer-tabs');
    const drawerBody = document.getElementById('drawer-body');
    const drawerFooter = document.getElementById('drawer-footer');
    const btnCloseDrawer = document.getElementById('btn-close-drawer');
    const btnPrevUnit = document.getElementById('btn-prev-unit');
    const btnNextUnit = document.getElementById('btn-next-unit');

    // Tweaks 控制
    const btnTweaksToggle = document.getElementById('btn-tweaks-toggle');
    const tweaksPanel = document.getElementById('tweaks-panel');
    const btnTweaksClose = document.getElementById('btn-tweaks-close');
    const inputOrbitSpeed = document.getElementById('tweak-orbit-speed');
    const inputPauseFocus = document.getElementById('tweak-pause-focus');
    const inputBloom = document.getElementById('tweak-bloom');
    const inputLabels = document.getElementById('tweak-labels');
    const inputAmbient = document.getElementById('tweak-ambient');

    // 初始化 Three.js 3D 星球系統
    const planetScene = new window.JusticePlanetScene({
      container: stageEl,
      labelsContainer: labelsEl,
      chapters,
      onSelectChapter: (chapter) => {
        openChapterDrawer(chapter);
        sound.playPlanetSelect(chapter);
      },
      onSelectCore: () => {
        openCoreOverview();
        sound.playCoreSelect();
      },
      onHoverChange: (info) => {
        sound.playHoverPing(info.orbitIndex || 0);
      },
      onCameraModeChange: (mode, chapter) => {
        appState.mode = mode;
        syncDockHighlight(mode === 'planet' && chapter ? chapter.id : mode === 'core' ? 'core' : null);
      }
    });

    // 建立底部 10 單元星軌導航列
    function buildOrbitDock() {
      dockEl.innerHTML = '';

      const coreBtn = document.createElement('button');
      coreBtn.type = 'button';
      coreBtn.className = 'dock-item';
      coreBtn.dataset.dockId = 'core';
      coreBtn.title = '正義母星：全書總覽與思辨羅盤';
      coreBtn.innerHTML = `<span class="dock-item__dot" style="background:#e6c27a"></span><span>母星</span>`;
      coreBtn.addEventListener('click', () => {
        planetScene.focusCore(true);
      });
      dockEl.appendChild(coreBtn);

      chapters.forEach((ch) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dock-item';
        btn.dataset.dockId = String(ch.id);
        btn.title = `${ch.code}｜${ch.title}（${ch.subtitle}）`;
        btn.innerHTML = `<span class="dock-item__dot" style="background:${ch.primaryColor}"></span><span>${String(ch.id).padStart(2, '0')}</span>`;
        btn.addEventListener('click', () => {
          planetScene.focusChapter(ch.id, true);
        });
        dockEl.appendChild(btn);
      });
    }

    function syncDockHighlight(activeId) {
      const items = dockEl.querySelectorAll('.dock-item');
      items.forEach((el) => {
        const id = el.dataset.dockId;
        el.classList.toggle('is-active', String(activeId) === id);
        if (id !== 'core') {
          el.classList.toggle('is-visited', appState.visitedSet.has(Number(id)));
        }
      });
      progressText.textContent = `${appState.visitedSet.size} / ${chapters.length}`;
      planetScene.markVisitedChapters(appState.visitedSet);
    }

    function computeMoralCompassTotals() {
      const totals = { welfare: 0, freedom: 0, virtue: 0, answeredCount: 0 };
      chapters.forEach((ch) => {
        const chosenId = appState.choices[ch.id];
        if (!chosenId) return;
        const opt = ch.dilemma.options.find((o) => o.id === chosenId);
        if (!opt) return;
        totals.answeredCount += 1;
        totals.welfare += opt.weights.welfare || 0;
        totals.freedom += opt.weights.freedom || 0;
        totals.virtue += opt.weights.virtue || 0;
      });
      const sum = totals.welfare + totals.freedom + totals.virtue;
      totals.pctWelfare = sum > 0 ? Math.round((totals.welfare / sum) * 100) : 33;
      totals.pctFreedom = sum > 0 ? Math.round((totals.freedom / sum) * 100) : 34;
      totals.pctVirtue = sum > 0 ? Math.max(0, 100 - totals.pctWelfare - totals.pctFreedom) : 33;
      return totals;
    }

    function openChapterDrawer(chapter) {
      appState.activeChapter = chapter;
      appState.visitedSet.add(chapter.id);
      saveState(appState);
      syncDockHighlight(chapter.id);

      const ax = axes[chapter.axis] || axes.welfare;
      drawerUnitPill.textContent = `${chapter.code} ・ ${chapter.planetName}`;
      drawerAxisPill.textContent = ax.name;
      drawerAxisPill.className = `axis-pill axis-pill--${chapter.axis}`;
      drawerTitle.textContent = chapter.title;
      drawerSubtitle.textContent = `${chapter.subtitle}｜代表哲學家：${chapter.philosophers}`;

      drawerTabsWrap.style.display = 'grid';
      drawerFooter.style.display = 'flex';
      renderChapterTabContent();
      drawerEl.classList.remove('is-minimized');
      drawerEl.classList.add('is-open');
      if (gestureHintEl) gestureHintEl.style.opacity = '0';
    }

    function setActiveTab(tabName) {
      appState.activeTab = tabName;
      const tabBtns = drawerTabsWrap.querySelectorAll('.drawer-tab');
      tabBtns.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.tab === tabName);
      });
      if (appState.activeChapter) {
        renderChapterTabContent();
      }
    }

    function renderChapterTabContent() {
      const ch = appState.activeChapter;
      if (!ch) return;

      const tabBtns = drawerTabsWrap.querySelectorAll('.drawer-tab');
      tabBtns.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.tab === appState.activeTab);
      });

      drawerBody.scrollTop = 0;

      if (appState.activeTab === 'lecture') {
        const cardsHtml = ch.coreConcepts
          .map(
            (c) => `
            <article class="concept-card">
              <h4 class="concept-card__term">${c.term}</h4>
              <p class="concept-card__detail">${c.detail}</p>
            </article>
          `
          )
          .join('');

        drawerBody.innerHTML = `
          <p class="drawer-lead">${ch.summary}</p>
          <div class="concept-list">${cardsHtml}</div>
          <blockquote class="philosopher-quote">${ch.quote}</blockquote>
        `;
      } else if (appState.activeTab === 'dilemma') {
        const selectedOptId = appState.choices[ch.id] || null;
        const selectedOpt = ch.dilemma.options.find((o) => o.id === selectedOptId);

        const optionsHtml = ch.dilemma.options
          .map(
            (opt) => `
            <button type="button" class="choice-btn ${selectedOptId === opt.id ? 'is-selected' : ''}" data-opt-id="${opt.id}">
              ${opt.label}
            </button>
          `
          )
          .join('');

        const replyHtml = selectedOpt
          ? `
            <div class="sandel-reply">
              <span class="sandel-reply__tag">SANDEL SOCRATIC PROBE</span>
              <div>${selectedOpt.sandelReply}</div>
            </div>
          `
          : '';

        drawerBody.innerHTML = `
          <div class="dilemma-box">
            <h3 class="dilemma-box__title">${ch.dilemma.title}</h3>
            <p class="dilemma-box__scenario">${ch.dilemma.scenario}</p>
            <div class="choice-stack" id="dilemma-options">${optionsHtml}</div>
            <div id="dilemma-feedback">${replyHtml}</div>
          </div>
        `;

        drawerBody.querySelectorAll('[data-opt-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const optId = btn.dataset.optId;
            const chosen = ch.dilemma.options.find((o) => o.id === optId);
            if (!chosen) return;
            appState.choices[ch.id] = optId;
            saveState(appState);
            sound.playChoiceCadence(chosen.weights);
            renderChapterTabContent();
          });
        });
      } else if (appState.activeTab === 'quiz') {
        const answeredIdx =
          typeof appState.quizzes[ch.id] === 'number' ? appState.quizzes[ch.id] : null;

        const quizChoicesHtml = ch.quiz.choices
          .map((text, idx) => {
            let stateClass = '';
            if (answeredIdx !== null) {
              if (idx === ch.quiz.answerIndex) stateClass = 'is-correct';
              else if (idx === answeredIdx) stateClass = 'is-wrong';
            }
            return `
              <button type="button" class="choice-btn ${stateClass}" data-quiz-idx="${idx}">
                ${text}
              </button>
            `;
          })
          .join('');

        const explainHtml =
          answeredIdx !== null
            ? `
              <div class="sandel-reply">
                <span class="sandel-reply__tag">${
                  answeredIdx === ch.quiz.answerIndex ? 'CONCEPT VERIFIED ・ 觀念正確' : 'CONCEPT REVIEW ・ 思辨解析'
                }</span>
                <div>${ch.quiz.explanation}</div>
              </div>
            `
            : '';

        drawerBody.innerHTML = `
          <div class="dilemma-box">
            <h3 class="dilemma-box__title">單元概念檢核</h3>
            <p class="dilemma-box__scenario">${ch.quiz.question}</p>
            <div class="choice-stack">${quizChoicesHtml}</div>
            ${explainHtml}
          </div>
        `;

        drawerBody.querySelectorAll('[data-quiz-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.quizIdx);
            appState.quizzes[ch.id] = idx;
            saveState(appState);
            sound.playQuizFeedback(idx === ch.quiz.answerIndex);
            renderChapterTabContent();
          });
        });
      }
    }

    function openCoreOverview() {
      appState.activeChapter = null;
      syncDockHighlight('core');

      drawerUnitPill.textContent = 'CENTRAL STAR ・ 思辨母星';
      drawerAxisPill.textContent = '全書總覽與正義羅盤';
      drawerAxisPill.className = 'axis-pill axis-pill--welfare';
      drawerTitle.textContent = '《正義：一場思辨之旅》星系導覽';
      drawerSubtitle.textContent = '麥可・桑德爾（Michael J. Sandel）10 個單元哲學地圖';

      drawerTabsWrap.style.display = 'none';
      drawerFooter.style.display = 'none';
      drawerBody.scrollTop = 0;

      const stats = computeMoralCompassTotals();
      let quizCorrect = 0;
      chapters.forEach((ch) => {
        if (appState.quizzes[ch.id] === ch.quiz.answerIndex) quizCorrect += 1;
      });

      const unitLinksHtml = chapters
        .map(
          (ch) => `
          <button type="button" class="choice-btn" data-jump-unit="${ch.id}" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <span><strong>${String(ch.id).padStart(2, '0')}・${ch.title}</strong>（${ch.subtitle}）</span>
            <span style="font-family:var(--font-mono);font-size:12px;color:${ch.primaryColor};flex-shrink:0;">${
              appState.visitedSet.has(ch.id) ? '已探索' : '前往'
            }</span>
          </button>
        `
        )
        .join('');

      drawerBody.innerHTML = `
        <p class="drawer-lead">
          本座 3D 知識星系以三條傾斜星軌串起桑德爾全書的 10 個單元：內圈琥珀軌道探討<strong>最大福祉</strong>，中圈青藍軌道剖析<strong>個人自由與公平權利</strong>，外圈赤陶軌道追尋<strong>公民美德與共善生活</strong>。
        </p>
        <div class="compass-meter">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--ink-secondary);">
            <span>你的思辨傾向光譜（已完成 ${stats.answeredCount}/10 困境抉擇）</span>
            <span>概念檢核答對 ${quizCorrect}/10</span>
          </div>
          <div class="meter-row">
            <div class="meter-row__head">
              <span style="color:var(--axis-welfare)">福祉軸（功利與效益）</span>
              <span>${stats.pctWelfare}%</span>
            </div>
            <div class="meter-bar">
              <div class="meter-bar__fill" style="width:${stats.pctWelfare}%;background:var(--axis-welfare)"></div>
            </div>
          </div>
          <div class="meter-row">
            <div class="meter-row__head">
              <span style="color:var(--axis-freedom)">自由軸（權利與公平契約）</span>
              <span>${stats.pctFreedom}%</span>
            </div>
            <div class="meter-bar">
              <div class="meter-bar__fill" style="width:${stats.pctFreedom}%;background:var(--axis-freedom)"></div>
            </div>
          </div>
          <div class="meter-row">
            <div class="meter-row__head">
              <span style="color:var(--axis-virtue)">美德軸（目的論與社群共善）</span>
              <span>${stats.pctVirtue}%</span>
            </div>
            <div class="meter-bar">
              <div class="meter-bar__fill" style="width:${stats.pctVirtue}%;background:var(--axis-virtue)"></div>
            </div>
          </div>
        </div>
        <h4 class="concept-card__term" style="margin:12px 0 10px;">點選任一知識星球立即飛行前往：</h4>
        <div class="choice-stack">${unitLinksHtml}</div>
      `;

      drawerBody.querySelectorAll('[data-jump-unit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.jumpUnit);
          planetScene.focusChapter(id, true);
        });
      });

      drawerEl.classList.remove('is-minimized');
      drawerEl.classList.add('is-open');
      if (gestureHintEl) gestureHintEl.style.opacity = '0';
    }

    function returnToPanorama() {
      drawerEl.classList.remove('is-open', 'is-minimized');
      if (gestureHintEl) gestureHintEl.style.opacity = '1';
      appState.activeChapter = null;
      planetScene.resetToPanorama();
      sound.playOverviewChime();
    }

    // 綁定頂部控制按鈕與快捷鍵
    btnPanorama.addEventListener('click', () => {
      returnToPanorama();
    });

    btnCoreCompass.addEventListener('click', () => {
      planetScene.focusCore(true);
    });

    btnAudio.addEventListener('click', async () => {
      const isMuted = await sound.toggleMute();
      audioLabel.textContent = isMuted ? '星軌靜音' : '星軌和聲';
      btnAudio.setAttribute('aria-pressed', String(!isMuted));
    });

    btnCloseDrawer.addEventListener('click', () => {
      drawerEl.classList.remove('is-open', 'is-minimized');
      if (gestureHintEl) gestureHintEl.style.opacity = '1';
    });

    // 行動裝置底部抽屜點擊或上下滑動把手收合／展開
    if (drawerSheetHandle) {
      let handleStartY = null;
      drawerSheetHandle.addEventListener('pointerdown', (e) => {
        handleStartY = e.clientY;
      });
      drawerSheetHandle.addEventListener('pointerup', (e) => {
        if (handleStartY === null) return;
        const dy = e.clientY - handleStartY;
        handleStartY = null;
        if (dy > 24) {
          drawerEl.classList.add('is-minimized');
        } else if (dy < -24) {
          drawerEl.classList.remove('is-minimized');
        } else {
          drawerEl.classList.toggle('is-minimized');
        }
      });
    }

    drawerTabsWrap.querySelectorAll('.drawer-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveTab(btn.dataset.tab);
      });
    });

    btnPrevUnit.addEventListener('click', () => {
      if (!appState.activeChapter) return;
      const prevId = appState.activeChapter.id <= 1 ? chapters.length : appState.activeChapter.id - 1;
      planetScene.focusChapter(prevId, true);
    });

    btnNextUnit.addEventListener('click', () => {
      if (!appState.activeChapter) return;
      const nextId = appState.activeChapter.id >= chapters.length ? 1 : appState.activeChapter.id + 1;
      planetScene.focusChapter(nextId, true);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        returnToPanorama();
      } else if (e.key === 'ArrowRight' && appState.activeChapter) {
        btnNextUnit.click();
      } else if (e.key === 'ArrowLeft' && appState.activeChapter) {
        btnPrevUnit.click();
      }
    });

    // Tweaks 即時參數調整
    btnTweaksToggle.addEventListener('click', () => {
      const isHidden = tweaksPanel.hasAttribute('hidden');
      if (isHidden) tweaksPanel.removeAttribute('hidden');
      else tweaksPanel.setAttribute('hidden', '');
    });

    btnTweaksClose.addEventListener('click', () => {
      tweaksPanel.setAttribute('hidden', '');
    });

    inputOrbitSpeed.addEventListener('input', (e) => {
      planetScene.setOrbitSpeedMultiplier(parseFloat(e.target.value));
    });

    inputPauseFocus.addEventListener('change', (e) => {
      planetScene.pauseOrbitOnFocus = e.target.checked;
    });

    inputBloom.addEventListener('change', (e) => {
      planetScene.setBloomEnabled(e.target.checked);
    });

    inputLabels.addEventListener('change', (e) => {
      planetScene.setLabelsVisible(e.target.checked);
    });

    inputAmbient.addEventListener('change', (e) => {
      sound.setAmbientEnabled(e.target.checked);
    });

    // 首次點擊畫布時自動解鎖 WebAudio
    window.addEventListener(
      'pointerdown',
      () => {
        if (!sound.initialized && !sound.muted) {
          sound.init().then((ok) => {
            if (ok) {
              audioLabel.textContent = '星軌和聲';
              btnAudio.setAttribute('aria-pressed', 'true');
            }
          });
        }
      },
      { once: true }
    );

    buildOrbitDock();
    syncDockHighlight(null);

    // 移除載入遮罩
    requestAnimationFrame(() => {
      loadingEl.classList.add('is-hidden');
    });

    // 暴露測試與除錯介面
    window.JUSTICE_APP = {
      planetScene,
      sound,
      appState,
      returnToPanorama
    };
  }

  if (window.THREE_BUNDLE && window.THREE_BUNDLE.THREE) {
    initJusticePlanetApp();
  } else {
    window.addEventListener('three-ready', initJusticePlanetApp, { once: true });
  }
})();
