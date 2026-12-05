/* Three.js 0.187.0 and OrbitControls are bundled in assets/vendor/three-container.js.
   License: assets/vendor/three-LICENSE.txt. Dimensions are concept planning values. */
(async () => {
  "use strict";
  const byId = id => document.getElementById(id);
  const status = byId("viewer-status");
  const canvas = byId("container-canvas");
  const buttons = [...document.querySelectorAll(".viewer-toolbar button, .viewer-actions button")];
  const T = window.ContainerThree;
  const configuration = window.containerConfiguration;
  let renderer;

  function unavailable(message) {
    canvas.hidden = true;
    byId("container-fallback").hidden = false;
    buttons.forEach(button => { button.disabled = true; });
    status.textContent = message;
  }

  try {
    if (!T || !configuration) throw new Error("Viewer library unavailable");
    renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0xe8e4de);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    const scene = new T.Scene();
    scene.background = new T.Color(0xe8e4de);
    const camera = new T.PerspectiveCamera(36, 1, .1, 100);
    const controls = new T.OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minPolarAngle = .35;
    controls.maxPolarAngle = Math.PI / 2 - .025;
    controls.autoRotateSpeed = .8;
    controls.touches.ONE = T.TOUCH.ROTATE;
    controls.touches.TWO = T.TOUCH.DOLLY_PAN;
    scene.add(new T.HemisphereLight(0xfffaf0, 0x7d817c, 2.5));
    const sunlight = new T.DirectionalLight(0xfff2dc, 3.5);
    sunlight.position.set(-4, 9, 6);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(2048, 2048);
    Object.assign(sunlight.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: .5, far: 30 });
    sunlight.shadow.bias = -.0003;
    sunlight.shadow.normalBias = .025;
    scene.add(sunlight);
    const fill = new T.DirectionalLight(0xe4efff, 1.5);
    fill.position.set(6, 4, -4);
    scene.add(fill);
    const ground = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: 0xe8e4de, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.position.y = -.025;
    scene.add(ground);

    const wall = new T.MeshStandardMaterial({ color: 0x48515a, roughness: .56, metalness: .3 });
    const accent = new T.MeshStandardMaterial({ roughness: .48, metalness: .35 });
    const inner = new T.MeshStandardMaterial({ color: 0xe2dfd6, roughness: .9, side: T.DoubleSide });
    const steel = new T.MeshStandardMaterial({ color: 0x9ca5a6, metalness: .65, roughness: .35 });
    const black = new T.MeshStandardMaterial({ color: 0x121617, roughness: .68 });
    const floor = new T.MeshStandardMaterial({ color: 0x5c5144, roughness: .95 });
    const lightStrip = new T.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffdca0, emissiveIntensity: 2 });
    const textures = {};
    const loader = new T.TextureLoader();
    const texturePaths = {
      stx: "assets/verkaufscontainer-stx-front.webp",
      ksx: "assets/kiosk/ksx.webp",
      ds9: "assets/verkaufscontainer-ds9-front.webp"
    };
    await Promise.all(Object.entries(texturePaths).map(async ([name, path]) => {
      const texture = await loader.loadAsync(path);
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      textures[name] = new T.MeshStandardMaterial({ map: texture, roughness: .7, metalness: 0 });
    }));
    const machineWidths = { stx: 1.125, ksx: .98, ds9: 1.215, locker: .925 };
    const glass = new T.MeshStandardMaterial({ color: 0x243b3d, metalness: .35, roughness: .3 });
    let container = new T.Group();
    scene.add(container);
    let signMaterial;
    let lastGeometry = "";
    let config;
    let mode = "3d";
    let dirty = true;
    let inView = true;
    let contextLost = false;

    function box(parent, width, height, depth, x, y, z, material) {
      const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    // A folded steel sheet. Its flat ridges and angled valleys follow the reference container.
    function corrugated(parent, width, height, x, y, z, material, rotation = 0) {
      const vertices = [];
      const period = .25;
      const shape = [[0, 0], [.05, 0], [.085, .035], [.185, .035], [.22, 0], [.25, 0]];
      for (let offset = 0; offset < width; offset += period) {
        for (let step = 0; step < shape.length - 1; step++) {
          const left = Math.min(offset + shape[step][0], width) - width / 2;
          const right = Math.min(offset + shape[step + 1][0], width) - width / 2;
          const za = shape[step][1], zb = shape[step + 1][1];
          vertices.push(left, -height / 2, za, right, -height / 2, zb, right, height / 2, zb,
            left, -height / 2, za, right, height / 2, zb, left, height / 2, za);
        }
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      geometry.computeVertexNormals();
      const mesh = new T.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotation;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    function cargoDoors(length) {
      const end = new T.Group();
      end.position.set(-length / 2 - .006, 0, 0);
      end.rotation.y = -Math.PI / 2;
      container.add(end);
      for (const center of [-.57, .57]) {
        box(end, 1.11, 2.18, .07, center, 1.3, 0, wall);
        for (const y of [.52, .9, 1.65, 2.06]) box(end, 1.04, .055, .045, center, y, .055, wall);
        for (const x of [center - .3, center + .3]) {
          const rod = new T.Mesh(new T.CylinderGeometry(.017, .017, 2.23, 8), steel);
          rod.position.set(x, 1.3, .11);
          end.add(rod);
          for (const y of [.24, .65, 1.9, 2.36]) box(end, .075, .075, .09, x, y, .1, steel);
          box(end, .24, .035, .045, x + .08, .9, .15, steel);
        }
        for (const y of [.4, 1.28, 2.18]) box(end, .16, .08, .1, Math.sign(center) * 1.06, y, .065, steel);
      }
    }

    function vendingMachine(name, x) {
      const width = machineWidths[name];
      const y = .2 + 1.83 / 2;
      const z = .57;
      box(container, width, 1.83, .845, x, y, z - .845 / 2, black);
      if (name === "locker") {
        for (let row = 0; row < 6; row++) {
          for (let column = 0; column < 3; column++) {
            const doorX = x - width / 2 + .17 + column * .3;
            const doorY = .37 + row * .27;
            box(container, .266, .239, .018, doorX, doorY, z + .01, glass);
            box(container, .025, .06, .02, doorX + .096, doorY, z + .028, steel);
          }
        }
      } else {
        const face = new T.Mesh(new T.PlaneGeometry(width, 1.83), textures[name]);
        face.position.set(x, y, z + .004);
        container.add(face);
      }
    }

    function signage(text, opening) {
      if (!text) return;
      const label = document.createElement("canvas");
      label.width = 1536;
      label.height = 192;
      const ctx = label.getContext("2d");
      ctx.fillStyle = "#131a1c";
      ctx.fillRect(0, 0, label.width, label.height);
      ctx.fillStyle = "#fff8e9";
      ctx.font = "600 90px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, label.width / 2, 102, label.width - 100);
      const texture = new T.CanvasTexture(label);
      texture.colorSpace = T.SRGBColorSpace;
      signMaterial = new T.MeshStandardMaterial({ map: texture, roughness: .6 });
      const sign = new T.Mesh(new T.PlaneGeometry(Math.min(opening, 4.7), .27), signMaterial);
      sign.position.set(0, 2.37, 1.285);
      container.add(sign);
    }

    function buildModel() {
      scene.remove(container);
      container.traverse(item => { if (item.geometry) item.geometry.dispose(); });
      if (signMaterial) {
        signMaterial.map.dispose();
        signMaterial.dispose();
        signMaterial = null;
      }
      container = new T.Group();
      scene.add(container);
      const length = config.size === "20" ? 6.06 : 3;
      const depth = 2.44, height = 2.59;
      const totalWidth = config.machines.reduce((total, name) => total + machineWidths[name], 0) + (config.machines.length - 1) * .045;
      const opening = Math.max(totalWidth + .26, config.size === "20" ? 2.85 : 2.3);
      const panelWidth = (length - opening) / 2;
      // The recess has a real floor and light interior, with machines set back from the opening.
      box(container, length, .16, depth, 0, .1, 0, wall);
      box(container, length - .2, .035, depth - .16, 0, .195, 0, floor);
      box(container, length, .12, depth, 0, height - .08, 0, wall);
      corrugated(container, length - .18, height - .26, 0, height / 2, -depth / 2, wall, Math.PI);
      corrugated(container, length - .18, height - .3, 0, height / 2, -depth / 2 + .055, inner);
      corrugated(container, depth - .18, height - .26, length / 2, height / 2, 0, wall, Math.PI / 2);
      corrugated(container, depth - .18, height - .3, length / 2 - .055, height / 2, 0, inner, -Math.PI / 2);
      for (const side of [-1, 1]) {
        corrugated(container, panelWidth - .08, height - .26,
          side * (opening / 2 + panelWidth / 2), height / 2, depth / 2, wall);
        box(container, .07, 2.12, .15, side * (opening / 2 + .025), 1.23, depth / 2, accent);
        for (const front of [-1, 1]) {
          const x = side * (length / 2 - .065), z = front * (depth / 2 - .065);
          box(container, .13, height, .13, x, height / 2, z, wall);
          for (const y of [.1, height - .1]) {
            box(container, .18, .2, .18, x, y, z, wall);
            box(container, .065, .075, .006, x, y, z + front * .094, black);
          }
        }
      }
      box(container, opening + .12, .065, .16, 0, 2.28, depth / 2, accent);
      box(container, opening + .12, .065, .16, 0, .195, depth / 2, accent);
      corrugated(container, opening + .02, .22, 0, 2.42, depth / 2, wall);
      for (const z of [-depth / 2, depth / 2]) {
        box(container, length, .11, .13, 0, height - .05, z, wall);
        box(container, length, .1, .13, 0, .08, z, wall);
      }
      // Roof folds and retained cargo doors complete the original shipping-container form.
      const roof = corrugated(container, length - .18, depth - .18, 0, height, 0, wall);
      roof.rotation.x = -Math.PI / 2;
      cargoDoors(length);
      let cursor = -totalWidth / 2;
      for (const name of config.machines) {
        vendingMachine(name, cursor + machineWidths[name] / 2);
        cursor += machineWidths[name] + .045;
      }
      signage(config.sign, opening);
      if (config.light) {
        box(container, opening - .15, .026, .04, 0, 2.22, 1.2, lightStrip);
        const lamp = new T.PointLight(0xffe6bc, 3, 5, 2);
        lamp.position.set(0, 2.18, .95);
        container.add(lamp);
      }
      dirty = true;
    }

    function render() {
      renderer.render(scene, camera);
      dirty = false;
    }
    function resetCamera(front = false) {
      const length = config.size === "20" ? 6.06 : 3;
      const distance = Math.max(7.5, (length + 1.4) / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) / Math.min(camera.aspect, 1.3));
      controls.target.set(0, 1.25, 0);
      camera.position.copy(controls.target).add(new T.Vector3(front ? 0 : -.68, front ? .025 : .28, 1).normalize().multiplyScalar(distance));
      controls.minDistance = Math.max(4, length * .8);
      controls.maxDistance = distance * 1.8;
      controls.update();
      render();
    }

    function update(next) {
      const previousSize = config?.size;
      config = next;
      wall.color.set(config.wall);
      accent.color.set(config.accent);
      const geometry = JSON.stringify([config.size, config.machines, config.sign, config.light]);
      if (geometry !== lastGeometry) {
        buildModel();
        lastGeometry = geometry;
      }
      if (previousSize !== config.size) resetCamera();
      dirty = true;
    }

    function setTour(enabled) {
      controls.autoRotate = enabled;
      byId("view-tour").setAttribute("aria-pressed", String(enabled));
      byId("view-tour").textContent = enabled ? "Rundfahrt stoppen" : "Rundfahrt starten";
    }
    function setMode(next) {
      mode = next;
      controls.enabled = mode === "3d";
      setTour(false);
      byId("view-3d").setAttribute("aria-pressed", String(mode === "3d"));
      byId("view-image").setAttribute("aria-pressed", String(mode === "image"));
      status.textContent = mode === "3d"
        ? "Ziehen zum Drehen · Zwei Finger zum Zoomen · Pfeiltasten zum Drehen"
        : "Deine aktuelle Wunschansicht. Mit „Bild herunterladen“ als PNG speichern.";
      dirty = true;
    }
    update(configuration.state());
    byId("container-fallback").hidden = true;
    canvas.hidden = false;
    buttons.forEach(button => { button.disabled = false; });
    setMode("3d");
    document.addEventListener("container-change", event => update(event.detail));
    byId("view-3d").addEventListener("click", () => setMode("3d"));
    byId("view-image").addEventListener("click", () => setMode("image"));
    byId("view-front").addEventListener("click", () => { setTour(false); resetCamera(true); });
    byId("view-reset").addEventListener("click", () => { setTour(false); resetCamera(); });
    byId("view-tour").addEventListener("click", () => {
      const enabled = !controls.autoRotate;
      if (mode === "image") setMode("3d");
      setTour(enabled);
    });
    controls.addEventListener("change", () => { dirty = true; });
    controls.addEventListener("start", () => setTour(false));
    canvas.addEventListener("keydown", event => {
      if (mode !== "3d") return;
      const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "0"];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      setTour(false);
      if (event.key === "0") { resetCamera(); return; }
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new T.Spherical().setFromVector3(offset);
      if (event.key === "ArrowLeft") spherical.theta -= .15;
      if (event.key === "ArrowRight") spherical.theta += .15;
      if (event.key === "ArrowUp") spherical.phi -= .1;
      if (event.key === "ArrowDown") spherical.phi += .1;
      if (event.key === "+" || event.key === "=") spherical.radius *= .9;
      if (event.key === "-") spherical.radius *= 1.1;
      spherical.phi = T.MathUtils.clamp(spherical.phi, controls.minPolarAngle, controls.maxPolarAngle);
      spherical.radius = T.MathUtils.clamp(spherical.radius, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(new T.Vector3().setFromSpherical(spherical));
      controls.update();
      dirty = true;
    });

    byId("view-download").addEventListener("click", () => {
      setTour(false);
      const output = document.createElement("canvas");
      const size = renderer.getSize(new T.Vector2());
      const ratio = renderer.getPixelRatio();
      output.width = 1800;
      output.height = Math.round(1800 / camera.aspect) + 180;
      const context = output.getContext("2d");
      renderer.setPixelRatio(1);
      renderer.setSize(1800, output.height - 180, false);
      render();
      context.drawImage(canvas, 0, 0);
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.x, size.y, false);
      render();
      context.fillStyle = "#211916";
      context.fillRect(0, output.height - 180, output.width, 180);
      context.fillStyle = "#f5eee8";
      context.font = "600 30px Arial, sans-serif";
      context.fillText(config.layout, 40, output.height - 130);
      context.font = "24px Arial, sans-serif";
      context.fillText(configuration.sizeLabel(config) + " · Wand " + config.wallName + " · Rahmen " + config.accentName, 40, output.height - 88);
      context.fillText("dein-snackautomat.de · Konzeptvorschau, Ausführung nach Abstimmung.", 40, output.height - 40);
      output.toBlob(blob => {
        if (!blob) { status.textContent = "Das Bild konnte nicht erstellt werden. Bitte versuche es erneut."; return; }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "verkaufscontainer-" + config.size + "-fuss.png";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }, "image/png");
    });
    new ResizeObserver(() => {
      const bounds = byId("container-stage").getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      camera.aspect = bounds.width / bounds.height;
      camera.updateProjectionMatrix();
      renderer.setSize(bounds.width, bounds.height, false);
      resetCamera();
    }).observe(byId("container-stage"));
    new IntersectionObserver(entries => { inView = entries[0].isIntersecting; }).observe(byId("container-stage"));
    document.addEventListener("visibilitychange", () => { if (document.hidden) setTour(false); });
    canvas.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      contextLost = true;
      unavailable("Die 3D-Ansicht wurde unterbrochen. Lade die Seite für eine neue Vorschau. Deine Konfiguration kannst du weiterhin anfragen.");
    });
    renderer.setAnimationLoop(() => {
      if (contextLost || document.hidden || !inView) return;
      if (controls.update() || dirty) render();
    });
  } catch (error) {
    if (renderer) renderer.dispose();
    unavailable("Die 3D-Vorschau konnte auf diesem Gerät nicht geladen werden. Das Foto zeigt die Containerbasis. Du kannst deine Auswahl weiterhin zusammenstellen und anfragen.");
    console.error("Container preview unavailable", error);
  }
})();
