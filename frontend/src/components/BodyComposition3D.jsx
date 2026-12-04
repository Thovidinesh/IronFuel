import { useEffect, useMemo, useRef, useState } from 'react'
import { RotateCcw, Eye, Layers, Sparkles, ZoomIn, ZoomOut } from 'lucide-react'

const PART_LABELS = {
  trunk: 'Trunk & Core',
  leftArm: 'Left Arm',
  rightArm: 'Right Arm',
  leftLeg: 'Left Leg',
  rightLeg: 'Right Leg',
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val))
}

function seededRand(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

function deriveMetricsFromInputs(bodyStats, report, overrideSex) {
  const rawSex =
    overrideSex ||
    (report?.gender ? (report.gender.toLowerCase().startsWith('f') ? 'female' : 'male') : null) ||
    (bodyStats?.gender === 'female' ? 'female' : 'male')

  const isFemale = rawSex === 'female'
  const weightKg = Number(report?.weightKg ?? bodyStats?.weightKg) || (isFemale ? 60 : 72)
  const heightCm = Number(report?.heightCm ?? bodyStats?.heightCm) || (isFemale ? 163 : 175)
  const bmi = Number(report?.bmi) || Number((weightKg / Math.pow(heightCm / 100, 2)).toFixed(1))

  const pbf =
    Number(report?.pbf) ||
    clamp(isFemale ? 1.2 * bmi - 3.0 : 1.2 * bmi - 10.5, isFemale ? 14 : 8, 45)
  const smm = Number(report?.smm) || Number((weightKg * (isFemale ? 0.36 : 0.43)).toFixed(1))
  const bodyFatMass = Number(report?.bodyFatMass) || Number(((weightKg * pbf) / 100).toFixed(1))
  const visceralFat = Number(report?.visceralFatLevel) || Math.round(clamp((pbf - 10) * 0.65, 3, 18))

  const segDetails = report?.rawExtractedJson?.segmentalDetails || {}
  const hasReport = Boolean(report && (report.weightKg || report.smm || report.pbf || report.leanTrunk))

  const partDef = (key, partKey, leanFallback, fatFallback, fallbackLeanPct, fallbackFatPct) => {
    const leanKg = Number(report?.[key.lean]) || Number(segDetails[key.lean]?.kg) || leanFallback
    const fatKg = Number(report?.[key.fat]) || Number(segDetails[key.fat]?.kg) || fatFallback
    const leanPct = Number(segDetails[key.lean]?.pct) || fallbackLeanPct
    const fatPct = Number(segDetails[key.fat]?.pct) || fallbackFatPct
    const leanStatus = segDetails[key.lean]?.status || (leanPct < 85 ? 'Under' : leanPct > 115 ? 'Over' : 'Normal')
    const fatStatus = segDetails[key.fat]?.status || (fatPct > 160 ? 'Over' : fatPct < 80 ? 'Under' : 'Normal')

    const muscleFactor = clamp(0.75 + (leanPct / 100) * 0.32, 0.80, 1.32)
    const fatFactor = clamp((fatPct / 100) * 0.52 + (pbf - (isFemale ? 20 : 14)) * 0.015, 0.22, 1.45)

    return {
      id: partKey,
      label: PART_LABELS[partKey],
      leanKg: Number(leanKg.toFixed(2)),
      leanPct: Number(leanPct.toFixed(1)),
      leanStatus,
      fatKg: Number(fatKg.toFixed(2)),
      fatPct: Number(fatPct.toFixed(1)),
      fatStatus,
      muscleFactor,
      fatFactor,
    }
  }

  const baseArmLean = Number((smm * (isFemale ? 0.088 : 0.102)).toFixed(2))
  const baseTrunkLean = Number((smm * 0.79).toFixed(2))
  const baseLegLean = Number((smm * (isFemale ? 0.275 : 0.265)).toFixed(2))

  const baseArmFat = Number((bodyFatMass * (isFemale ? 0.068 : 0.055)).toFixed(2))
  const baseTrunkFat = Number((bodyFatMass * (isFemale ? 0.44 : 0.54)).toFixed(2))
  const baseLegFat = Number((bodyFatMass * (isFemale ? 0.18 : 0.135)).toFixed(2))

  const estFatPct = Math.round((pbf / (isFemale ? 22 : 16)) * 105)

  return {
    sex: rawSex,
    isFemale,
    hasReport,
    weightKg,
    smm,
    pbf: Number(pbf.toFixed(1)),
    bodyFatMass,
    visceralFat,
    bmi,
    parts: {
      leftArm: partDef(
        { lean: 'leanLeftArm', fat: 'fatLeftArm' },
        'leftArm',
        baseArmLean,
        baseArmFat,
        98,
        estFatPct,
      ),
      rightArm: partDef(
        { lean: 'leanRightArm', fat: 'fatRightArm' },
        'rightArm',
        baseArmLean,
        baseArmFat,
        99,
        estFatPct,
      ),
      trunk: partDef(
        { lean: 'leanTrunk', fat: 'fatTrunk' },
        'trunk',
        baseTrunkLean,
        baseTrunkFat,
        100,
        Math.round(estFatPct * (isFemale ? 1.0 : 1.15)),
      ),
      leftLeg: partDef(
        { lean: 'leanLeftLeg', fat: 'fatLeftLeg' },
        'leftLeg',
        baseLegLean,
        baseLegFat,
        97,
        Math.round(estFatPct * (isFemale ? 1.1 : 0.95)),
      ),
      rightLeg: partDef(
        { lean: 'leanRightLeg', fat: 'fatRightLeg' },
        'rightLeg',
        baseLegLean,
        baseLegFat,
        97,
        Math.round(estFatPct * (isFemale ? 1.1 : 0.95)),
      ),
    },
  }
}

/**
 * Generates an anatomical 3D sculpted volume between two 3D endpoints or vertically along Y.
 * Camera sits at -Z looking toward +Z, so front-facing body features use negative Z offsets.
 */
function createLathePart({
  partId,
  layer,
  yBottom,
  yTop,
  offsetX = 0,
  offsetZ = 0,
  tiltZ = 0,
  tiltX = 0,
  rings = 14,
  slices = 16,
  fiberFreq = 0,
  radiusFn,
}) {
  const triangles = []
  const ringPts = []

  const cosZ = Math.cos(tiltZ)
  const sinZ = Math.sin(tiltZ)
  const cosX = Math.cos(tiltX)
  const sinX = Math.sin(tiltX)
  const height = yTop - yBottom

  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    const localY = t * height
    const { rx, rz, shiftX = 0, shiftZ = 0 } = radiusFn(t)
    const ring = []
    for (let j = 0; j < slices; j++) {
      const theta = (j / slices) * Math.PI * 2
      const lx = Math.cos(theta) * rx + shiftX
      const lz = Math.sin(theta) * rz + shiftZ
      const ly = localY

      const y1 = ly * cosX - lz * sinX
      const z1 = ly * sinX + lz * cosX
      const x2 = lx * cosZ - y1 * sinZ + offsetX
      const y2 = lx * sinZ + y1 * cosZ + yBottom
      const z2 = z1 + offsetZ

      ring.push([x2, y2, z2])
    }
    ringPts.push(ring)
  }

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < slices; j++) {
      const nextJ = (j + 1) % slices
      const p00 = ringPts[i][j]
      const p10 = ringPts[i + 1][j]
      const p11 = ringPts[i + 1][nextJ]
      const p01 = ringPts[i][nextJ]
      // Muscle fiber grain modulation along slice angle
      const fiberShade = fiberFreq ? Math.sin(((j + (i % 2) * 0.35) / slices) * Math.PI * 2 * fiberFreq) * 0.08 : 0
      triangles.push({ v: [p00, p10, p11], partId, layer, fiberShade })
      triangles.push({ v: [p00, p11, p01], partId, layer, fiberShade })
    }
  }

  return triangles
}

function createEllipsoid({
  partId,
  layer,
  cx,
  cy,
  cz,
  rx,
  ry,
  rz,
  tiltZ = 0,
  tiltX = 0,
  rings = 8,
  slices = 10,
  fiberFreq = 0,
}) {
  return createLathePart({
    partId,
    layer,
    yBottom: cy - ry,
    yTop: cy + ry,
    offsetX: cx,
    offsetZ: cz,
    tiltZ,
    tiltX,
    rings,
    slices,
    fiberFreq,
    radiusFn: (t) => {
      const profile = Math.max(0.015, Math.sin(t * Math.PI))
      return { rx: rx * profile, rz: rz * profile }
    },
  })
}

function createSegmentedLimb({
  partId,
  layer,
  points, // [x, y, z, rx, rz]
  slices = 14,
  fiberFreq = 6,
}) {
  const triangles = []
  const ringPts = []

  for (let i = 0; i < points.length; i++) {
    const [cx, cy, cz, rx, rz] = points[i]
    const ring = []
    for (let j = 0; j < slices; j++) {
      const theta = (j / slices) * Math.PI * 2
      ring.push([cx + Math.cos(theta) * rx, cy, cz + Math.sin(theta) * rz])
    }
    ringPts.push(ring)
  }

  for (let i = 0; i < ringPts.length - 1; i++) {
    for (let j = 0; j < slices; j++) {
      const nextJ = (j + 1) % slices
      const p00 = ringPts[i][j]
      const p10 = ringPts[i + 1][j]
      const p11 = ringPts[i + 1][nextJ]
      const p01 = ringPts[i][nextJ]
      const fiberShade = fiberFreq ? Math.sin((j / slices) * Math.PI * 2 * fiberFreq) * 0.08 : 0
      triangles.push({ v: [p00, p10, p11], partId, layer, fiberShade })
      triangles.push({ v: [p00, p11, p01], partId, layer, fiberShade })
    }
  }
  return triangles
}

function addAdiposeCluster({
  partId,
  cx,
  cy,
  cz,
  spreadX,
  spreadY,
  spreadZ,
  count,
  lobuleR,
  seedBase,
}) {
  const tris = []
  for (let i = 0; i < count; i++) {
    const r1 = seededRand(seedBase + i * 3.1) * 2 - 1
    const r2 = seededRand(seedBase + i * 7.7) * 2 - 1
    const r3 = seededRand(seedBase + i * 11.3) * 2 - 1
    const rScale = 0.72 + seededRand(seedBase + i * 5.3) * 0.55
    tris.push(
      ...createEllipsoid({
        partId,
        layer: 'fat',
        cx: cx + r1 * spreadX,
        cy: cy + r2 * spreadY,
        cz: cz + r3 * spreadZ,
        rx: lobuleR * rScale,
        ry: lobuleR * rScale * 0.88,
        rz: lobuleR * rScale * 0.92,
        rings: 5,
        slices: 7,
      }),
    )
  }
  return tris
}

function buildHumanoidTriangles(data, viewMode) {
  const { isFemale, parts, visceralFat } = data
  const mTrunk = parts.trunk.muscleFactor
  const mLArm = parts.leftArm.muscleFactor
  const mRArm = parts.rightArm.muscleFactor
  const mLLeg = parts.leftLeg.muscleFactor
  const mRLeg = parts.rightLeg.muscleFactor

  const fTrunk = parts.trunk.fatFactor
  const fLArm = parts.leftArm.fatFactor
  const fRArm = parts.rightArm.fatFactor
  const fLLeg = parts.leftLeg.fatFactor
  const fRLeg = parts.rightLeg.fatFactor

  // Sex-differentiated skeletal proportions (+Y up, -Z faces camera in Front view)
  const shoulderHalf = (isFemale ? 0.275 : 0.34) * (0.9 + mTrunk * 0.12)
  const chestHalf = (isFemale ? 0.235 : 0.285) * (0.9 + mTrunk * 0.12)
  const waistHalf = (isFemale ? 0.155 : 0.205) * (0.92 + mTrunk * 0.08)
  const hipHalf = (isFemale ? 0.265 : 0.225) * (0.92 + mTrunk * 0.08)
  const hipSocketX = isFemale ? 0.128 : 0.122

  const meshes = []
  const showFatLobules = viewMode === 'combined' || viewMode === 'fat'

  // ==========================================================
  // 1. HEAD, JAW & NECK (base anatomical frame)
  // ==========================================================
  meshes.push(
    // Neck column + Sternocleidomastoid
    ...createLathePart({
      partId: 'head',
      layer: 'base',
      yBottom: 0.86,
      yTop: 1.09,
      rings: 6,
      slices: 14,
      fiberFreq: 5,
      radiusFn: (t) => {
        const w = (isFemale ? 0.088 : 0.105) * (1.08 - t * 0.18)
        return { rx: w, rz: w * 0.95, shiftZ: t * -0.008 }
      },
    }),
    // Sculpted Head & Jaw facing -Z
    ...createLathePart({
      partId: 'head',
      layer: 'base',
      yBottom: 1.05,
      yTop: 1.44,
      rings: 10,
      slices: 16,
      radiusFn: (t) => {
        const profile = Math.max(0.02, Math.sin(t * Math.PI))
        const jaw = t < 0.45 ? 0.82 + t * 0.3 : 1.0
        const r = profile * (isFemale ? 0.118 : 0.126) * jaw
        const faceFront = t > 0.12 && t < 0.72 ? -0.022 * Math.sin(((t - 0.12) / 0.6) * Math.PI) : 0
        return { rx: r * 0.86, rz: r * 1.05, shiftZ: faceFront }
      },
    }),
  )

  // ==========================================================
  // 2. CORE TORSO, TRAPS, LATS, PECS, ABS & GLUTES (Muscle Layer)
  // ==========================================================
  // Inner anatomical ribcage & spine core
  meshes.push(
    ...createLathePart({
      partId: 'trunk',
      layer: 'muscle',
      yBottom: -0.10,
      yTop: 0.90,
      rings: 18,
      slices: 20,
      fiberFreq: 8,
      radiusFn: (t) => {
        let rx
        let rz
        if (t < 0.34) {
          const u = t / 0.34
          const s = u * u * (3 - 2 * u)
          rx = hipHalf * (1 - s) + waistHalf * s
          rz = (isFemale ? 0.145 : 0.14) * (1 - s) + (isFemale ? 0.12 : 0.135) * s
        } else if (t < 0.78) {
          const u = (t - 0.34) / 0.44
          const s = u * u * (3 - 2 * u)
          rx = waistHalf * (1 - s) + chestHalf * s
          rz = (isFemale ? 0.12 : 0.135) * (1 - s) + (isFemale ? 0.155 : 0.175) * s
        } else {
          const u = (t - 0.78) / 0.22
          rx = chestHalf * (1 - u * 0.62)
          rz = (isFemale ? 0.155 : 0.175) * (1 - u * 0.48)
        }
        // Subtle spinal curve + rib arch facing -Z
        const chestCurve = -Math.sin(t * Math.PI) * 0.015
        return { rx, rz, shiftZ: chestCurve }
      },
    }),
  )

  // Trapezius hood (upper shoulders -> neck)
  meshes.push(
    ...createEllipsoid({
      partId: 'trunk',
      layer: 'muscle',
      cx: -0.12,
      cy: 0.87,
      cz: 0.03,
      rx: 0.14 * mTrunk,
      ry: 0.085,
      rz: 0.085,
      tiltZ: -0.35,
      fiberFreq: 7,
    }),
    ...createEllipsoid({
      partId: 'trunk',
      layer: 'muscle',
      cx: 0.12,
      cy: 0.87,
      cz: 0.03,
      rx: 0.14 * mTrunk,
      ry: 0.085,
      rz: 0.085,
      tiltZ: 0.35,
      fiberFreq: 7,
    }),
  )

  // Left & Right Pectoralis Major (front -Z chest muscles)
  const pecRx = (isFemale ? 0.105 : 0.132) * mTrunk
  const pecRy = isFemale ? 0.105 : 0.12
  const pecRz = (isFemale ? 0.078 : 0.068) * mTrunk
  meshes.push(
    ...createEllipsoid({
      partId: 'trunk',
      layer: 'muscle',
      cx: isFemale ? -0.105 : -0.125,
      cy: 0.65,
      cz: isFemale ? -0.125 : -0.125,
      rx: pecRx,
      ry: pecRy,
      rz: pecRz,
      tiltZ: -0.12,
      rings: 9,
      slices: 12,
      fiberFreq: 10,
    }),
    ...createEllipsoid({
      partId: 'trunk',
      layer: 'muscle',
      cx: isFemale ? 0.105 : 0.125,
      cy: 0.65,
      cz: isFemale ? -0.125 : -0.125,
      rx: pecRx,
      ry: pecRy,
      rz: pecRz,
      tiltZ: 0.12,
      rings: 9,
      slices: 12,
      fiberFreq: 10,
    }),
  )

  // Rectus Abdominis (6-pack paired ab blocks on -Z front)
  const abRows = [0.43, 0.31, 0.19, 0.07]
  for (let r = 0; r < abRows.length; r++) {
    const abY = abRows[r]
    const abW = (isFemale ? 0.048 : 0.058) * (r === 3 ? 0.88 : 1.0)
    meshes.push(
      ...createEllipsoid({
        partId: 'trunk',
        layer: 'muscle',
        cx: -(abW * 0.92),
        cy: abY,
        cz: -0.122,
        rx: abW,
        ry: 0.058,
        rz: 0.042 * mTrunk,
        rings: 6,
        slices: 8,
        fiberFreq: 4,
      }),
      ...createEllipsoid({
        partId: 'trunk',
        layer: 'muscle',
        cx: abW * 0.92,
        cy: abY,
        cz: -0.122,
        rx: abW,
        ry: 0.058,
        rz: 0.042 * mTrunk,
        rings: 6,
        slices: 8,
        fiberFreq: 4,
      }),
    )
  }

  // Posterior Glutes (+Z back)
  const gluteRx = (isFemale ? 0.128 : 0.108) * (0.9 + mTrunk * 0.1)
  const gluteRz = isFemale ? 0.115 : 0.09
  meshes.push(
    ...createEllipsoid({
      partId: 'trunk',
      layer: 'muscle',
      cx: -hipSocketX * 0.86,
      cy: -0.02,
      cz: 0.095,
      rx: gluteRx,
      ry: 0.145,
      rz: gluteRz,
      rings: 9,
      slices: 12,
      fiberFreq: 6,
    }),
    ...createEllipsoid({
      partId: 'trunk',
      layer: 'muscle',
      cx: hipSocketX * 0.86,
      cy: -0.02,
      cz: 0.095,
      rx: gluteRx,
      ry: 0.145,
      rz: gluteRz,
      rings: 9,
      slices: 12,
      fiberFreq: 6,
    }),
  )

  // ==========================================================
  // 3. ARMS: DELTOIDS, BICEPS/TRICEPS, FOREARMS & HANDS
  // ==========================================================
  const buildAnatomicalArm = (sideSign, partId, mF) => {
    const rScale = (isFemale ? 0.84 : 1.0) * (0.85 + mF * 0.2)
    const sx = sideSign * shoulderHalf
    const ex = sideSign * (shoulderHalf + 0.155)
    const wx = sideSign * (shoulderHalf + 0.275)
    const hx = sideSign * (shoulderHalf + 0.315)

    // Rounded Deltoid shoulder cap
    meshes.push(
      ...createEllipsoid({
        partId,
        layer: 'muscle',
        cx: sx * 0.98,
        cy: 0.78,
        cz: -0.005,
        rx: 0.092 * rScale,
        ry: 0.105 * rScale,
        rz: 0.095 * rScale,
        tiltZ: -sideSign * 0.25,
        rings: 9,
        slices: 12,
        fiberFreq: 9,
      }),
    )

    // Upper Arm -> Elbow -> Forearm -> Wrist (natural slight A-pose sweep)
    const armPoints = [
      [sx * 1.01, 0.77, 0.0, 0.068 * rScale, 0.072 * rScale],
      [(sx + ex) * 0.5, 0.58, 0.01, 0.074 * rScale, 0.078 * rScale], // bicep/tricep peak
      [ex, 0.43, 0.015, 0.056 * rScale, 0.056 * rScale], // elbow joint
      [ex + (wx - ex) * 0.38, 0.29, -0.005, 0.064 * rScale, 0.062 * rScale], // brachioradialis/forearm belly
      [wx, 0.07, -0.02, 0.038 * rScale, 0.036 * rScale], // wrist
    ]
    meshes.push(...createSegmentedLimb({ partId, layer: 'muscle', points: armPoints, slices: 14, fiberFreq: 7 }))

    // Sculpted Hand
    meshes.push(
      ...createEllipsoid({
        partId,
        layer: 'base',
        cx: hx,
        cy: -0.01,
        cz: -0.03,
        rx: 0.036,
        ry: 0.088,
        rz: 0.025,
        tiltZ: -sideSign * 0.24,
        rings: 6,
        slices: 8,
      }),
    )
  }

  // Front view (-Z camera): viewer right (+1) = Left Arm, viewer left (-1) = Right Arm
  buildAnatomicalArm(1, 'leftArm', mLArm)
  buildAnatomicalArm(-1, 'rightArm', mRArm)

  // ==========================================================
  // 4. LEGS: QUADS, HAMSTRINGS, KNEES, CALVES & FEET
  // ==========================================================
  const buildAnatomicalLeg = (sideSign, partId, mF) => {
    const rScale = (isFemale ? 0.94 : 1.0) * (0.86 + mF * 0.18)
    const hx = sideSign * hipSocketX
    const kx = sideSign * (hipSocketX + 0.018)
    const ax = sideSign * (hipSocketX + 0.032)

    const legPoints = [
      [hx, -0.06, 0.005, 0.125 * rScale, 0.122 * rScale], // upper thigh/hip tie-in
      [hx + (kx - hx) * 0.42, -0.29, -0.012, 0.118 * rScale, 0.116 * rScale], // quad sweep
      [hx + (kx - hx) * 0.78, -0.49, -0.008, 0.095 * rScale, 0.094 * rScale], // vastus medialis above knee
      [kx, -0.60, -0.005, 0.078 * rScale, 0.080 * rScale], // knee
      [ax * 0.94, -0.78, 0.018, 0.086 * rScale, 0.092 * rScale], // gastrocnemius calf peak
      [ax, -1.04, 0.006, 0.056 * rScale, 0.058 * rScale], // Achilles taper
      [ax, -1.19, 0.0, 0.048 * rScale, 0.052 * rScale], // ankle
    ]
    meshes.push(...createSegmentedLimb({ partId, layer: 'muscle', points: legPoints, slices: 16, fiberFreq: 8 }))

    // Foot pointing forward (-Z)
    meshes.push(
      ...createEllipsoid({
        partId,
        layer: 'base',
        cx: ax,
        cy: -1.24,
        cz: -0.065,
        rx: 0.055,
        ry: 0.045,
        rz: 0.125,
        rings: 6,
        slices: 10,
      }),
    )
  }

  buildAnatomicalLeg(1, 'leftLeg', mLLeg)
  buildAnatomicalLeg(-1, 'rightLeg', mRLeg)

  // ==========================================================
  // 5. LOBULATED GOLDEN-AMBER ADIPOSE (FAT) TISSUE CLUSTERS
  //    Mimics anatomical subcutaneous/visceral fat pads as seen in medical diagrams
  // ==========================================================
  if (showFatLobules) {
    const trunkIntensity = clamp(fTrunk, 0.25, 1.55)
    const viscBoost = clamp((visceralFat - 4) * 0.06, 0, 0.65)
    const trunkCount = Math.round(7 + trunkIntensity * 12 + viscBoost * 8)

    // Chest / Lower pectoral adipose pads (as seen in reference)
    meshes.push(
      ...addAdiposeCluster({
        partId: 'trunk',
        cx: -0.115,
        cy: 0.60,
        cz: -0.165,
        spreadX: 0.058,
        spreadY: 0.055,
        spreadZ: 0.025,
        count: Math.round(5 + trunkIntensity * 6),
        lobuleR: 0.024 + trunkIntensity * 0.008,
        seedBase: 11,
      }),
      ...addAdiposeCluster({
        partId: 'trunk',
        cx: 0.115,
        cy: 0.60,
        cz: -0.165,
        spreadX: 0.058,
        spreadY: 0.055,
        spreadZ: 0.025,
        count: Math.round(5 + trunkIntensity * 6),
        lobuleR: 0.024 + trunkIntensity * 0.008,
        seedBase: 41,
      }),
      // Abdominal & Visceral Subcutaneous Fat Pads (prominent in high-trunk-fat scans!)
      ...addAdiposeCluster({
        partId: 'trunk',
        cx: 0,
        cy: 0.20,
        cz: -0.155 - viscBoost * 0.03,
        spreadX: 0.105 + trunkIntensity * 0.025,
        spreadY: 0.145,
        spreadZ: 0.032 + viscBoost * 0.025,
        count: trunkCount,
        lobuleR: 0.026 + trunkIntensity * 0.011,
        seedBase: 97,
      }),
      // Flank / Oblique Love-Handle Fat Clusters
      ...addAdiposeCluster({
        partId: 'trunk',
        cx: -(waistHalf + 0.015),
        cy: 0.16,
        cz: -0.03,
        spreadX: 0.035,
        spreadY: 0.11,
        spreadZ: 0.065,
        count: Math.round(4 + trunkIntensity * 6),
        lobuleR: 0.024 + trunkIntensity * 0.009,
        seedBase: 163,
      }),
      ...addAdiposeCluster({
        partId: 'trunk',
        cx: waistHalf + 0.015,
        cy: 0.16,
        cz: -0.03,
        spreadX: 0.035,
        spreadY: 0.11,
        spreadZ: 0.065,
        count: Math.round(4 + trunkIntensity * 6),
        lobuleR: 0.024 + trunkIntensity * 0.009,
        seedBase: 211,
      }),
    )

    // Gynoid hip/glute fat clusters (heavier in women) or lower-back fat in back view
    const gluteFatCount = Math.round((isFemale ? 7 : 4) + trunkIntensity * (isFemale ? 7 : 4))
    meshes.push(
      ...addAdiposeCluster({
        partId: 'trunk',
        cx: -hipSocketX * 0.95,
        cy: -0.01,
        cz: 0.16,
        spreadX: 0.065,
        spreadY: 0.085,
        spreadZ: 0.032,
        count: gluteFatCount,
        lobuleR: 0.024 + trunkIntensity * 0.008,
        seedBase: 263,
      }),
      ...addAdiposeCluster({
        partId: 'trunk',
        cx: hipSocketX * 0.95,
        cy: -0.01,
        cz: 0.16,
        spreadX: 0.065,
        spreadY: 0.085,
        spreadZ: 0.032,
        count: gluteFatCount,
        lobuleR: 0.024 + trunkIntensity * 0.008,
        seedBase: 307,
      }),
    )

    // Segmental Arm Fat Clusters (outer upper-arm / tricep)
    const addArmFat = (sideSign, partId, fF, seed) => {
      const armX = sideSign * (shoulderHalf + 0.095)
      meshes.push(
        ...addAdiposeCluster({
          partId,
          cx: armX + sideSign * 0.035,
          cy: 0.59,
          cz: 0.025,
          spreadX: 0.025,
          spreadY: 0.09,
          spreadZ: 0.038,
          count: Math.round(3 + fF * 5),
          lobuleR: 0.018 + fF * 0.006,
          seedBase: seed,
        }),
      )
    }
    addArmFat(1, 'leftArm', fLArm, 353)
    addArmFat(-1, 'rightArm', fRArm, 401)

    // Segmental Thigh / Leg Fat Clusters (outer/upper thigh, emphasized in female physiology)
    const addLegFat = (sideSign, partId, fF, seed) => {
      const thighScale = isFemale ? 1.25 : 0.92
      const legX = sideSign * (hipSocketX + 0.045)
      meshes.push(
        ...addAdiposeCluster({
          partId,
          cx: legX + sideSign * 0.025,
          cy: -0.25,
          cz: -0.035,
          spreadX: 0.04,
          spreadY: 0.14,
          spreadZ: 0.065,
          count: Math.round(4 + fF * 6 * thighScale),
          lobuleR: 0.022 + fF * 0.007 * thighScale,
          seedBase: seed,
        }),
      )
    }
    addLegFat(1, 'leftLeg', fLLeg, 449)
    addLegFat(-1, 'rightLeg', fRLeg, 503)
  }

  // ==========================================================
  // 6. TRANSLUCENT OUTER ANATOMICAL SKIN / GLASS CONTOUR SHELL
  //    (subtle cutaway wrap around torso & upper limbs just like reference)
  // ==========================================================
  meshes.push(
    ...createLathePart({
      partId: 'shell',
      layer: 'shell',
      yBottom: -0.11,
      yTop: 0.92,
      rings: 16,
      slices: 18,
      radiusFn: (t) => {
        const pad = 0.034 + (showFatLobules ? fTrunk * 0.022 : 0)
        let rx
        let rz
        if (t < 0.34) {
          const u = t / 0.34
          const s = u * u * (3 - 2 * u)
          rx = hipHalf * (1 - s) + waistHalf * s
          rz = (isFemale ? 0.16 : 0.155) * (1 - s) + (isFemale ? 0.135 : 0.15) * s
        } else if (t < 0.78) {
          const u = (t - 0.34) / 0.44
          const s = u * u * (3 - 2 * u)
          rx = waistHalf * (1 - s) + chestHalf * s
          rz = (isFemale ? 0.135 : 0.15) * (1 - s) + (isFemale ? 0.18 : 0.19) * s
        } else {
          const u = (t - 0.78) / 0.22
          rx = chestHalf * (1 - u * 0.62)
          rz = (isFemale ? 0.18 : 0.19) * (1 - u * 0.48)
        }
        return { rx: rx + pad, rz: rz + pad, shiftZ: -0.015 }
      },
    }),
  )

  return meshes
}

export default function BodyComposition3D({ bodyStats, reports = [] }) {
  const canvasRef = useRef(null)
  const hitRegionsRef = useRef({})

  const [selectedReportId, setSelectedReportId] = useState('latest')
  const [sexOverride, setSexOverride] = useState('')
  const [viewMode, setViewMode] = useState('combined') // 'combined' | 'muscle' | 'fat'
  const [yaw, setYaw] = useState(0.28)
  const [pitch, setPitch] = useState(0.06)
  const [zoom, setZoom] = useState(1.0)
  const [autoRotate, setAutoRotate] = useState(true)
  const [activePart, setActivePart] = useState('trunk')
  const [hoveredPart, setHoveredPart] = useState(null)

  const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0, moved: false })

  const selectedReport = useMemo(() => {
    if (!reports.length) return null
    if (selectedReportId === 'latest') return reports[0]
    return reports.find((r) => String(r.id) === String(selectedReportId)) || reports[0]
  }, [reports, selectedReportId])

  const bodyData = useMemo(
    () => deriveMetricsFromInputs(bodyStats, selectedReport, sexOverride),
    [bodyStats, selectedReport, sexOverride],
  )

  const triangles = useMemo(
    () => buildHumanoidTriangles(bodyData, viewMode),
    [bodyData, viewMode],
  )

  useEffect(() => {
    if (!autoRotate) return undefined
    let rafId
    let lastTime = performance.now()
    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      if (!dragRef.current.dragging) {
        setYaw((prev) => prev + dt * 0.42)
      }
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [autoRotate])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = canvas.clientWidth || 460
    const height = canvas.clientHeight || 440
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }

    ctx.save()
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, width, height)

    const cx = width * 0.5
    const cy = height * 0.50
    const scale = Math.min(width, height) * 0.34 * zoom

    // Pedestal floor glow
    const floorGrad = ctx.createRadialGradient(cx, height * 0.90, 10, cx, height * 0.90, scale * 1.3)
    floorGrad.addColorStop(0, 'rgba(96, 165, 250, 0.22)')
    floorGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.08)')
    floorGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = floorGrad
    ctx.beginPath()
    ctx.ellipse(cx, height * 0.90, scale * 1.08, scale * 0.20, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(cx, height * 0.90, scale * 0.78, scale * 0.14, 0, 0, Math.PI * 2)
    ctx.stroke()

    const cosY = Math.cos(yaw)
    const sinY = Math.sin(yaw)
    const cosP = Math.cos(pitch)
    const sinP = Math.sin(pitch)
    const camDist = 4.1

    const lx = 0.42
    const ly = 0.62
    const lz = 0.66

    const partBounds = {}
    const drawList = []

    const transformPt = ([x, y, z]) => {
      const x1 = x * cosY + z * sinY
      const z1 = -x * sinY + z * cosY
      const y2 = y * cosP - z1 * sinP
      const z2 = y * sinP + z1 * cosP
      return [x1, y2, z2]
    }

    const focusedPart = hoveredPart || activePart

    for (let idx = 0; idx < triangles.length; idx++) {
      const tri = triangles[idx]
      const p0 = transformPt(tri.v[0])
      const p1 = transformPt(tri.v[1])
      const p2 = transformPt(tri.v[2])

      const ux = p1[0] - p0[0]
      const uy = p1[1] - p0[1]
      const uz = p1[2] - p0[2]
      const vx = p2[0] - p0[0]
      const vy = p2[1] - p0[1]
      const vz = p2[2] - p0[2]

      let nx = uy * vz - uz * vy
      let ny = uz * vx - ux * vz
      let nz = ux * vy - uy * vx
      const nLen = Math.hypot(nx, ny, nz) || 1
      nx /= nLen
      ny /= nLen
      nz /= nLen

      if (nz > 0.04) continue
      const fNx = nx
      const fNy = ny
      const fNz = -nz

      const avgZ = (p0[2] + p1[2] + p2[2]) / 3
      const proj = (pt) => {
        const persp = camDist / (camDist + pt[2])
        return [cx + pt[0] * scale * persp, cy - pt[1] * scale * persp]
      }
      const s0 = proj(p0)
      const s1 = proj(p1)
      const s2 = proj(p2)

      if (tri.partId !== 'head' && tri.partId !== 'shell') {
        const minX = Math.min(s0[0], s1[0], s2[0])
        const maxX = Math.max(s0[0], s1[0], s2[0])
        const minY = Math.min(s0[1], s1[1], s2[1])
        const maxY = Math.max(s0[1], s1[1], s2[1])
        const prev = partBounds[tri.partId]
        if (!prev) {
          partBounds[tri.partId] = { minX, maxX, minY, maxY }
        } else {
          prev.minX = Math.min(prev.minX, minX)
          prev.maxX = Math.max(prev.maxX, maxX)
          prev.minY = Math.min(prev.minY, minY)
          prev.maxY = Math.max(prev.maxY, maxY)
        }
      }

      const diff = Math.max(0, fNx * lx + fNy * ly + fNz * lz)
      const spec = Math.pow(Math.max(0, fNz), 14) * 0.28
      const rim = Math.pow(1 - Math.max(0, fNz), 2.5)
      const light = 0.36 + diff * 0.66 + (tri.fiberShade || 0)
      const isHighlighted = focusedPart && tri.partId === focusedPart

      // Reference-inspired palette: cool striated anatomical slate-blue muscles + golden-amber adipose lobules
      if (tri.layer === 'shell') {
        if (rim < 0.38) continue // Render clean translucent contour silhouette rim only
        const shellAlpha = clamp(rim * 0.28, 0.05, 0.24)
        drawList.push({
          depthKey: avgZ - 0.16,
          s0,
          s1,
          s2,
          fill: `rgba(215, 228, 245, ${shellAlpha.toFixed(2)})`,
          stroke: `rgba(226, 236, 250, ${(shellAlpha * 0.85).toFixed(2)})`,
        })
        continue
      }

      let r = 132
      let g = 162
      let b = 198
      let alpha = 1

      if (tri.layer === 'base') {
        r = 148
        g = 166
        b = 188
      } else if (tri.layer === 'muscle') {
        const part = bodyData.parts[tri.partId]
        const dimForFat = viewMode === 'fat' ? 0.68 : 1.0
        if (part?.leanStatus === 'Under') {
          r = 96
          g = 165
          b = 250
        } else if (part?.leanStatus === 'Over') {
          r = 92
          g = 184
          b = 168
        } else {
          // Reference anatomical striated blue-steel muscle color
          r = 126
          g = 158
          b = 196
        }
        r *= dimForFat
        g *= dimForFat
        b *= dimForFat
      } else if (tri.layer === 'fat') {
        const part = bodyData.parts[tri.partId]
        const isOverFat = part?.fatStatus === 'Over' || (part?.fatPct && part.fatPct > 160)
        if (isOverFat) {
          // Over-target adipose: rich warm amber-orange with specular lobule glow
          r = 242
          g = 138
          b = 46
        } else {
          // Healthy / Normal adipose lobules: golden yellow-amber from reference
          r = 244
          g = 178
          b = 72
        }
        alpha = viewMode === 'fat' ? 0.96 : 0.92
      }

      const boost = isHighlighted && tri.layer !== 'base' ? 1.2 : 1.0
      const shadeR = Math.min(255, Math.round(r * light * boost + spec * 180 + rim * 18))
      const shadeG = Math.min(255, Math.round(g * light * boost + spec * 165 + rim * 20))
      const shadeB = Math.min(255, Math.round(b * light * boost + spec * 145 + rim * 26))

      const depthKey = avgZ - (tri.layer === 'fat' ? 0.04 : 0)
      drawList.push({
        depthKey,
        s0,
        s1,
        s2,
        fill: `rgba(${shadeR}, ${shadeG}, ${shadeB}, ${alpha.toFixed(2)})`,
        stroke:
          tri.layer === 'fat'
            ? `rgba(${Math.max(0, shadeR - 32)}, ${Math.max(0, shadeG - 32)}, ${Math.max(0, shadeB - 20)}, 0.45)`
            : `rgba(${shadeR}, ${shadeG}, ${shadeB}, 0.55)`,
      })
    }

    drawList.sort((a, b) => b.depthKey - a.depthKey)

    for (let i = 0; i < drawList.length; i++) {
      const item = drawList[i]
      ctx.beginPath()
      ctx.moveTo(item.s0[0], item.s0[1])
      ctx.lineTo(item.s1[0], item.s1[1])
      ctx.lineTo(item.s2[0], item.s2[1])
      ctx.closePath()
      ctx.fillStyle = item.fill
      ctx.fill()
      ctx.strokeStyle = item.stroke
      ctx.lineWidth = 0.5
      ctx.stroke()
    }

    hitRegionsRef.current = partBounds
    ctx.restore()
  }, [triangles, yaw, pitch, zoom, bodyData, viewMode, activePart, hoveredPart])

  const findHitPart = (clientX, clientY) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    const order = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg', 'trunk']
    for (const partId of order) {
      const box = hitRegionsRef.current[partId]
      if (!box) continue
      if (x >= box.minX - 6 && x <= box.maxX + 6 && y >= box.minY - 6 && y <= box.maxY + 6) {
        return partId
      }
    }
    return null
  }

  const handlePointerDown = (e) => {
    dragRef.current = {
      dragging: true,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }

  const handlePointerMove = (e) => {
    if (dragRef.current.dragging) {
      const dx = e.clientX - dragRef.current.lastX
      const dy = e.clientY - dragRef.current.lastY
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        dragRef.current.moved = true
      }
      dragRef.current.lastX = e.clientX
      dragRef.current.lastY = e.clientY
      setYaw((prev) => prev + dx * 0.012)
      setPitch((prev) => clamp(prev + dy * 0.008, -0.45, 0.55))
      return
    }
    const hit = findHitPart(e.clientX, e.clientY)
    setHoveredPart(hit)
  }

  const handlePointerUp = (e) => {
    if (!dragRef.current.moved) {
      const hit = findHitPart(e.clientX, e.clientY)
      if (hit) setActivePart(hit)
    }
    dragRef.current.dragging = false
  }

  const currentFocusPart = bodyData.parts[hoveredPart || activePart] || bodyData.parts.trunk

  return (
    <div className="card body3d-card">
      <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="card-title">
            <Sparkles size={18} color="var(--orange)" /> 3D Body Composition Visualizer
          </span>
          <p className="stat-sub" style={{ marginTop: 3 }}>
            Anatomical 3D view showing striated muscle groups and subcutaneous fat lobules for{' '}
            <strong>{bodyData.isFemale ? 'Women' : 'Men'}</strong> ({bodyData.hasReport ? 'Live InBody Scan' : 'Estimated from BMI'}).
          </p>
        </div>

        <div className="body3d-header-controls">
          <div className="body3d-seg-toggle" role="group" aria-label="Body anatomy model">
            <button
              type="button"
              className={`body3d-toggle-btn ${!bodyData.isFemale ? 'active' : ''}`}
              onClick={() => setSexOverride('male')}
            >
              Men
            </button>
            <button
              type="button"
              className={`body3d-toggle-btn ${bodyData.isFemale ? 'active' : ''}`}
              onClick={() => setSexOverride('female')}
            >
              Women
            </button>
          </div>

          {reports.length > 0 && (
            <select
              className="input body3d-report-select"
              value={selectedReportId}
              onChange={(e) => setSelectedReportId(e.target.value)}
              aria-label="Select InBody scan for 3D model"
            >
              <option value="latest">Latest InBody Scan</option>
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.testDate || new Date(r.createdAt).toLocaleDateString()} ({r.weightKg ?? '—'} kg)
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="body3d-stage-grid">
        <div className="body3d-canvas-wrap">
          <div className="body3d-layer-bar">
            {[
              { id: 'combined', label: 'Muscle + Fat' },
              { id: 'muscle', label: 'Muscle Only' },
              { id: 'fat', label: 'Focus Fat Pads' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`body3d-layer-pill ${viewMode === tab.id ? 'active' : ''}`}
                onClick={() => setViewMode(tab.id)}
              >
                <Layers size={13} /> {tab.label}
              </button>
            ))}
          </div>

          <canvas
            ref={canvasRef}
            className="body3d-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              dragRef.current.dragging = false
              setHoveredPart(null)
            }}
          />

          <div className="body3d-bottom-controls">
            <div className="body3d-view-presets">
              <button
                type="button"
                className="body3d-mini-btn"
                onClick={() => {
                  setAutoRotate(false)
                  setYaw(0)
                  setPitch(0.05)
                }}
              >
                Front
              </button>
              <button
                type="button"
                className="body3d-mini-btn"
                onClick={() => {
                  setAutoRotate(false)
                  setYaw(Math.PI / 2)
                  setPitch(0.05)
                }}
              >
                Side
              </button>
              <button
                type="button"
                className="body3d-mini-btn"
                onClick={() => {
                  setAutoRotate(false)
                  setYaw(Math.PI)
                  setPitch(0.05)
                }}
              >
                Back
              </button>
              <button
                type="button"
                className={`body3d-mini-btn ${autoRotate ? 'active' : ''}`}
                onClick={() => setAutoRotate((prev) => !prev)}
              >
                <RotateCcw size={12} /> {autoRotate ? 'Spinning' : 'Auto-Spin'}
              </button>
            </div>

            <div className="body3d-zoom-btns">
              <button
                type="button"
                className="body3d-mini-btn"
                aria-label="Zoom out 3D body"
                onClick={() => setZoom((z) => clamp(z - 0.12, 0.78, 1.35))}
              >
                <ZoomOut size={13} />
              </button>
              <button
                type="button"
                className="body3d-mini-btn"
                aria-label="Zoom in 3D body"
                onClick={() => setZoom((z) => clamp(z + 0.12, 0.78, 1.35))}
              >
                <ZoomIn size={13} />
              </button>
            </div>
          </div>
        </div>

        <div className="body3d-telemetry">
          <div className="body3d-summary-strip">
            <div className="body3d-summary-box">
              <span>SMM (Muscle)</span>
              <strong style={{ color: '#7ea6d6' }}>{bodyData.smm} kg</strong>
            </div>
            <div className="body3d-summary-box">
              <span>Body Fat (PBF)</span>
              <strong style={{ color: '#f4a238' }}>
                {bodyData.bodyFatMass} kg ({bodyData.pbf}%)
              </strong>
            </div>
            <div className="body3d-summary-box">
              <span>Visceral Fat</span>
              <strong style={{ color: bodyData.visceralFat <= 9 ? 'var(--emerald)' : 'var(--orange)' }}>
                Lvl {bodyData.visceralFat}
              </strong>
            </div>
          </div>

          <div className="body3d-inspector">
            <div className="body3d-inspector-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                <Eye size={15} color="var(--orange)" /> {currentFocusPart.label}
              </span>
              <span className="stat-sub">Click any body zone to inspect</span>
            </div>

            <div className="body3d-inspector-cards">
              <div className="body3d-tissue-card">
                <div className="inbody-field-top">
                  <span className="inbody-field-label">Muscle Mass (Lean)</span>
                  <span
                    className={`pill pill-xs ${
                      currentFocusPart.leanStatus === 'Under'
                        ? 'pill-blue'
                        : currentFocusPart.leanStatus === 'Over'
                        ? 'pill-emerald'
                        : 'pill-blue'
                    }`}
                  >
                    {currentFocusPart.leanStatus}
                  </span>
                </div>
                <div className="body3d-tissue-val">{currentFocusPart.leanKg} kg</div>
                <span className="inbody-range-caption">{currentFocusPart.leanPct}% evaluation</span>
              </div>

              <div className="body3d-tissue-card">
                <div className="inbody-field-top">
                  <span className="inbody-field-label">Adipose (Fat Tissue)</span>
                  <span
                    className={`pill pill-xs ${
                      currentFocusPart.fatStatus === 'Over'
                        ? 'pill-rose'
                        : currentFocusPart.fatStatus === 'Under'
                        ? 'pill-blue'
                        : 'pill-orange'
                    }`}
                  >
                    {currentFocusPart.fatStatus}
                  </span>
                </div>
                <div className="body3d-tissue-val">{currentFocusPart.fatKg} kg</div>
                <span className="inbody-range-caption">{currentFocusPart.fatPct}% evaluation</span>
              </div>
            </div>
          </div>

          <div className="body3d-parts-list">
            {Object.values(bodyData.parts).map((part) => (
              <button
                key={part.id}
                type="button"
                className={`body3d-part-row ${(hoveredPart || activePart) === part.id ? 'active' : ''}`}
                onClick={() => setActivePart(part.id)}
              >
                <span className="body3d-part-name">{part.label}</span>
                <span className="body3d-part-metrics">
                  <span>
                    Lean: <strong>{part.leanKg}kg</strong> ({part.leanPct}%)
                  </span>
                  <span>•</span>
                  <span>
                    Fat: <strong>{part.fatKg}kg</strong> ({part.fatPct}%)
                  </span>
                </span>
              </button>
            ))}
          </div>

          <div className="body3d-legend">
            <span>
              <i className="body3d-dot" style={{ background: '#7e9ec4' }} /> Striated Muscle
            </span>
            <span>
              <i className="body3d-dot" style={{ background: '#f4b248' }} /> Fat Tissue (Normal)
            </span>
            <span>
              <i className="body3d-dot" style={{ background: '#f28a2e' }} /> Over-Target Fat
            </span>
            <span>
              <i className="body3d-dot" style={{ background: 'rgba(215, 228, 245, 0.7)' }} /> Outer Contour
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
