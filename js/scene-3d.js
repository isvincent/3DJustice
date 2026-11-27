// Three.js 【3D知識星球：正義思辨天球儀】場景、幾何雕塑、光源與鏡頭控制系統
// 支援桌面滑鼠拖曳旋轉＋滾輪縮放、手機單指旋轉＋雙指縮放、點擊聚焦星球與一鍵回到全景

(function () {
  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // 程序化繪製星球表面紋理與經緯刻線
  function createPlanetTexture(THREE, primaryHex, secondaryHex, accentHex, seed) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, secondaryHex);
    grad.addColorStop(0.32, primaryHex);
    grad.addColorStop(0.52, accentHex);
    grad.addColorStop(0.7, primaryHex);
    grad.addColorStop(1, secondaryHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 繪製大氣紋理帶與星體地貌斑塊
    let s = seed * 137.5;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };

    for (let i = 0; i < 22; i++) {
      const y = rand() * canvas.height;
      const h = 3 + rand() * 16;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(8,11,18,0.18)';
      ctx.fillRect(0, y, canvas.width, h);
    }

    for (let i = 0; i < 36; i++) {
      const x = rand() * canvas.width;
      const y = 24 + rand() * (canvas.height - 48);
      const rx = 8 + rand() * 34;
      const ry = 4 + rand() * 14;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,248,230,0.11)' : 'rgba(10,14,24,0.16)';
      ctx.fill();
    }

    // 天球儀細緻經緯網格線
    ctx.strokeStyle = 'rgba(242, 236, 225, 0.14)';
    ctx.lineWidth = 1;
    for (let lat = 32; lat < canvas.height; lat += 32) {
      ctx.beginPath();
      ctx.moveTo(0, lat);
      ctx.lineTo(canvas.width, lat);
      ctx.stroke();
    }
    for (let lon = 64; lon < canvas.width; lon += 64) {
      ctx.beginPath();
      ctx.moveTo(lon, 0);
      ctx.lineTo(lon, canvas.height);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  class JusticePlanetScene {
    constructor(options) {
      this.container = options.container;
      this.labelsContainer = options.labelsContainer;
      this.chapters = options.chapters || [];
      this.onSelectChapter = options.onSelectChapter || (() => {});
      this.onSelectCore = options.onSelectCore || (() => {});
      this.onHoverChange = options.onHoverChange || (() => {});
      this.onCameraModeChange = options.onCameraModeChange || (() => {});

      const bundle = window.THREE_BUNDLE;
      if (!bundle || !bundle.THREE) {
        throw new Error('Three.js bundle not loaded.');
      }
      this.THREE = bundle.THREE;
      this.OrbitControls = bundle.OrbitControls;
      this.EffectComposer = bundle.EffectComposer;
      this.RenderPass = bundle.RenderPass;
      this.UnrealBloomPass = bundle.UnrealBloomPass;

      this.planetEntries = [];
      this.interactiveMeshes = [];
      this.hoveredEntry = null;
      this.focusedTarget = null; // null | 'core' | chapterEntry

      this.orbitSpeedMultiplier = 1.0;
      this.pauseOrbitOnFocus = true;
      this.bloomEnabled = true;
      this.showLabels = true;
      this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (this.reducedMotion) {
        this.orbitSpeedMultiplier = 0.25;
      }

      this.cameraAnim = null;
      this.clock = new this.THREE.Clock();
      this.elapsed = 0;

      this.pointerDownPos = { x: 0, y: 0 };
      this.isDraggingPointer = false;

      this.initScene();
      this.buildStarfield();
      this.buildCentralCore();
      this.buildAxisBeltRings();
      this.buildChapterPlanets();
      this.bindEvents();
      this.animate();
    }

    getPanoramicView() {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const isPortrait = h > w * 1.05;
      if (isPortrait) {
        return {
          position: new this.THREE.Vector3(0, 48, 86),
          target: new this.THREE.Vector3(0, -2, 0)
        };
      }
      return {
        position: new this.THREE.Vector3(0, 34, 62),
        target: new this.THREE.Vector3(0, 0, 0)
      };
    }

    initScene() {
      const { THREE, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass } = this;
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x080b12);
      this.scene.fog = new THREE.FogExp2(0x080b12, 0.0048);

      this.camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 320);
      const pano = this.getPanoramicView();
      this.camera.position.copy(pano.position);

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.domElement.style.touchAction = 'none';
      this.container.appendChild(this.renderer.domElement);

      // OrbitControls：桌面拖曳旋轉＋滾輪縮放；手機單指旋轉＋雙指縮放
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.065;
      this.controls.enableRotate = true;
      this.controls.enableZoom = true;
      this.controls.enablePan = true;
      this.controls.rotateSpeed = 0.78;
      this.controls.zoomSpeed = 0.95;
      this.controls.minDistance = 5.2;
      this.controls.maxDistance = 115;
      this.controls.maxPolarAngle = Math.PI * 0.88;
      this.controls.minPolarAngle = 0.08;
      this.controls.target.copy(pano.target);
      this.controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN
      };

      // 多層次立體光源：天球環境光＋母星點光源＋冷暖雙向輪廓光
      const hemiLight = new THREE.HemisphereLight(0xdce8f8, 0x16121d, 0.78);
      this.scene.add(hemiLight);

      this.corePointLight = new THREE.PointLight(0xffe0a3, 3.6, 145, 0.95);
      this.corePointLight.position.set(0, 0, 0);
      this.scene.add(this.corePointLight);

      const rimLight = new THREE.DirectionalLight(0x7ac7e3, 1.15);
      rimLight.position.set(-40, 48, -32);
      this.scene.add(rimLight);

      const warmFillLight = new THREE.DirectionalLight(0xe6c27a, 0.72);
      warmFillLight.position.set(35, 22, 40);
      this.scene.add(warmFillLight);

      // Post-processing 微光暈效果
      if (EffectComposer && RenderPass && UnrealBloomPass) {
        this.composer = new EffectComposer(this.renderer);
        const renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(renderPass);
        this.bloomPass = new UnrealBloomPass(
          new THREE.Vector2(width, height),
          0.42,
          0.65,
          0.72
        );
        this.composer.addPass(this.bloomPass);
      }

      this.raycaster = new THREE.Raycaster();
      this.pointerNDC = new THREE.Vector2();
    }

    buildStarfield() {
      const { THREE } = this;
      const count = 2400;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);

      const palette = [
        new THREE.Color(0xf2ece1),
        new THREE.Color(0xe6c27a),
        new THREE.Color(0x9bd7e5),
        new THREE.Color(0xe59c87)
      ];

      for (let i = 0; i < count; i++) {
        const r = 68 + Math.random() * 145;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.cos(phi) * 0.78;
        positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

        const c = palette[i % palette.length];
        const dim = 0.55 + Math.random() * 0.45;
        colors[i * 3] = c.r * dim;
        colors[i * 3 + 1] = c.g * dim;
        colors[i * 3 + 2] = c.b * dim;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.PointsMaterial({
        size: 0.52,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      });

      this.starfield = new THREE.Points(geo, mat);
      this.scene.add(this.starfield);
    }

    buildCentralCore() {
      const { THREE } = this;
      this.coreGroup = new THREE.Group();
      this.scene.add(this.coreGroup);

      // 中心「正義天球母星」
      const coreTex = createPlanetTexture(THREE, '#C9963B', '#4B361C', '#F8E3B4', 42);
      const coreGeo = new THREE.SphereGeometry(3.85, 48, 36);
      const coreMat = new THREE.MeshStandardMaterial({
        map: coreTex,
        roughness: 0.36,
        metalness: 0.35,
        emissive: new THREE.Color(0xd99b38),
        emissiveIntensity: 0.34
      });
      this.coreSphere = new THREE.Mesh(coreGeo, coreMat);
      this.coreSphere.userData = { kind: 'core' };
      this.coreGroup.add(this.coreSphere);
      this.interactiveMeshes.push(this.coreSphere);

      // 暖金大氣光暈殼
      const haloGeo = new THREE.SphereGeometry(4.45, 36, 24);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xf4c97a,
        transparent: true,
        opacity: 0.14,
        side: THREE.BackSide,
        depthWrite: false
      });
      this.coreHalo = new THREE.Mesh(haloGeo, haloMat);
      this.coreGroup.add(this.coreHalo);

      // 三層古典黃銅渾天儀環 (Armillary Gimbals)
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xe6c27a,
        metalness: 0.82,
        roughness: 0.24,
        emissive: 0x5c4318,
        emissiveIntensity: 0.25
      });

      this.armillaryRings = [];
      const ringSpecs = [
        { r: 5.1, tube: 0.065, rx: 0.4, ry: 0.2, speedX: 0.18, speedY: 0.24 },
        { r: 5.85, tube: 0.055, rx: -0.65, ry: 0.8, speedX: -0.14, speedY: 0.19 },
        { r: 6.6, tube: 0.045, rx: 1.15, ry: -0.3, speedX: 0.09, speedY: -0.15 }
      ];

      ringSpecs.forEach((spec) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(spec.r, spec.tube, 16, 96), brassMat);
        ring.rotation.set(spec.rx, spec.ry, 0);
        ring.userData = { speedX: spec.speedX, speedY: spec.speedY, kind: 'core' };
        this.coreGroup.add(ring);
        this.armillaryRings.push(ring);
      });

      // 母星北極「正義天秤」立體雕塑冠冕
      this.scaleCrest = new THREE.Group();
      this.scaleCrest.position.set(0, 5.25, 0);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.5, 12), brassMat);
      this.scaleCrest.add(pillar);

      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.09), brassMat);
      beam.position.y = 0.65;
      this.scaleCrest.add(beam);

      [-1.2, 1.2].forEach((xPos) => {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 8), brassMat);
        cord.position.set(xPos, 0.32, 0);
        this.scaleCrest.add(cord);

        const pan = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
          brassMat
        );
        pan.position.set(xPos, 0.05, 0);
        this.scaleCrest.add(pan);
      });
      this.coreGroup.add(this.scaleCrest);

      // 建立母星 3D 浮動標籤
      this.coreLabelEl = document.createElement('button');
      this.coreLabelEl.type = 'button';
      this.coreLabelEl.className = 'planet-tag planet-tag--core';
      this.coreLabelEl.innerHTML = '<span class="planet-tag__code">CORE</span><span class="planet-tag__title">正義母星・總覽羅盤</span>';
      this.coreLabelEl.addEventListener('click', (e) => {
        e.stopPropagation();
        this.focusCore(true);
      });
      this.labelsContainer.appendChild(this.coreLabelEl);
    }

    buildAxisBeltRings() {
      const { THREE } = this;
      // 三大哲學星域分界光環：福祉帶、自由帶、美德帶
      const belts = [
        { radius: 13.85, color: 0xe09f3e, opacity: 0.16 },
        { radius: 24.8, color: 0x4ea8b8, opacity: 0.14 },
        { radius: 38.6, color: 0xd46a5a, opacity: 0.14 }
      ];

      belts.forEach((b) => {
        const geo = new THREE.RingGeometry(b.radius - 0.12, b.radius + 0.12, 128);
        const mat = new THREE.MeshBasicMaterial({
          color: b.color,
          transparent: true,
          opacity: b.opacity,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = Math.PI * 0.5;
        this.scene.add(mesh);
      });
    }

    buildChapterPlanets() {
      const { THREE } = this;

      this.chapters.forEach((chapter) => {
        // 繪製該單元的獨立傾斜星軌線
        const orbitPoints = [];
        const segments = 128;
        for (let i = 0; i <= segments; i++) {
          const theta = (i / segments) * Math.PI * 2;
          const x = Math.cos(theta) * chapter.orbitRadius;
          const z = Math.sin(theta) * chapter.orbitRadius;
          const y = Math.sin(theta) * chapter.orbitRadius * Math.sin(chapter.inclination);
          orbitPoints.push(new THREE.Vector3(x, y, z));
        }
        const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPoints);
        const orbitMat = new THREE.LineBasicMaterial({
          color: new THREE.Color(chapter.primaryColor),
          transparent: true,
          opacity: 0.24
        });
        const orbitLine = new THREE.Line(orbitGeo, orbitMat);
        this.scene.add(orbitLine);

        // 建立星球根節點與特色 3D 幾何雕塑模型
        const rootGroup = new THREE.Group();
        this.scene.add(rootGroup);

        const sculpture = this.createSculptureForChapter(chapter);
        rootGroup.add(sculpture.group);

        // 隱形放大點擊碰撞球，提升手機單指點擊精準度
        const hitGeo = new THREE.SphereGeometry(chapter.planetSize * 2.15, 16, 12);
        const hitMat = new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false
        });
        const hitSphere = new THREE.Mesh(hitGeo, hitMat);
        rootGroup.add(hitSphere);

        // 選取光環指示器
        const selectRingGeo = new THREE.RingGeometry(chapter.planetSize * 1.75, chapter.planetSize * 1.92, 48);
        const selectRingMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(chapter.accentColor),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const selectRing = new THREE.Mesh(selectRingGeo, selectRingMat);
        rootGroup.add(selectRing);

        // 3D 投影標籤按鈕
        const labelEl = document.createElement('button');
        labelEl.type = 'button';
        labelEl.className = `planet-tag planet-tag--${chapter.axis}`;
        labelEl.dataset.chapterId = String(chapter.id);
        labelEl.innerHTML = `<span class="planet-tag__code">${String(chapter.id).padStart(2, '0')}</span><span class="planet-tag__title">${chapter.title}</span>`;
        labelEl.addEventListener('click', (e) => {
          e.stopPropagation();
          this.focusChapter(chapter.id, true);
        });
        labelEl.addEventListener('mouseenter', () => {
          this.onHoverChange(chapter);
        });
        this.labelsContainer.appendChild(labelEl);

        const entry = {
          chapter,
          angle: chapter.initialAngle,
          rootGroup,
          sculpture,
          hitSphere,
          selectRing,
          selectRingMat,
          orbitLine,
          orbitMat,
          labelEl
        };

        hitSphere.userData = { kind: 'chapter', entry };
        sculpture.primaryMesh.userData = { kind: 'chapter', entry };
        this.interactiveMeshes.push(hitSphere);
        this.planetEntries.push(entry);

        this.updateEntryOrbitPosition(entry, 0);
      });
    }

    createSculptureForChapter(chapter) {
      const { THREE } = this;
      const group = new THREE.Group();
      const r = chapter.planetSize;
      const tex = createPlanetTexture(
        THREE,
        chapter.primaryColor,
        chapter.secondaryColor,
        chapter.accentColor,
        chapter.id * 19
      );

      const baseMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.42,
        metalness: 0.24,
        emissive: new THREE.Color(chapter.primaryColor),
        emissiveIntensity: 0.16
      });

      const accentMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(chapter.accentColor),
        roughness: 0.28,
        metalness: 0.72,
        emissive: new THREE.Color(chapter.primaryColor),
        emissiveIntensity: 0.22
      });

      const secondaryMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(chapter.secondaryColor),
        roughness: 0.35,
        metalness: 0.58
      });

      let primaryMesh;
      const animParts = [];

      switch (chapter.geometryType) {
        case 'triRingCore': {
          // 第1章：福祉、自由、美德 — 三色交錯軌道環繞啟明星
          primaryMesh = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 28), baseMat);
          group.add(primaryMesh);

          const axisColors = [0xe09f3e, 0x4ea8b8, 0xd46a5a];
          axisColors.forEach((col, idx) => {
            const ringMat = new THREE.MeshStandardMaterial({
              color: col,
              metalness: 0.7,
              roughness: 0.25,
              emissive: col,
              emissiveIntensity: 0.25
            });
            const ring = new THREE.Mesh(new THREE.TorusGeometry(r * (1.42 + idx * 0.18), 0.045, 12, 64), ringMat);
            ring.rotation.set(0.5 + idx * 0.9, idx * 0.8, 0.3 * idx);
            group.add(ring);
            animParts.push({ mesh: ring, rx: 0.25 * (idx + 1), ry: -0.2 });
          });
          break;
        }

        case 'utilityCluster': {
          // 第2章：功利主義 — 多面琥珀核心＋多數幸福微衛星群 vs 單一暗影衛星
          primaryMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), baseMat);
          group.add(primaryMesh);

          const swarmGroup = new THREE.Group();
          for (let i = 0; i < 6; i++) {
            const moon = new THREE.Mesh(new THREE.SphereGeometry(r * 0.17, 16, 12), accentMat);
            const a = (i / 6) * Math.PI * 2;
            moon.position.set(Math.cos(a) * r * 1.65, Math.sin(a * 2) * 0.35, Math.sin(a) * r * 1.65);
            swarmGroup.add(moon);
          }
          // 奧美拉司地窖的孤獨暗色對照衛星
          const loneDarkMat = new THREE.MeshStandardMaterial({
            color: 0x23293a,
            roughness: 0.7,
            metalness: 0.3
          });
          const loneMoon = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.24, 0), loneDarkMat);
          loneMoon.position.set(-r * 2.15, -0.45, 0);
          swarmGroup.add(loneMoon);

          group.add(swarmGroup);
          animParts.push({ mesh: swarmGroup, rx: 0.08, ry: 0.55 });
          break;
        }

        case 'crystalFortress': {
          // 第3章：自由至上主義 — 晶稜八面體核心＋自主權利防護晶格籠
          const crystalMat = baseMat.clone();
          crystalMat.flatShading = true;
          primaryMesh = new THREE.Mesh(new THREE.OctahedronGeometry(r * 1.05, 1), crystalMat);
          group.add(primaryMesh);

          const cageGeo = new THREE.IcosahedronGeometry(r * 1.55, 1);
          const cageMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(chapter.accentColor),
            wireframe: true,
            transparent: true,
            opacity: 0.45
          });
          const cage = new THREE.Mesh(cageGeo, cageMat);
          group.add(cage);
          animParts.push({ mesh: cage, rx: -0.18, ry: -0.28 });
          break;
        }

        case 'binaryMarket': {
          // 第4章：市場的角色 — 雙子伴星繞共同質心旋轉＋黃金交易環
          primaryMesh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.82, 32, 24), baseMat);
          primaryMesh.position.set(-r * 0.72, 0, 0);

          const twinMesh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.64, 32, 24), secondaryMat);
          twinMesh.position.set(r * 0.92, 0, 0);

          const binaryPivot = new THREE.Group();
          binaryPivot.add(primaryMesh);
          binaryPivot.add(twinMesh);

          const coinRing = new THREE.Mesh(new THREE.TorusGeometry(r * 1.35, 0.06, 14, 64), accentMat);
          coinRing.rotation.x = Math.PI * 0.5;
          binaryPivot.add(coinRing);

          group.add(binaryPivot);
          animParts.push({ mesh: binaryPivot, rx: 0, ry: 0.65 });
          break;
        }

        case 'kantDodecahedron': {
          // 第5章：康德的自由主義 — 柏拉圖正十二面體純粹理性晶體＋正交定言令式光環
          const kantMat = baseMat.clone();
          kantMat.flatShading = true;
          primaryMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 1.06, 0), kantMat);
          group.add(primaryMesh);

          const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(primaryMesh.geometry),
            new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
          );
          primaryMesh.add(edges);

          const lawRingA = new THREE.Mesh(new THREE.TorusGeometry(r * 1.55, 0.04, 12, 64), accentMat);
          const lawRingB = new THREE.Mesh(new THREE.TorusGeometry(r * 1.55, 0.04, 12, 64), accentMat);
          lawRingB.rotation.x = Math.PI * 0.5;
          const haloPair = new THREE.Group();
          haloPair.add(lawRingA, lawRingB);
          group.add(haloPair);
          animParts.push({ mesh: haloPair, rx: 0.22, ry: 0.3 });
          break;
        }

        case 'veilSphere': {
          // 第6章：羅爾斯的自由主義 — 內層公平核心＋外層半透明「無知之幕」雙層薄紗網殼
          primaryMesh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.9, 32, 24), baseMat);
          group.add(primaryMesh);

          const veilGeo = new THREE.SphereGeometry(r * 1.38, 24, 18);
          const veilMat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(chapter.accentColor),
            transparent: true,
            opacity: 0.26,
            roughness: 0.15,
            metalness: 0.1,
            wireframe: false,
            side: THREE.DoubleSide,
            depthWrite: false
          });
          const veilShell = new THREE.Mesh(veilGeo, veilMat);
          group.add(veilShell);

          const veilWire = new THREE.Mesh(
            new THREE.IcosahedronGeometry(r * 1.44, 2),
            new THREE.MeshBasicMaterial({
              color: new THREE.Color(chapter.secondaryColor),
              wireframe: true,
              transparent: true,
              opacity: 0.3
            })
          );
          group.add(veilWire);
          animParts.push({ mesh: veilWire, rx: 0.12, ry: -0.22 });
          break;
        }

        case 'meridianGate': {
          // 第7章：優惠待遇（大學門檻）— 拱門子午環＋多元光點匯聚階梯
          primaryMesh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.92, 32, 24), baseMat);
          group.add(primaryMesh);

          const gateGroup = new THREE.Group();
          const arch = new THREE.Mesh(new THREE.TorusGeometry(r * 1.48, 0.08, 14, 48, Math.PI), accentMat);
          gateGroup.add(arch);

          const stepRing = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.55, r * 1.7, 0.14, 6, 1, true), secondaryMat);
          stepRing.position.y = -0.05;
          gateGroup.add(stepRing);

          group.add(gateGroup);
          animParts.push({ mesh: gateGroup, rx: 0, ry: 0.35 });
          break;
        }

        case 'aristotleFlute': {
          // 第8章：亞里士多德目的論 — 赤陶核心＋黃金比例螺旋上升笛音軌跡
          primaryMesh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.96, 36, 28), baseMat);
          group.add(primaryMesh);

          const spiralPts = [];
          const turns = 2.6;
          for (let i = 0; i <= 60; i++) {
            const t = i / 60;
            const ang = t * Math.PI * 2 * turns;
            const rad = r * (1.25 + 0.35 * Math.sin(t * Math.PI));
            const y = (t - 0.5) * r * 2.1;
            spiralPts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
          }
          const curve = new THREE.CatmullRomCurve3(spiralPts);
          const helix = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 0.055, 10, false), accentMat);
          group.add(helix);
          animParts.push({ mesh: helix, rx: 0, ry: 0.42 });
          break;
        }

        case 'communityKnot': {
          // 第9章：社群主義 — 核心星球＋交織連帶紐帶結 (TorusKnot)
          primaryMesh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, 32, 24), baseMat);
          group.add(primaryMesh);

          const knotMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(chapter.secondaryColor),
            roughness: 0.32,
            metalness: 0.65,
            emissive: new THREE.Color(chapter.primaryColor),
            emissiveIntensity: 0.2
          });
          const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(r * 1.18, 0.075, 96, 14, 2, 3), knotMat);
          group.add(knot);
          animParts.push({ mesh: knot, rx: 0.24, ry: 0.3 });
          break;
        }

        case 'commonGoodAgora':
        default: {
          // 第10章：從美德到共善 — 公民廣場列柱冠冕環＋晨曦共善光冕
          primaryMesh = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 30), baseMat);
          group.add(primaryMesh);

          const agoraGroup = new THREE.Group();
          const baseRing = new THREE.Mesh(new THREE.TorusGeometry(r * 1.55, 0.06, 12, 64), accentMat);
          baseRing.rotation.x = Math.PI * 0.5;
          agoraGroup.add(baseRing);

          const topRing = new THREE.Mesh(new THREE.TorusGeometry(r * 1.55, 0.045, 12, 64), accentMat);
          topRing.rotation.x = Math.PI * 0.5;
          topRing.position.y = 0.42;
          agoraGroup.add(topRing);

          const cols = 12;
          for (let i = 0; i < cols; i++) {
            const a = (i / cols) * Math.PI * 2;
            const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.42, 8), accentMat);
            colMesh.position.set(Math.cos(a) * r * 1.55, 0.21, Math.sin(a) * r * 1.55);
            agoraGroup.add(colMesh);
          }
          agoraGroup.rotation.z = 0.22;
          group.add(agoraGroup);
          animParts.push({ mesh: agoraGroup, rx: 0.05, ry: 0.28 });
          break;
        }
      }

      // 每顆星球的柔和外大氣層
      const atmoGeo = new THREE.SphereGeometry(r * 1.24, 24, 18);
      const atmoMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(chapter.primaryColor),
        transparent: true,
        opacity: 0.11,
        side: THREE.BackSide,
        depthWrite: false
      });
      group.add(new THREE.Mesh(atmoGeo, atmoMat));

      return { group, primaryMesh, baseMat, animParts };
    }

    updateEntryOrbitPosition(entry, dt) {
      const ch = entry.chapter;
      const isFocusedThis = this.focusedTarget && this.focusedTarget !== 'core' && this.focusedTarget.chapter.id === ch.id;
      const freezeMove = isFocusedThis && this.pauseOrbitOnFocus;

      if (!freezeMove) {
        entry.angle += ch.orbitSpeed * this.orbitSpeedMultiplier * dt;
      }

      const x = Math.cos(entry.angle) * ch.orbitRadius;
      const z = Math.sin(entry.angle) * ch.orbitRadius;
      const y = Math.sin(entry.angle) * ch.orbitRadius * Math.sin(ch.inclination);

      entry.rootGroup.position.set(x, y, z);

      // 自轉與雕塑動態
      entry.sculpture.primaryMesh.rotation.y += dt * 0.38;
      entry.sculpture.animParts.forEach((part) => {
        part.mesh.rotation.x += (part.rx || 0) * dt;
        part.mesh.rotation.y += (part.ry || 0) * dt;
      });

      // 選取環始終面向鏡頭
      entry.selectRing.quaternion.copy(this.camera.quaternion);
    }

    startCameraTransition(destPos, destTarget, durationMs = 1050) {
      this.cameraAnim = {
        startPos: this.camera.position.clone(),
        endPos: destPos.clone(),
        startTarget: this.controls.target.clone(),
        endTarget: destTarget.clone(),
        startTime: performance.now(),
        duration: this.reducedMotion ? 320 : durationMs
      };
    }

    focusChapter(chapterId, emitCallback = true) {
      const entry = this.planetEntries.find((item) => item.chapter.id === Number(chapterId));
      if (!entry) return;

      this.focusedTarget = entry;
      this.updateSelectionVisuals();

      const worldPos = entry.rootGroup.position.clone();
      const radialDir = worldPos.clone().normalize();
      if (radialDir.lengthSq() < 0.001) radialDir.set(0, 0, 1);

      const w = this.container.clientWidth || window.innerWidth;
      const isMobile = w < 860;
      const dist = entry.chapter.planetSize * (isMobile ? 6.8 : 5.4);

      const sideVec = new this.THREE.Vector3(-radialDir.z, 0, radialDir.x).normalize();
      const camOffset = radialDir
        .multiplyScalar(dist)
        .add(sideVec.multiplyScalar(isMobile ? 1.2 : 2.6))
        .add(new this.THREE.Vector3(0, entry.chapter.planetSize * (isMobile ? 2.2 : 1.7), 0));

      // 在桌面版讓星球稍微偏左，留出右側教學互動抽屜的視覺呼吸空間
      const targetPos = worldPos.clone();
      if (!isMobile) {
        targetPos.add(sideVec.clone().multiplyScalar(1.15));
      } else {
        targetPos.y -= entry.chapter.planetSize * 1.1;
      }

      this.startCameraTransition(worldPos.clone().add(camOffset), targetPos, 1050);
      this.onCameraModeChange('planet', entry.chapter);

      if (emitCallback) {
        this.onSelectChapter(entry.chapter);
      }
    }

    focusCore(emitCallback = true) {
      this.focusedTarget = 'core';
      this.updateSelectionVisuals();

      const w = this.container.clientWidth || window.innerWidth;
      const isMobile = w < 860;
      const destPos = isMobile
        ? new this.THREE.Vector3(0, 11, 24)
        : new this.THREE.Vector3(-4, 8.5, 19.5);
      const destTarget = isMobile
        ? new this.THREE.Vector3(0, -1.8, 0)
        : new this.THREE.Vector3(2.2, 0.4, 0);

      this.startCameraTransition(destPos, destTarget, 1000);
      this.onCameraModeChange('core', null);

      if (emitCallback) {
        this.onSelectCore();
      }
    }

    resetToPanorama() {
      this.focusedTarget = null;
      this.updateSelectionVisuals();

      const pano = this.getPanoramicView();
      this.startCameraTransition(pano.position, pano.target, 1100);
      this.onCameraModeChange('panorama', null);
    }

    updateSelectionVisuals() {
      const selectedId =
        this.focusedTarget && this.focusedTarget !== 'core' ? this.focusedTarget.chapter.id : null;

      this.planetEntries.forEach((entry) => {
        const isSel = entry.chapter.id === selectedId;
        entry.selectRingMat.opacity = isSel ? 0.88 : 0;
        entry.orbitMat.opacity = isSel ? 0.68 : 0.22;
        entry.sculpture.baseMat.emissiveIntensity = isSel ? 0.42 : 0.16;
        entry.labelEl.classList.toggle('is-active', isSel);
      });

      this.coreLabelEl.classList.toggle('is-active', this.focusedTarget === 'core');
    }

    markVisitedChapters(visitedSet) {
      this.planetEntries.forEach((entry) => {
        entry.labelEl.classList.toggle('is-visited', visitedSet.has(entry.chapter.id));
      });
    }

    setOrbitSpeedMultiplier(val) {
      this.orbitSpeedMultiplier = Number(val);
    }

    setBloomEnabled(flag) {
      this.bloomEnabled = Boolean(flag);
    }

    setLabelsVisible(flag) {
      this.showLabels = Boolean(flag);
      this.labelsContainer.style.opacity = this.showLabels ? '1' : '0';
      this.labelsContainer.style.pointerEvents = this.showLabels ? '' : 'none';
    }

    bindEvents() {
      const dom = this.renderer.domElement;

      dom.addEventListener('pointerdown', (e) => {
        this.pointerDownPos.x = e.clientX;
        this.pointerDownPos.y = e.clientY;
        this.isDraggingPointer = false;
        // 使用者主動拖曳旋轉時，中斷飛行補間讓手勢立即接管
        if (this.cameraAnim) {
          this.cameraAnim = null;
        }
      });

      dom.addEventListener('pointermove', (e) => {
        const dx = e.clientX - this.pointerDownPos.x;
        const dy = e.clientY - this.pointerDownPos.y;
        if (dx * dx + dy * dy > 64) {
          this.isDraggingPointer = true;
        }

        if (e.pointerType === 'mouse' && !e.buttons) {
          this.handleHoverRaycast(e.clientX, e.clientY);
        }
      });

      dom.addEventListener('pointerup', (e) => {
        const dx = e.clientX - this.pointerDownPos.x;
        const dy = e.clientY - this.pointerDownPos.y;
        if (!this.isDraggingPointer && dx * dx + dy * dy <= 64) {
          this.handleTapRaycast(e.clientX, e.clientY);
        }
      });

      dom.addEventListener(
        'wheel',
        () => {
          if (this.cameraAnim) {
            this.cameraAnim = null;
          }
        },
        { passive: true }
      );

      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
      window.addEventListener('resize', () => this.handleResize());
    }

    setNormalizedPointer(clientX, clientY) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    }

    handleHoverRaycast(clientX, clientY) {
      this.setNormalizedPointer(clientX, clientY);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactiveMeshes, false);

      if (hits.length > 0) {
        const data = hits[0].object.userData;
        this.renderer.domElement.style.cursor = 'pointer';
        if (data.kind === 'chapter' && this.hoveredEntry !== data.entry) {
          this.hoveredEntry = data.entry;
          this.onHoverChange(data.entry.chapter);
        } else if (data.kind === 'core' && this.hoveredEntry !== 'core') {
          this.hoveredEntry = 'core';
          this.onHoverChange({ orbitIndex: 4, isCore: true });
        }
      } else {
        this.renderer.domElement.style.cursor = 'grab';
        this.hoveredEntry = null;
      }
    }

    handleTapRaycast(clientX, clientY) {
      this.setNormalizedPointer(clientX, clientY);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
      if (hits.length === 0) return;

      const data = hits[0].object.userData;
      if (data.kind === 'core') {
        this.focusCore(true);
      } else if (data.kind === 'chapter' && data.entry) {
        this.focusChapter(data.entry.chapter.id, true);
      }
    }

    handleResize() {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      if (width === 0 || height === 0) return;

      // RWD 動態調整鏡頭視角 (FOV) 與像素比，確保直向窄螢幕也能完整容納星軌
      this.camera.fov = width < 600 && height > width ? 52 : 45;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 600 ? 1.75 : 2));
      this.renderer.setSize(width, height);
      if (this.composer) {
        this.composer.setSize(width, height);
      }
    }

    updateProjectedLabels() {
      if (!this.showLabels) return;
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      const tempV = new this.THREE.Vector3();

      // 母星標籤投影
      tempV.set(0, -5.2, 0).project(this.camera);
      if (tempV.z < 1) {
        const cx = (tempV.x * 0.5 + 0.5) * width;
        const cy = (-tempV.y * 0.5 + 0.5) * height;
        this.coreLabelEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        this.coreLabelEl.style.display = 'inline-flex';
      } else {
        this.coreLabelEl.style.display = 'none';
      }

      // 10 顆單元星球標籤投影
      this.planetEntries.forEach((entry) => {
        tempV.copy(entry.rootGroup.position);
        tempV.y += entry.chapter.planetSize * 1.75 + 0.55;
        const dist = this.camera.position.distanceTo(entry.rootGroup.position);
        tempV.project(this.camera);

        if (tempV.z < 1 && tempV.x > -1.15 && tempV.x < 1.15 && tempV.y > -1.15 && tempV.y < 1.15) {
          const sx = (tempV.x * 0.5 + 0.5) * width;
          const sy = (-tempV.y * 0.5 + 0.5) * height;
          entry.labelEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          entry.labelEl.style.display = 'inline-flex';
          const fade = Math.max(0.48, Math.min(1, 115 / Math.max(28, dist)));
          entry.labelEl.style.opacity = entry.labelEl.classList.contains('is-active') ? '1' : fade.toFixed(2);
        } else {
          entry.labelEl.style.display = 'none';
        }
      });
    }

    animate() {
      requestAnimationFrame(() => this.animate());

      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.elapsed += dt;

      // 母星與渾天儀環運轉
      this.coreSphere.rotation.y += dt * 0.16;
      this.scaleCrest.rotation.y -= dt * 0.22;
      this.scaleCrest.position.y = 5.25 + Math.sin(this.elapsed * 1.6) * 0.12;
      this.armillaryRings.forEach((ring) => {
        ring.rotation.x += ring.userData.speedX * dt;
        ring.rotation.y += ring.userData.speedY * dt;
      });
      this.starfield.rotation.y += dt * 0.008;

      // 更新 10 顆單元星球公轉與幾何雕塑自轉
      this.planetEntries.forEach((entry) => {
        this.updateEntryOrbitPosition(entry, dt);
      });

      // 若選取星球且未暫停公轉，鏡頭目標平滑跟隨星球
      if (
        !this.cameraAnim &&
        this.focusedTarget &&
        this.focusedTarget !== 'core' &&
        !this.pauseOrbitOnFocus
      ) {
        this.controls.target.lerp(this.focusedTarget.rootGroup.position, 0.08);
      }

      // 執行平滑鏡頭飛行補間
      if (this.cameraAnim) {
        const t = Math.min(1, (performance.now() - this.cameraAnim.startTime) / this.cameraAnim.duration);
        const eased = easeInOutCubic(t);
        this.camera.position.lerpVectors(this.cameraAnim.startPos, this.cameraAnim.endPos, eased);
        this.controls.target.lerpVectors(this.cameraAnim.startTarget, this.cameraAnim.endTarget, eased);
        if (t >= 1) {
          this.cameraAnim = null;
        }
      }

      this.controls.update();
      this.updateProjectedLabels();

      if (this.composer && this.bloomEnabled) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  window.JusticePlanetScene = JusticePlanetScene;
})();
