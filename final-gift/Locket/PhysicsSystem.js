import * as THREE from "three";

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export class PhysicsSystem {
  constructor(canvas, camera, controls, visibleRope, clock) {
    this.canvas = canvas;
    this.camera = camera;
    this.controls = controls;
    this.visibleRope = visibleRope;
    this.clock = clock;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dragPlane = new THREE.Plane();
    this.dragHit = new THREE.Vector3();
    this.dragOffset = new THREE.Vector3();

    this.base = null;
    this.rope = null;
    this.currentModel = null;
    this.holeMarker = null;
    this.pendantState = null;

    this.originalPosition = new THREE.Vector3();
    this.originalQuaternion = new THREE.Quaternion();
    this.pendantVelocity = new THREE.Vector3();

    this.isDraggable = true;
    this.isDraggingPendant = false;
    this.isReturningToOriginal = false;
    this.onReturnComplete = null;
    this.idleFrames = 0;
    this.isRopeRenderable = false;

    this.hookEmpties = [];
    this.previousPendantAnchor = new THREE.Vector3();
    this.ropePoints = [];
    this.ropeRestLengths = [];
    this.middlePointIndex = 0;

    this.ropeLengthScale = 1;
    this.ropeGravity = new THREE.Vector3(0, -1.5, 0);
    this.MAX_ROPE_POINT_STEP = 0.06;
    this.ROPE_SOLVER_ITERATIONS = 160; // Much higher to prevent any elastic stretching
    this.SUBSTEPS = 3;
    this.BENDING_STIFFNESS_ITERS = 1;

    this.pendantSpringStrength = 3.2;  // softer pull → less violent overshoot
    this.pendantSwingDamping = 0.955;  // stronger damping → settles in ~1-2 swings, not 2-3
    this.pendantGravity = new THREE.Vector3(0, -0.1, 0);

    // How far below its resting spot the pendant is allowed to overshoot on the
    // initial drop before it gets softly clamped. Prevents the "falls out of
    // the viewport" overshoot on the very first swing.
    this.MAX_DROP_OVERSHOOT = 0.35;

    this._lastDragPos = new THREE.Vector3(); // for velocity capture on release

    this._totalRopeLength = 0; // FIX #5: cached total rope length for drag clamp
    this._lerpedCorrectionPos = new THREE.Vector3(); // FIX #4: lerped correction

    // Mobile device tilt remains available, while desktop interaction is
    // intentionally limited to deliberate dragging.
    this.gyroTilt = new THREE.Vector2();
    this.gyroReference = null;
    this.gyroReady = false;
    this.gyroPermissionRequested = false;

    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onTouchStart = this.onTouchStart.bind(this);
    this.onDeviceOrientation = this.onDeviceOrientation.bind(this);
    this.setupPointerListeners();
  }

  setupPointerListeners() {
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("touchstart", this.onTouchStart, { passive: true });
  }

  dispose() {
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("touchstart", this.onTouchStart);
    window.removeEventListener("deviceorientation", this.onDeviceOrientation);
    this.gyroReady = false;
  }

  reset() {
    this.ropePoints.length = 0;
    this.ropeRestLengths.length = 0;
    this.hookEmpties = [];
    this.pendantState = null;
    this.holeMarker = null;
    this.base = null;
    this.rope = null;
    this.currentModel = null;
    this.isDraggingPendant = false;
    this.idleFrames = 0;
    this.isRopeRenderable = false;
    this.previousPendantAnchor.set(0, 0, 0);
    this.pendantVelocity.set(0, 0, 0);
    this.gyroTilt.set(0, 0);
    this.gyroReference = null;
    this.isDraggable = true;
    this.isReturningToOriginal = false;
    this.onReturnComplete = null;
    if (this.visibleRope) this.visibleRope.visible = false;
  }

  setup(base, rope, currentModel, rootScene, ropeLengthScale = 1) {
    this.base = base;
    this.rope = rope;
    this.currentModel = currentModel;
    this.ropeLengthScale = ropeLengthScale;

    if (this.rope && this.rope !== this.base) this.rope.visible = false;

    this.base.updateWorldMatrix(true, true);
    const baseWorldPos = new THREE.Vector3();
    const baseWorldQuat = new THREE.Quaternion();
    this.base.getWorldPosition(baseWorldPos);
    this.base.getWorldQuaternion(baseWorldQuat);

    this.findHoleMarker();
    this.originalPosition.copy(baseWorldPos);
    this.originalQuaternion.copy(baseWorldQuat);
    this.pendantVelocity.set(0, 0, 0);

    this.pendantState = {
      position: baseWorldPos.clone(),
      quaternion: baseWorldQuat.clone(),
    };

    this.isDropping = true; // start in gentle drop mode

    // Start high enough that the consent handoff reveals an entrance rather
    // than the authored centered pose, while remaining stable for the rope.
    this.pendantState.position.y += 3;
    this.pendantState.position.z += 0.05;

    this.buildRopeChain(rootScene);
    this.previousPendantAnchor.copy(this.findHoleWorldPoint(baseWorldPos));
    this.updateRopeEndpointAnchors();
    this.settleRope();
    this.syncVisibleRope();

    if (this.visibleRope) this.visibleRope.visible = true;
    this.isRopeRenderable = true;
    console.log(`[PhysicsSystem] Rope built with ${this.ropePoints.length} points. Attachment: Empty.101`);
  }

  update(delta) {
    if (!this.pendantState) return;

    if (this.isReturningToOriginal) {
      this.pendantState.position.lerp(this.originalPosition, 0.08);
      this.pendantState.quaternion.slerp(this.originalQuaternion, 0.08);
      this.pendantVelocity.multiplyScalar(0.85);

      const dist = this.pendantState.position.distanceTo(this.originalPosition);
      const angle = this.pendantState.quaternion.angleTo(this.originalQuaternion);
      if (dist < 0.005 && angle < 0.05) {
        this.pendantState.position.copy(this.originalPosition);
        this.pendantState.quaternion.copy(this.originalQuaternion);
        this.pendantVelocity.set(0, 0, 0);
        this.isReturningToOriginal = false;
        if (this.onReturnComplete) {
          const cb = this.onReturnComplete;
          this.onReturnComplete = null;
          cb();
        }
      }
    } else {
      this.updatePendantSwing(delta);
    }

    this.updateRopeEndpointAnchors();
    this.updateRopeSimulation(delta);
    this.lockPendantHoleToRope();
    this.syncMeshFromState(this.base, this.pendantState);
    if (this.isRopeRenderable) this.syncVisibleRope();
  }

  updatePendantSwing(delta) {
    if (this.isDraggingPendant) return;

    // Use gentle physics while dropping, and fun/bouncy physics for interactive dragging
    const activeSpring = this.isDropping ? 3.2 : 4.5;
    const activeDamping = this.isDropping ? 0.955 : 0.978;
    const activeGravity = this.isDropping ? new THREE.Vector3(0, -0.1, 0) : new THREE.Vector3(0, -0.18, 0);
    const activeVelCap = this.isDropping ? 1.6 : 2.5;

    const step = Math.min(delta, 1 / 30);
    const toCenter = this.originalPosition.clone().sub(this.pendantState.position);
    const force = toCenter.multiplyScalar(activeSpring).add(activeGravity);

    if (this.gyroReady) {
      const cameraRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
      const cameraUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
      force.addScaledVector(cameraRight, this.gyroTilt.x * 1.15);
      force.addScaledVector(cameraUp, this.gyroTilt.y * 1.15);
    }

    this.pendantVelocity.addScaledVector(force, step);
    this.pendantVelocity.multiplyScalar(Math.pow(activeDamping, step * 60));

    if (this.pendantVelocity.length() > activeVelCap) this.pendantVelocity.setLength(activeVelCap);
    this.pendantState.position.addScaledVector(this.pendantVelocity, step);

    // Apply soft floor clamp ONLY during the initial drop animation
    if (this.isDropping) {
      const lowestAllowedY = this.originalPosition.y - this.MAX_DROP_OVERSHOOT;
      if (this.pendantState.position.y < lowestAllowedY) {
        this.pendantState.position.y = lowestAllowedY;
        if (this.pendantVelocity.y < 0) this.pendantVelocity.y = 0;
      }
    }

    // Stop and switch to interactive physics once fully settled
    if (this.pendantState.position.distanceTo(this.originalPosition) < 0.0005 && this.pendantVelocity.length() < 0.001) {
      this.pendantState.position.copy(this.originalPosition);
      this.pendantVelocity.set(0, 0, 0);
      this.isDropping = false; // Transition complete!
    }

    // FIX #1: Couple rotation to swing direction
    this._applySwingRotation(step);
  }

  _applySwingRotation(step) {
    // Compute rope-to-pendant pull direction from the middle rope point
    const middlePoint = this.ropePoints[this.middlePointIndex];
    if (!middlePoint) return;

    // Direction from pendant center to hole (i.e. rope attachment offset)
    this.holeMarker && this.holeMarker.updateWorldMatrix(true, false);
    const holeOffset = this.findHoleWorldPoint(this.pendantState.position)
      .sub(this.pendantState.position);

    // Gravity + swing displacement define tilt axis
    const displacement = this.pendantState.position.clone().sub(this.originalPosition);
    if (displacement.length() < 0.002) {
      // Snap back to original rotation when close to rest
      this.pendantState.quaternion.slerp(this.originalQuaternion, Math.min(step * 8, 0.15));
      return;
    }

    // Tilt axis: cross product of hole-up direction and displacement
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.originalQuaternion);
    const tiltAxis = up.clone().cross(displacement).normalize();
    if (tiltAxis.length() < 0.001) return;

    // Tilt amount proportional to displacement magnitude (max ~20 degrees)
    const tiltAngle = Math.min(displacement.length() * 1.8, Math.PI / 9);
    const targetQuat = new THREE.Quaternion()
      .setFromAxisAngle(tiltAxis, tiltAngle)
      .multiply(this.originalQuaternion);

    // Smooth slerp so rotation doesn't snap
    this.pendantState.quaternion.slerp(targetQuat, Math.min(step * 6, 0.12));
  }

  findHoleMarker() {
    this.holeMarker = null;
    if (!this.base) return;

    this.base.traverse((object) => {
      if (object === this.base || this.holeMarker) return;
      if (object.name === "Empty.101" || object.name === "Empty_101") this.holeMarker = object;
    });

    if (!this.holeMarker) {
      this.base.traverse((object) => {
        if (object === this.base || this.holeMarker) return;
        if (/^Empty/i.test(object.name)) this.holeMarker = object;
      });
    }

    if (this.holeMarker) {
      console.log("[PhysicsSystem] Hole marker found:", this.holeMarker.name);
    } else {
      console.warn("[PhysicsSystem] No Empty.101 marker inside basemetal.");
    }
  }

  findHoleWorldPoint(fallback) {
    if (!this.holeMarker) return fallback.clone();
    this.holeMarker.updateWorldMatrix(true, false);
    return this.holeMarker.getWorldPosition(new THREE.Vector3());
  }

  buildRopeChain(rootScene) {
    this.ropePoints.length = 0;
    this.ropeRestLengths.length = 0;
    this.hookEmpties = [];

    let hook1 = null;
    let hook2 = null;
    rootScene.traverse((object) => {
      const match = /^Empty[._]?(\d+)$/.exec(object.name);
      if (!match) return;
      const number = Number(match[1]);
      if (number === 23) hook1 = object;
      if (number === 24) hook2 = object;
    });

    if (hook1) {
      hook1.visible = false;
      this.hookEmpties.push(hook1);
    }
    if (hook2) {
      hook2.visible = false;
      this.hookEmpties.push(hook2);
    }

    const segments = [];
    rootScene.traverse((object) => {
      const match = /^Empty[._]?(\d+)$/.exec(object.name);
      if (!match) return;
      const number = Number(match[1]);
      if (number >= 72 && number <= 98) {
        object.updateWorldMatrix(true, false);
        object.visible = false;
        segments.push({ object, pos: object.getWorldPosition(new THREE.Vector3()) });
      }
    });

    segments.sort((a, b) => a.pos.z - b.pos.z);

    let h1Pos = hook1 ? hook1.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1, 1.2);
    let h2Pos = hook2 ? hook2.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1, 2.0);
    if (h1Pos.z > h2Pos.z) {
      const temp = h1Pos;
      h1Pos = h2Pos;
      h2Pos = temp;
    }

    const rawPositions = [h1Pos, ...segments.map((segment) => segment.pos), h2Pos];
    const numPoints = rawPositions.length;

    // ── Even redistribution along the path arc ──────────────────────────────
    // Measure cumulative arc lengths along the raw Blender path
    const arcLengths = [0];
    for (let i = 1; i < numPoints; i++) {
      arcLengths.push(arcLengths[i - 1] + rawPositions[i - 1].distanceTo(rawPositions[i]));
    }
    const totalArc = arcLengths[arcLengths.length - 1];

    // Place each point at an evenly-spaced arc position → equal rest lengths → balanced rope
    const positions = [];
    for (let t = 0; t < numPoints; t++) {
      const targetArc = (t / (numPoints - 1)) * totalArc;
      // Find the segment that contains this arc position
      let seg = 0;
      for (let s = 0; s < arcLengths.length - 1; s++) {
        if (arcLengths[s + 1] >= targetArc) { seg = s; break; }
      }
      const segLen = arcLengths[seg + 1] - arcLengths[seg];
      const segT = segLen > 0.00001 ? (targetArc - arcLengths[seg]) / segLen : 0;
      positions.push(rawPositions[seg].clone().lerp(rawPositions[seg + 1] ?? rawPositions[seg], segT));
    }
    // ────────────────────────────────────────────────────────────────────────

    for (let i = 0; i < positions.length; i++) {
      const isFixed = i === 0 || i === positions.length - 1;
      this.ropePoints.push({
        pos: positions[i].clone(),
        oldPos: positions[i].clone(),
        fixed: isFixed,
        damping: 0.985,
      });

      if (i > 0) {
        this.ropeRestLengths.push(positions[i - 1].distanceTo(positions[i]) * this.ropeLengthScale);
      }
    }

    this.middlePointIndex = Math.floor(this.ropePoints.length / 2);
    this.ropePoints[this.middlePointIndex].fixed = true;

    // FIX #5: Cache total rope length for drag distance clamping
    this._totalRopeLength = this.ropeRestLengths.reduce((sum, l) => sum + l, 0);
  }

  updateRopeEndpointAnchors() {
    if (!this.pendantState || this.ropePoints.length < 2) return;

    this.syncMeshFromState(this.base, this.pendantState);
    this.base.updateWorldMatrix(true, true);

    const holePos = this.findHoleWorldPoint(this.pendantState.position);
    const middlePoint = this.ropePoints[this.middlePointIndex];
    const movement = holePos.distanceTo(this.previousPendantAnchor);
    this.idleFrames = this.isDraggingPendant || movement > 0.001 ? 0 : this.idleFrames + 1;
    this.previousPendantAnchor.copy(holePos);
    this.pinRopePoint(middlePoint, holePos);
  }

  updateRopeSimulation(delta) {
    if (this.ropePoints.length < 2 || this.ropeRestLengths.length !== this.ropePoints.length - 1) return;

    const time = this.clock.getElapsedTime();
    const clampedDelta = Math.min(delta, 1 / 30);

    // FIX #3: Substep solver — split each frame into N smaller steps
    const substepDelta = clampedDelta / this.SUBSTEPS;
    const substepSq = substepDelta * substepDelta;

    for (let sub = 0; sub < this.SUBSTEPS; sub++) {
      for (let i = 1; i < this.ropePoints.length - 1; i++) {
        const point = this.ropePoints[i];
        if (point.fixed) continue;

        // Stronger damping while dragging to kill oscillations faster
        const activeDamping = this.isDraggingPendant ? 0.88 : 0.96;
        const velocity = point.pos.clone().sub(point.oldPos).multiplyScalar(activeDamping);
        if (velocity.length() > this.MAX_ROPE_POINT_STEP) velocity.setLength(this.MAX_ROPE_POINT_STEP);

        point.oldPos.copy(point.pos);
        point.pos.add(velocity).addScaledVector(this.ropeGravity, substepSq);

        // Only apply wind nudge at rest, never while dragging
        if (!this.isDraggingPendant && this.idleFrames > 12) {
          point.pos.x += Math.sin(time * 1.5 + i * 0.33) * 0.0003;
          point.pos.z += Math.cos(time * 1.2 + i * 0.27) * 0.0003;
        }
      }

      this.enforceRopeLengths(this.ROPE_SOLVER_ITERATIONS);
      this.enforceBendingStiffness(this.BENDING_STIFFNESS_ITERS);
    }

    this.clampVelocities();
  }

  // Bending stiffness: push mid-point toward midpoint of its two neighbors
  // CRITICAL: also update oldPos by the same correction to avoid injecting velocity
  enforceBendingStiffness(iterations = 1) {
    const stiffness = this.isDraggingPendant ? 0.28 : 0.15;
    for (let pass = 0; pass < iterations; pass++) {
      for (let i = 1; i < this.ropePoints.length - 1; i++) {
        const prev = this.ropePoints[i - 1];
        const curr = this.ropePoints[i];
        const next = this.ropePoints[i + 1];
        if (curr.fixed) continue;

        // Ideal position = midpoint of neighbors
        const ideal = prev.pos.clone().add(next.pos).multiplyScalar(0.5);
        const correction = ideal.sub(curr.pos).multiplyScalar(stiffness);

        // Move BOTH pos and oldPos by the same amount so no velocity is injected
        curr.pos.add(correction);
        curr.oldPos.add(correction);
      }
    }
  }

  settleRope() {
    if (this.ropePoints.length < 2) return;
    for (let frame = 0; frame < 120; frame++) {
      this.updateRopeEndpointAnchors();
      this.updateRopeSimulation(1 / 60);
    }
    this.ropePoints.forEach((point) => point.oldPos.copy(point.pos));
    this.idleFrames = 0;
  }

  enforceRopeLengths(iterations = 4) {
    for (let pass = 0; pass < iterations; pass++) {
      for (let i = 0; i < this.ropePoints.length - 1; i++) {
        const a = this.ropePoints[i];
        const b = this.ropePoints[i + 1];
        const delta = b.pos.clone().sub(a.pos);
        const dist = delta.length();
        if (dist <= 0.00001) continue;

        const correction = delta.multiplyScalar((dist - this.ropeRestLengths[i]) / dist);
        if (!a.fixed && !b.fixed) {
          a.pos.addScaledVector(correction, 0.5);
          b.pos.addScaledVector(correction, -0.5);
        } else if (a.fixed && !b.fixed) {
          b.pos.addScaledVector(correction, -1);
        } else if (!a.fixed && b.fixed) {
          a.pos.add(correction);
        }
      }
    }
  }

  clampVelocities() {
    for (let i = 1; i < this.ropePoints.length - 1; i++) {
      const point = this.ropePoints[i];
      const velocity = point.pos.clone().sub(point.oldPos);
      if (velocity.length() <= this.MAX_ROPE_POINT_STEP) continue;
      point.oldPos.copy(point.pos).sub(velocity.setLength(this.MAX_ROPE_POINT_STEP));
    }
  }

  pinRopePoint(point, position) {
    if (!point) return;
    point.pos.copy(position);
    point.oldPos.copy(position);
  }

  lockPendantHoleToRope() {
    if (!this.pendantState || !this.holeMarker) return;
    const middlePoint = this.ropePoints[this.middlePointIndex];
    if (!middlePoint) return;

    this.syncMeshFromState(this.base, this.pendantState);
    this.base.updateWorldMatrix(true, true);

    const holePos = this.findHoleWorldPoint(this.pendantState.position);
    const correction = middlePoint.pos.clone().sub(holePos);
    if (correction.lengthSq() < 0.00000001) return;

    // FIX #4: Lerp correction instead of instant teleport — eliminates jitter/snap
    const correctionDist = correction.length();
    const lerpFactor = Math.min(correctionDist * 12, 0.85); // faster when far, gentler when close
    this.pendantState.position.addScaledVector(correction, lerpFactor);

    this.syncMeshFromState(this.base, this.pendantState);
    this.base.updateWorldMatrix(true, true);
    this.pinRopePoint(middlePoint, this.findHoleWorldPoint(this.pendantState.position));
  }

  syncVisibleRope() {
    const points = this.ropePoints.map((point) => point.pos);
    if (points.length < 2) return;

    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.35);
    const oldGeometry = this.visibleRope.geometry;

    try {
      this.visibleRope.geometry = new THREE.TubeGeometry(curve, Math.max(points.length * 4, 32), 0.002, 10, false);
      oldGeometry.dispose();
    } catch (error) {
      console.error("[PhysicsSystem] TubeGeometry error:", error);
    }
  }

  syncMeshFromState(object, state) {
    if (!object.parent) {
      object.position.copy(state.position);
      object.quaternion.copy(state.quaternion);
      return;
    }

    object.parent.updateWorldMatrix(true, false);
    object.position.copy(object.parent.worldToLocal(state.position.clone()));

    const parentQuat = new THREE.Quaternion();
    object.parent.getWorldQuaternion(parentQuat);
    object.quaternion.copy(parentQuat.invert().multiply(state.quaternion));
  }

  updatePointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
  }

  onTouchStart() {
    this.enableGyro();
  }

  enableGyro() {
    if (this.gyroPermissionRequested || typeof window === "undefined" || !window.DeviceOrientationEvent) return;
    this.gyroPermissionRequested = true;

    const orientationApi = window.DeviceOrientationEvent;
    if (typeof orientationApi.requestPermission === "function") {
      orientationApi.requestPermission().then((state) => {
        if (state === "granted") {
          window.addEventListener("deviceorientation", this.onDeviceOrientation, true);
        }
      }).catch(() => {});
      return;
    }

    window.addEventListener("deviceorientation", this.onDeviceOrientation, true);
  }

  onDeviceOrientation(event) {
    if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;

    if (!this.gyroReference) {
      this.gyroReference = { beta: event.beta, gamma: event.gamma };
    }

    const betaDelta = (event.beta - this.gyroReference.beta) / 28;
    const gammaDelta = (event.gamma - this.gyroReference.gamma) / 28;
    this.gyroTilt.set(clamp(gammaDelta, -1, 1), clamp(-betaDelta, -1, 1));
    this.gyroReady = true;
  }

  onPointerDown(event) {
    if (!this.isDraggable || !this.base || !this.pendantState || !this.currentModel) return;

    this.updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster
      .intersectObject(this.currentModel, true)
      .filter((hit) => hit.object.visible && !/^rope/i.test(hit.object.name));

    if (hits.length === 0) return;

    const bodyPos = this.pendantState.position.clone();
    const camDir = this.camera.getWorldDirection(new THREE.Vector3()).negate();
    this.dragPlane.setFromNormalAndCoplanarPoint(camDir, bodyPos);

    if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragHit)) {
      this.dragOffset.copy(bodyPos).sub(this.dragHit);
    } else {
      this.dragOffset.set(0, 0, 0);
    }

    this.pendantVelocity.set(0, 0, 0);
    this._lastDragPos.copy(this.pendantState.position);
    this.isDraggingPendant = true;
    this.isDropping = false; // User grabbed it, exit drop mode immediately
    if (this.controls) this.controls.enabled = false;
    this.canvas.setPointerCapture(event.pointerId);
  }

  onPointerMove(event) {
    if (!this.isDraggingPendant) return;
    this.updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (!this.raycaster.ray.intersectPlane(this.dragPlane, this.dragHit)) return;
    if (!this.pendantState) return;

    const prevPos = this.pendantState.position.clone();
    const rawTarget = this.dragHit.clone().add(this.dragOffset);

    // FIX #5: Clamp drag distance to total rope length so no rubber-band snap-back
    if (this._totalRopeLength > 0) {
      const fixedA = this.ropePoints[0]?.pos;
      const fixedB = this.ropePoints[this.ropePoints.length - 1]?.pos;
      if (fixedA && fixedB) {
        const ropeAnchor = fixedA.clone().add(fixedB).multiplyScalar(0.5);
        const toTarget = rawTarget.clone().sub(ropeAnchor);
        const maxReach = this._totalRopeLength * 0.92;
        if (toTarget.length() > maxReach) {
          rawTarget.copy(ropeAnchor).addScaledVector(toTarget.normalize(), maxReach);
        }
      }
    }

    this.pendantState.position.copy(rawTarget);
    // Track drag velocity so release feels natural
    this._lastDragPos.copy(prevPos);
  }

  onPointerUp(event) {
    if (!this.isDraggingPendant) return;

    // Seed swing velocity from drag movement so arc carries the momentum
    if (this.pendantState) {
      const dragVel = this.pendantState.position.clone().sub(this._lastDragPos);
      // Scale down to match spring units (drag positions are world units per frame)
      this.pendantVelocity.copy(dragVel.multiplyScalar(28));
      if (this.pendantVelocity.length() > 2.5) this.pendantVelocity.setLength(2.5);
    }

    this.isDraggingPendant = false;
    if (this.controls) this.controls.enabled = true;
    if (this.canvas.hasPointerCapture(event.pointerId)) {
      this.canvas.releasePointerCapture(event.pointerId);
    }
  }

  returnToOrigin(onComplete) {
    this.isDraggable = false;
    this.isReturningToOriginal = true;
    this.onReturnComplete = () => {
      this.isDraggable = true;
      if (onComplete) onComplete();
    };
  }
}
