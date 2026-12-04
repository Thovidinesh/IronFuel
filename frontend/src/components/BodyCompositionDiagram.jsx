import { useEffect, useMemo, useState } from 'react'
import { Eye, Layers, RotateCw, Sparkles } from 'lucide-react'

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

function deriveMetricsFromInputs(bodyStats, report, overrideSex) {
  const rawSex =
    overrideSex ||
    (report?.gender ? (report.gender.toLowerCase().startsWith('f') ? 'female' : 'male') : null) ||
    (bodyStats?.gender === 'female' ? 'female' : 'male')

  const isFemale = rawSex === 'female'
  const hasReport = Boolean(report && (report.weightKg || report.smm || report.pbf || report.leanTrunk))

  if (!hasReport) {
    const emptyPart = (partKey) => ({
      id: partKey,
      label: PART_LABELS[partKey],
      leanKg: null,
      leanPct: null,
      leanStatus: 'No Data',
      fatKg: null,
      fatPct: null,
      fatStatus: 'No Data',
      fatOpacity: 0,
    })

    return {
      sex: rawSex,
      isFemale,
      hasReport: false,
      weightKg: null,
      smm: null,
      pbf: null,
      bodyFatMass: null,
      visceralFat: null,
      bmi: null,
      parts: {
        leftArm: emptyPart('leftArm'),
        rightArm: emptyPart('rightArm'),
        trunk: emptyPart('trunk'),
        leftLeg: emptyPart('leftLeg'),
        rightLeg: emptyPart('rightLeg'),
      },
    }
  }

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

  const partDef = (key, partKey, leanFallback, fatFallback, fallbackLeanPct, fallbackFatPct) => {
    const leanKg = Number(report?.[key.lean]) || Number(segDetails[key.lean]?.kg) || leanFallback
    const fatKg = Number(report?.[key.fat]) || Number(segDetails[key.fat]?.kg) || fatFallback
    const leanPct = Number(segDetails[key.lean]?.pct) || fallbackLeanPct
    const fatPct = Number(segDetails[key.fat]?.pct) || fallbackFatPct
    const leanStatus = segDetails[key.lean]?.status || (leanPct < 85 ? 'Under' : leanPct > 115 ? 'Over' : 'Normal')
    const fatStatus = segDetails[key.fat]?.status || (fatPct > 160 ? 'Over' : fatPct < 80 ? 'Under' : 'Normal')

    return {
      id: partKey,
      label: PART_LABELS[partKey],
      leanKg: Number(leanKg.toFixed(2)),
      leanPct: Number(leanPct.toFixed(1)),
      leanStatus,
      fatKg: Number(fatKg.toFixed(2)),
      fatPct: Number(fatPct.toFixed(1)),
      fatStatus,
      fatOpacity: clamp(0.28 + (fatPct / 240) * 0.54, 0.25, 0.85),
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

function getAnatomyGeometry(isFemale) {
  if (isFemale) {
    return {
      shellPath:
        'M 180 24 C 197 24 206 38 205 56 C 204 69 197 79 194 86 L 201 98 C 219 104 239 110 247 123 C 259 144 268 179 278 214 L 293 272 C 296 286 293 305 288 313 L 281 304 L 279 278 L 260 222 C 253 196 246 168 240 148 C 232 168 228 194 222 215 C 217 231 224 252 238 274 C 248 292 250 318 245 344 L 236 402 C 237 424 236 452 225 486 L 222 522 L 234 536 L 205 538 L 202 522 L 204 484 C 197 450 198 422 200 398 L 194 335 C 190 314 185 304 180 304 C 175 304 170 314 166 335 L 160 398 C 162 422 163 450 156 484 L 158 522 L 155 538 L 126 536 L 138 522 L 135 486 C 124 452 123 424 124 402 L 115 344 C 110 318 112 292 122 274 C 136 252 143 231 138 215 C 132 194 128 168 120 148 C 114 168 107 196 100 222 L 81 278 L 79 304 L 72 313 C 67 305 64 286 67 272 L 82 214 C 92 179 101 144 113 123 C 121 110 141 104 159 98 L 166 86 C 163 79 156 69 155 56 C 154 38 163 24 180 24 Z',
      shoulderX: 56,
      waistX: 38,
      hipX: 58,
      pecLowerY: 184,
      armCenterX: 74,
      thighCenterX: 36,
    }
  }

  return {
    shellPath:
      'M 180 22 C 198 22 208 37 207 57 C 206 71 198 81 196 88 L 204 100 C 228 106 253 113 263 128 C 276 150 285 184 295 220 L 310 278 C 313 293 309 312 303 320 L 295 310 L 294 282 L 273 224 C 266 196 258 168 250 148 C 242 174 236 198 228 222 C 224 236 226 256 232 276 C 237 294 238 318 235 344 L 228 402 C 230 426 229 456 220 488 L 218 524 L 231 538 L 200 540 L 197 524 L 199 485 C 192 452 193 422 195 398 L 190 332 C 187 312 184 303 180 303 C 176 303 173 312 170 332 L 165 398 C 167 422 168 452 161 485 L 163 524 L 160 540 L 129 538 L 142 524 L 140 488 C 131 456 130 426 132 402 L 125 344 C 122 318 123 294 128 276 C 134 256 136 236 132 222 C 124 198 118 174 110 148 C 102 168 94 196 87 224 L 66 282 L 65 310 L 57 320 C 51 312 47 293 50 278 L 65 220 C 75 184 84 150 97 128 C 107 113 132 106 156 100 L 164 88 C 162 81 154 71 153 57 C 152 37 162 22 180 22 Z',
    shoulderX: 70,
    waistX: 46,
    hipX: 50,
    pecLowerY: 186,
    armCenterX: 88,
    thighCenterX: 34,
  }
}

export default function BodyCompositionDiagram({ bodyStats, reports = [] }) {
  const [selectedReportId, setSelectedReportId] = useState('latest')
  const [sexOverride, setSexOverride] = useState('')
  const [viewMode, setViewMode] = useState('combined') // 'combined' | 'muscle' | 'fat'
  const [orientation, setOrientation] = useState('front') // 'front' | 'back'
  const [activePart, setActivePart] = useState('trunk')
  const [hoveredPart, setHoveredPart] = useState(null)

  useEffect(() => {
    if (selectedReportId !== 'latest' && !reports.some((r) => String(r.id) === String(selectedReportId))) {
      setSelectedReportId('latest')
    }
  }, [reports, selectedReportId])

  const selectedReport = useMemo(() => {
    if (!reports.length) return null
    if (selectedReportId === 'latest') return reports[0]
    return reports.find((r) => String(r.id) === String(selectedReportId)) || reports[0]
  }, [reports, selectedReportId])

  const bodyData = useMemo(
    () => deriveMetricsFromInputs(bodyStats, selectedReport, sexOverride),
    [bodyStats, selectedReport, sexOverride],
  )

  const geo = useMemo(() => getAnatomyGeometry(bodyData.isFemale), [bodyData.isFemale])
  const focusedPartId = hoveredPart || activePart

  const screenLeftArmId = orientation === 'front' ? 'rightArm' : 'leftArm'
  const screenRightArmId = orientation === 'front' ? 'leftArm' : 'rightArm'
  const screenLeftLegId = orientation === 'front' ? 'rightLeg' : 'leftLeg'
  const screenRightLegId = orientation === 'front' ? 'leftLeg' : 'rightLeg'

  const getMuscleFill = (partId) => {
    const part = bodyData.parts[partId]
    const isSelected = focusedPartId === partId
    if (viewMode === 'fat') return 'url(#muscleDimGrad)'
    if (part?.leanStatus === 'Under') return isSelected ? 'url(#muscleUnderHiGrad)' : 'url(#muscleUnderGrad)'
    if (part?.leanStatus === 'Over') return isSelected ? 'url(#muscleOverHiGrad)' : 'url(#muscleOverGrad)'
    return isSelected ? 'url(#muscleHiGrad)' : 'url(#muscleGrad)'
  }

  const getFatHeatFill = (partId) => {
    const part = bodyData.parts[partId]
    if (part?.fatStatus === 'Over' || part?.fatPct > 160) return 'url(#fatHeatOver)'
    if (part?.fatStatus === 'Under' || part?.fatPct < 80) return 'url(#fatHeatUnder)'
    return 'url(#fatHeatNormal)'
  }

  const getFatStrokeColor = (partId) => {
    const part = bodyData.parts[partId]
    if (part?.fatStatus === 'Over' || part?.fatPct > 160) return 'rgba(239, 68, 68, 0.85)'
    if (part?.fatStatus === 'Under' || part?.fatPct < 80) return 'rgba(56, 189, 248, 0.7)'
    return 'rgba(245, 158, 11, 0.75)'
  }

  const showFat = bodyData.hasReport && (viewMode === 'combined' || viewMode === 'fat')
  const showMuscleDetail = viewMode === 'combined' || viewMode === 'muscle'
  const currentFocusPart = bodyData.parts[focusedPartId] || bodyData.parts.trunk
  const trunkFat = bodyData.parts.trunk

  return (
    <div className="card body3d-card">
      <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="card-title">
            <Sparkles size={18} color="var(--orange)" /> Anatomical Muscle &amp; Fat Map
          </span>
          <p className="stat-sub" style={{ marginTop: 3 }}>
            {bodyData.hasReport ? (
              <>
                2D medical composition map showing striated muscle groups and regional fat distribution for{' '}
                <strong>{bodyData.isFemale ? 'Women' : 'Men'}</strong> (Live InBody Scan).
              </>
            ) : (
              <>
                No InBody report saved in database for <strong>{bodyData.isFemale ? 'Women' : 'Men'}</strong> — upload an InBody photo below to map muscle &amp; fat composition.
              </>
            )}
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
              aria-label="Select InBody scan for diagram"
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
        <div className="body2d-canvas-wrap">
          <div className="body3d-layer-bar">
            {[
              { id: 'combined', label: 'Muscle + Fat' },
              { id: 'muscle', label: 'Muscle Only' },
              { id: 'fat', label: 'Fat Heatmap' },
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

            <button
              type="button"
              className={`body3d-layer-pill ${orientation === 'back' ? 'active' : ''}`}
              onClick={() => setOrientation((prev) => (prev === 'front' ? 'back' : 'front'))}
            >
              <RotateCw size={13} /> {orientation === 'front' ? 'Front View' : 'Back View'}
            </button>
          </div>

          <svg
            viewBox="0 0 360 560"
            className="body2d-svg"
            role="img"
            aria-label={`Anatomical ${bodyData.isFemale ? 'Female' : 'Male'} ${orientation} muscle and fat diagram`}
          >
            <defs>
              {/* Striated Slate-Blue Muscle Gradients */}
              <linearGradient id="muscleGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#a6c6e8" />
                <stop offset="50%" stopColor="#6c95c2" />
                <stop offset="100%" stopColor="#3b5d86" />
              </linearGradient>
              <linearGradient id="muscleHiGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#cbe2fa" />
                <stop offset="50%" stopColor="#86b0e0" />
                <stop offset="100%" stopColor="#4c74a6" />
              </linearGradient>
              <linearGradient id="muscleUnderGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#93c5fd" />
                <stop offset="100%" stopColor="#2563eb" />
              </linearGradient>
              <linearGradient id="muscleUnderHiGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#bfdbfe" />
                <stop offset="100%" stopColor="#3b82f6" />
              </linearGradient>
              <linearGradient id="muscleOverGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#86efac" />
                <stop offset="100%" stopColor="#16a34a" />
              </linearGradient>
              <linearGradient id="muscleOverHiGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#bbf7d0" />
                <stop offset="100%" stopColor="#22c55e" />
              </linearGradient>
              <linearGradient id="muscleDimGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#6c7d94" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#3f4e63" stopOpacity="0.58" />
              </linearGradient>

              {/* Smooth Contoured Regional Fat Heatmap Gradients */}
              <radialGradient id="fatHeatNormal" cx="50%" cy="48%" r="60%">
                <stop offset="0%" stopColor="rgba(251, 191, 36, 0.72)" />
                <stop offset="65%" stopColor="rgba(245, 158, 11, 0.45)" />
                <stop offset="100%" stopColor="rgba(217, 119, 6, 0.14)" />
              </radialGradient>
              <radialGradient id="fatHeatOver" cx="50%" cy="48%" r="62%">
                <stop offset="0%" stopColor="rgba(239, 68, 68, 0.78)" />
                <stop offset="55%" stopColor="rgba(249, 115, 22, 0.56)" />
                <stop offset="100%" stopColor="rgba(234, 88, 12, 0.16)" />
              </radialGradient>
              <radialGradient id="fatHeatUnder" cx="50%" cy="48%" r="60%">
                <stop offset="0%" stopColor="rgba(56, 189, 248, 0.55)" />
                <stop offset="100%" stopColor="rgba(56, 189, 248, 0.10)" />
              </radialGradient>

              <linearGradient id="skinShellGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(226, 238, 255, 0.14)" />
                <stop offset="100%" stopColor="rgba(186, 208, 236, 0.06)" />
              </linearGradient>
            </defs>

            <ellipse cx="180" cy="542" rx="82" ry="10" fill="rgba(148, 163, 184, 0.14)" />

            {/* Outer translucent skin cutaway contour */}
            <path
              d={geo.shellPath}
              fill="url(#skinShellGrad)"
              stroke="rgba(226, 238, 252, 0.58)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d={geo.shellPath}
              fill="none"
              stroke="rgba(255, 255, 255, 0.2)"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />

            {/* Head & Neck */}
            <g className="body2d-base-head">
              <path
                d="M 167 78 L 193 78 L 199 104 Q 180 112 161 104 Z"
                fill="url(#muscleGrad)"
                stroke="#2c4464"
                strokeWidth="0.9"
              />
              <path d="M 169 82 L 178 106 M 191 82 L 182 106" stroke="rgba(220,236,255,0.45)" strokeWidth="1" fill="none" />
              <ellipse
                cx="180"
                cy="55"
                rx={bodyData.isFemale ? 20 : 22}
                ry="27"
                fill="rgba(162, 184, 212, 0.42)"
                stroke="rgba(226, 238, 252, 0.55)"
                strokeWidth="1.2"
              />
            </g>

            {/* TRUNK MUSCULATURE */}
            <g
              className="body2d-interactive-part"
              onMouseEnter={() => setHoveredPart('trunk')}
              onMouseLeave={() => setHoveredPart(null)}
              onClick={() => setActivePart('trunk')}
            >
              <path
                d={`M 164 100 L ${180 - geo.shoulderX * 0.72} 118 L 180 132 L ${180 + geo.shoulderX * 0.72} 118 L 196 100 Q 180 108 164 100 Z`}
                fill={getMuscleFill('trunk')}
                stroke="#2a4364"
                strokeWidth="0.9"
              />

              {orientation === 'front' ? (
                <>
                  <path
                    d={`M 179 124 C 164 124 ${180 - geo.shoulderX * 0.78} 130 ${180 - geo.shoulderX * 0.80} 152 C ${180 - geo.shoulderX * 0.76} 174 ${180 - geo.waistX * 0.85} ${geo.pecLowerY} 178 ${geo.pecLowerY - 4} Z`}
                    fill={getMuscleFill('trunk')}
                    stroke="#2a4364"
                    strokeWidth="1"
                  />
                  <path
                    d={`M 181 124 C 196 124 ${180 + geo.shoulderX * 0.78} 130 ${180 + geo.shoulderX * 0.80} 152 C ${180 + geo.shoulderX * 0.76} 174 ${180 + geo.waistX * 0.85} ${geo.pecLowerY} 182 ${geo.pecLowerY - 4} Z`}
                    fill={getMuscleFill('trunk')}
                    stroke="#2a4364"
                    strokeWidth="1"
                  />
                  {showMuscleDetail && (
                    <g stroke="rgba(225, 240, 255, 0.42)" strokeWidth="0.85" fill="none">
                      <path d={`M 176 135 Q 152 142 ${180 - geo.shoulderX * 0.72} 145`} />
                      <path d={`M 176 149 Q 152 155 ${180 - geo.shoulderX * 0.70} 154`} />
                      <path d={`M 176 164 Q 154 168 ${180 - geo.shoulderX * 0.62} 166`} />
                      <path d={`M 184 135 Q 208 142 ${180 + geo.shoulderX * 0.72} 145`} />
                      <path d={`M 184 149 Q 208 155 ${180 + geo.shoulderX * 0.70} 154`} />
                      <path d={`M 184 164 Q 206 168 ${180 + geo.shoulderX * 0.62} 166`} />
                    </g>
                  )}

                  <path
                    d={`M ${180 - geo.shoulderX * 0.72} 172 L ${180 - geo.waistX} 245 L ${180 - geo.hipX * 0.88} 290 L 160 282 L 156 184 Z`}
                    fill={getMuscleFill('trunk')}
                    stroke="#2a4364"
                    strokeWidth="0.9"
                  />
                  <path
                    d={`M ${180 + geo.shoulderX * 0.72} 172 L ${180 + geo.waistX} 245 L ${180 + geo.hipX * 0.88} 290 L 200 282 L 204 184 Z`}
                    fill={getMuscleFill('trunk')}
                    stroke="#2a4364"
                    strokeWidth="0.9"
                  />
                  {showMuscleDetail && (
                    <g stroke="rgba(225, 240, 255, 0.36)" strokeWidth="0.8" fill="none">
                      <path d={`M ${180 - geo.waistX * 0.94} 200 L 161 218 M ${180 - geo.waistX * 0.96} 222 L 162 242 M ${180 - geo.waistX} 246 L 163 266`} />
                      <path d={`M ${180 + geo.waistX * 0.94} 200 L 199 218 M ${180 + geo.waistX * 0.96} 222 L 198 242 M ${180 + geo.waistX} 246 L 197 266`} />
                    </g>
                  )}

                  {[186, 214, 242, 270].map((abY, rowIdx) => {
                    const abH = rowIdx === 3 ? 28 : 24
                    const abW = rowIdx === 3 ? 15 : 18
                    return (
                      <g key={abY}>
                        <rect x={178 - abW} y={abY} width={abW} height={abH} rx="6" fill={getMuscleFill('trunk')} stroke="#2a4364" strokeWidth="0.9" />
                        <rect x="182" y={abY} width={abW} height={abH} rx="6" fill={getMuscleFill('trunk')} stroke="#2a4364" strokeWidth="0.9" />
                      </g>
                    )
                  })}
                </>
              ) : (
                <>
                  <path
                    d={`M 170 102 L ${180 - geo.shoulderX * 0.65} 128 L 180 202 L ${180 + geo.shoulderX * 0.65} 128 L 190 102 Z`}
                    fill={getMuscleFill('trunk')}
                    stroke="#2a4364"
                    strokeWidth="0.9"
                  />
                  <path
                    d={`M ${180 - geo.shoulderX * 0.72} 148 L 179 204 L 179 258 L ${180 - geo.waistX} 248 L ${180 - geo.shoulderX * 0.78} 182 Z`}
                    fill={getMuscleFill('trunk')}
                    stroke="#2a4364"
                    strokeWidth="0.9"
                  />
                  <path
                    d={`M ${180 + geo.shoulderX * 0.72} 148 L 181 204 L 181 258 L ${180 + geo.waistX} 248 L ${180 + geo.shoulderX * 0.78} 182 Z`}
                    fill={getMuscleFill('trunk')}
                    stroke="#2a4364"
                    strokeWidth="0.9"
                  />
                  <path
                    d={`M 179 256 C 160 256 ${180 - geo.hipX * 0.92} 274 ${180 - geo.hipX * 0.88} 302 C 154 316 172 316 179 302 Z`}
                    fill={getMuscleFill('trunk')}
                    stroke="#2a4364"
                    strokeWidth="1"
                  />
                  <path
                    d={`M 181 256 C 200 256 ${180 + geo.hipX * 0.92} 274 ${180 + geo.hipX * 0.88} 302 C 206 316 188 316 181 302 Z`}
                    fill={getMuscleFill('trunk')}
                    stroke="#2a4364"
                    strokeWidth="1"
                  />
                </>
              )}
            </g>

            {/* ARMS MUSCULATURE */}
            {[
              { sign: -1, id: screenLeftArmId },
              { sign: 1, id: screenRightArmId },
            ].map(({ sign, id }) => {
              const sX = 180 + sign * geo.shoulderX * 0.86
              const bX = 180 + sign * geo.armCenterX
              const eX = 180 + sign * (geo.armCenterX + 12)
              const wX = 180 + sign * (geo.armCenterX + 27)
              const thick = bodyData.isFemale ? 0.84 : 1.0

              return (
                <g
                  key={id}
                  className="body2d-interactive-part"
                  onMouseEnter={() => setHoveredPart(id)}
                  onMouseLeave={() => setHoveredPart(null)}
                  onClick={() => setActivePart(id)}
                >
                  <path
                    d={`M ${sX} 118 Q ${sX + sign * 24 * thick} 128 ${bX + sign * 12 * thick} 156 Q ${bX - sign * 8 * thick} 154 ${sX - sign * 6} 138 Z`}
                    fill={getMuscleFill(id)}
                    stroke="#2a4364"
                    strokeWidth="0.95"
                  />
                  <path
                    d={`M ${bX - sign * 9 * thick} 152 Q ${bX - sign * 13 * thick} 182 ${eX - sign * 7 * thick} 214 L ${eX + sign * 8 * thick} 212 Q ${bX + sign * 15 * thick} 178 ${bX + sign * 11 * thick} 152 Z`}
                    fill={getMuscleFill(id)}
                    stroke="#2a4364"
                    strokeWidth="0.95"
                  />
                  <path
                    d={`M ${eX - sign * 8 * thick} 214 Q ${eX - sign * 10 * thick} 242 ${wX - sign * 5 * thick} 282 L ${wX + sign * 6 * thick} 280 Q ${eX + sign * 13 * thick} 238 ${eX + sign * 9 * thick} 212 Z`}
                    fill={getMuscleFill(id)}
                    stroke="#2a4364"
                    strokeWidth="0.9"
                  />
                  {showMuscleDetail && (
                    <g stroke="rgba(225, 240, 255, 0.42)" strokeWidth="0.8" fill="none">
                      <path d={`M ${sX + sign * 6} 126 Q ${bX + sign * 4} 142 ${bX} 152`} />
                      <path d={`M ${bX} 158 Q ${bX + sign * 2} 184 ${eX} 210`} />
                      <path d={`M ${eX + sign * 2} 218 L ${wX} 276`} />
                    </g>
                  )}
                </g>
              )
            })}

            {/* LEGS MUSCULATURE */}
            {[
              { sign: -1, id: screenLeftLegId },
              { sign: 1, id: screenRightLegId },
            ].map(({ sign, id }) => {
              const outerHipX = 180 + sign * geo.hipX * 0.88
              const midThighX = 180 + sign * geo.thighCenterX
              const innerHipX = 180 + sign * 6
              const kneeX = 180 + sign * (geo.thighCenterX - 2)
              const ankleX = 180 + sign * (geo.thighCenterX - 6)

              return (
                <g
                  key={id}
                  className="body2d-interactive-part"
                  onMouseEnter={() => setHoveredPart(id)}
                  onMouseLeave={() => setHoveredPart(null)}
                  onClick={() => setActivePart(id)}
                >
                  <path
                    d={`M ${innerHipX} 302 Q ${innerHipX + sign * 10} 348 ${kneeX - sign * 14} 396 L ${kneeX + sign * 18} 394 Q ${outerHipX + sign * 4} 344 ${outerHipX} 296 Z`}
                    fill={getMuscleFill(id)}
                    stroke="#2a4364"
                    strokeWidth="0.95"
                  />
                  <ellipse cx={kneeX + sign * 2} cy="404" rx="14" ry="11" fill={getMuscleFill(id)} stroke="#2a4364" strokeWidth="0.9" />
                  <path
                    d={`M ${kneeX - sign * 12} 414 Q ${ankleX - sign * 14} 448 ${ankleX - sign * 6} 516 L ${ankleX + sign * 8} 516 Q ${kneeX + sign * 20} 446 ${kneeX + sign * 16} 412 Z`}
                    fill={getMuscleFill(id)}
                    stroke="#2a4364"
                    strokeWidth="0.95"
                  />
                  {showMuscleDetail && (
                    <g stroke="rgba(225, 240, 255, 0.42)" strokeWidth="0.85" fill="none">
                      <path d={`M ${midThighX - sign * 8} 312 Q ${midThighX - sign * 6} 352 ${kneeX - sign * 4} 390`} />
                      <path d={`M ${midThighX + sign * 10} 308 Q ${midThighX + sign * 12} 348 ${kneeX + sign * 8} 388`} />
                      <path d={`M ${kneeX + sign * 4} 422 Q ${ankleX + sign * 6} 454 ${ankleX + sign * 2} 508`} />
                    </g>
                  )}
                </g>
              )
            })}

            {/* =======================================================
                CONTOURED SUBCUTANEOUS & VISCERAL FAT HEATMAP OVERLAY
                (Clean anatomical region wraps + visceral core indicator)
                ======================================================= */}
            {showFat && (
              <g>
                {/* Trunk Subcutaneous + Visceral Heatmap Zone */}
                <g
                  className="body2d-interactive-part"
                  onMouseEnter={() => setHoveredPart('trunk')}
                  onMouseLeave={() => setHoveredPart(null)}
                  onClick={() => setActivePart('trunk')}
                  style={{ opacity: viewMode === 'fat' ? 0.95 : trunkFat.fatOpacity }}
                >
                  {orientation === 'front' ? (
                    <>
                      {/* Smooth subcutaneous abdominal & flank wrap */}
                      <path
                        d={`M ${180 - geo.waistX * 0.96} 188 Q 180 176 ${180 + geo.waistX * 0.96} 188 L ${180 + geo.hipX * 0.88} 288 Q 180 302 ${180 - geo.hipX * 0.88} 288 Z`}
                        fill={getFatHeatFill('trunk')}
                        stroke={getFatStrokeColor('trunk')}
                        strokeWidth="1.2"
                        strokeDasharray="3 2"
                      />
                      {/* Lower-chest / sub-pectoral soft adipose contour */}
                      <ellipse cx={180 - geo.waistX * 0.65} cy={geo.pecLowerY - 8} rx="17" ry="11" fill={getFatHeatFill('trunk')} />
                      <ellipse cx={180 + geo.waistX * 0.65} cy={geo.pecLowerY - 8} rx="17" ry="11" fill={getFatHeatFill('trunk')} />
                      {/* Visceral Core Target Ring */}
                      <circle
                        cx="180"
                        cy="236"
                        r={clamp(12 + bodyData.visceralFat * 1.1, 13, 25)}
                        fill="none"
                        stroke={bodyData.visceralFat <= 9 ? '#fbbf24' : '#ef4444'}
                        strokeWidth="1.6"
                        strokeDasharray="4 3"
                      />
                    </>
                  ) : (
                    <path
                      d={`M ${180 - geo.waistX * 0.95} 214 L ${180 + geo.waistX * 0.95} 214 L ${180 + geo.hipX * 0.92} 302 Q 180 318 ${180 - geo.hipX * 0.92} 302 Z`}
                      fill={getFatHeatFill('trunk')}
                      stroke={getFatStrokeColor('trunk')}
                      strokeWidth="1.2"
                      strokeDasharray="3 2"
                    />
                  )}
                </g>

                {/* Contoured Upper-Arm Subcutaneous Zones */}
                {[
                  { sign: -1, id: screenLeftArmId },
                  { sign: 1, id: screenRightArmId },
                ].map(({ sign, id }) => {
                  const armX = 180 + sign * (geo.armCenterX + 4)
                  return (
                    <ellipse
                      key={`fat-${id}`}
                      cx={armX}
                      cy="176"
                      rx="11"
                      ry="28"
                      transform={`rotate(${-sign * 14} ${armX} 176)`}
                      fill={getFatHeatFill(id)}
                      stroke={getFatStrokeColor(id)}
                      strokeWidth="1"
                      strokeDasharray="3 2"
                      className="body2d-interactive-part"
                      style={{ opacity: viewMode === 'fat' ? 0.92 : bodyData.parts[id].fatOpacity }}
                      onMouseEnter={() => setHoveredPart(id)}
                      onMouseLeave={() => setHoveredPart(null)}
                      onClick={() => setActivePart(id)}
                    />
                  )
                })}

                {/* Contoured Thigh Subcutaneous Zones (wider wrap for female gynoid pattern) */}
                {[
                  { sign: -1, id: screenLeftLegId },
                  { sign: 1, id: screenRightLegId },
                ].map(({ sign, id }) => {
                  const legX = 180 + sign * (geo.thighCenterX + (bodyData.isFemale ? 7 : 3))
                  return (
                    <ellipse
                      key={`fat-${id}`}
                      cx={legX}
                      cy="346"
                      rx={bodyData.isFemale ? 18 : 15}
                      ry="40"
                      transform={`rotate(${sign * 4} ${legX} 346)`}
                      fill={getFatHeatFill(id)}
                      stroke={getFatStrokeColor(id)}
                      strokeWidth="1"
                      strokeDasharray="3 2"
                      className="body2d-interactive-part"
                      style={{ opacity: viewMode === 'fat' ? 0.92 : bodyData.parts[id].fatOpacity }}
                      onMouseEnter={() => setHoveredPart(id)}
                      onMouseLeave={() => setHoveredPart(null)}
                      onClick={() => setActivePart(id)}
                    />
                  )
                })}
              </g>
            )}

            {/* CLEAN CALLOUT LEADER PINS ON FIGURE */}
            {bodyData.hasReport && (
              <g className="body2d-callouts">
                {/* Trunk Callout */}
                <g onClick={() => setActivePart('trunk')} style={{ cursor: 'pointer' }}>
                  <line x1="180" y1="236" x2="294" y2="236" stroke="rgba(226, 232, 240, 0.55)" strokeWidth="1" strokeDasharray="2 2" />
                  <circle cx="180" cy="236" r="3" fill={trunkFat.fatStatus === 'Over' ? '#ef4444' : '#f59e0b'} />
                  <rect x="272" y="216" width="82" height="30" rx="7" fill="rgba(15, 23, 42, 0.86)" stroke={trunkFat.fatStatus === 'Over' ? '#ef4444' : '#f59e0b'} strokeWidth="1" />
                  <text x="313" y="229" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontWeight="700">
                    Core Fat {trunkFat.fatKg}kg
                  </text>
                  <text x="313" y="241" textAnchor="middle" fill={trunkFat.fatStatus === 'Over' ? '#fca5a5' : '#fcd34d'} fontSize="8" fontWeight="600">
                    {trunkFat.fatPct}% • {trunkFat.fatStatus}
                  </text>
                </g>

                {/* Screen-Left Arm Callout */}
                <g onClick={() => setActivePart(screenLeftArmId)} style={{ cursor: 'pointer' }}>
                  <line x1={180 - geo.armCenterX - 6} y1="172" x2="72" y2="112" stroke="rgba(226, 232, 240, 0.45)" strokeWidth="1" strokeDasharray="2 2" />
                  <rect x="6" y="92" width="78" height="28" rx="7" fill="rgba(15, 23, 42, 0.84)" stroke="#6c95c2" strokeWidth="1" />
                  <text x="45" y="104" textAnchor="middle" fill="#f8fafc" fontSize="8" fontWeight="700">
                    {orientation === 'front' ? 'R-Arm' : 'L-Arm'}: {bodyData.parts[screenLeftArmId].leanKg}kg
                  </text>
                  <text x="45" y="115" textAnchor="middle" fill="#fcd34d" fontSize="7.5" fontWeight="600">
                    Fat {bodyData.parts[screenLeftArmId].fatKg}kg ({bodyData.parts[screenLeftArmId].fatStatus})
                  </text>
                </g>

                {/* Screen-Left Leg Callout */}
                <g onClick={() => setActivePart(screenLeftLegId)} style={{ cursor: 'pointer' }}>
                  <line x1={180 - geo.thighCenterX - 8} y1="354" x2="74" y2="380" stroke="rgba(226, 232, 240, 0.45)" strokeWidth="1" strokeDasharray="2 2" />
                  <rect x="6" y="366" width="80" height="28" rx="7" fill="rgba(15, 23, 42, 0.84)" stroke="#6c95c2" strokeWidth="1" />
                  <text x="46" y="378" textAnchor="middle" fill="#f8fafc" fontSize="8" fontWeight="700">
                    {orientation === 'front' ? 'R-Leg' : 'L-Leg'}: {bodyData.parts[screenLeftLegId].leanKg}kg
                  </text>
                  <text x="46" y="389" textAnchor="middle" fill="#fcd34d" fontSize="7.5" fontWeight="600">
                    Fat {bodyData.parts[screenLeftLegId].fatKg}kg ({bodyData.parts[screenLeftLegId].fatStatus})
                  </text>
                </g>
              </g>
            )}
          </svg>

          <div className="body2d-svg-caption">
            {bodyData.hasReport
              ? 'Click or hover any body zone (Core, Arms, Thighs) or pin to inspect Muscle vs Fat'
              : 'Upload an InBody report below to populate muscle and fat overlays'}
          </div>
        </div>

        <div className="body3d-telemetry">
          <div className="body3d-summary-strip">
            <div className="body3d-summary-box">
              <span>SMM (Muscle)</span>
              <strong style={{ color: '#7ea6d6' }}>
                {bodyData.smm != null ? `${bodyData.smm} kg` : '—'}
              </strong>
            </div>
            <div className="body3d-summary-box">
              <span>Body Fat (PBF)</span>
              <strong style={{ color: '#f59e0b' }}>
                {bodyData.bodyFatMass != null ? `${bodyData.bodyFatMass} kg (${bodyData.pbf}%)` : '—'}
              </strong>
            </div>
            <div className="body3d-summary-box">
              <span>Visceral Fat</span>
              <strong style={{ color: bodyData.visceralFat == null ? 'var(--text-muted)' : bodyData.visceralFat <= 9 ? 'var(--emerald)' : 'var(--rose)' }}>
                {bodyData.visceralFat != null ? `Lvl ${bodyData.visceralFat}` : '—'}
              </strong>
            </div>
          </div>

          <div className="body3d-inspector">
            <div className="body3d-inspector-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                <Eye size={15} color="var(--orange)" /> {currentFocusPart.label}
              </span>
              <span className="stat-sub">
                {orientation === 'front' ? 'Anterior View' : 'Posterior View'}
              </span>
            </div>

            <div className="body3d-inspector-cards">
              <div className="body3d-tissue-card">
                <div className="inbody-field-top">
                  <span className="inbody-field-label">Muscle Mass (Lean)</span>
                  <span
                    className={`pill pill-xs ${
                      currentFocusPart.leanStatus === 'Under' || currentFocusPart.leanStatus === 'Normal'
                        ? 'pill-blue'
                        : currentFocusPart.leanStatus === 'Over'
                        ? 'pill-emerald'
                        : 'pill-blue'
                    }`}
                  >
                    {currentFocusPart.leanStatus}
                  </span>
                </div>
                <div className="body3d-tissue-val">
                  {currentFocusPart.leanKg != null ? `${currentFocusPart.leanKg} kg` : '—'}
                </div>
                <span className="inbody-range-caption">
                  {currentFocusPart.leanPct != null ? `${currentFocusPart.leanPct}% evaluation` : 'No InBody scan loaded'}
                </span>
              </div>

              <div className="body3d-tissue-card">
                <div className="inbody-field-top">
                  <span className="inbody-field-label">Adipose (Fat Tissue)</span>
                  <span
                    className={`pill pill-xs ${
                      currentFocusPart.fatStatus === 'Over'
                        ? 'pill-rose'
                        : currentFocusPart.fatStatus === 'Under' || currentFocusPart.fatStatus === 'No Data'
                        ? 'pill-blue'
                        : 'pill-orange'
                    }`}
                  >
                    {currentFocusPart.fatStatus}
                  </span>
                </div>
                <div className="body3d-tissue-val">
                  {currentFocusPart.fatKg != null ? `${currentFocusPart.fatKg} kg` : '—'}
                </div>
                <span className="inbody-range-caption">
                  {currentFocusPart.fatPct != null ? `${currentFocusPart.fatPct}% evaluation` : 'No InBody scan loaded'}
                </span>
              </div>
            </div>
          </div>

          <div className="body3d-parts-list">
            {Object.values(bodyData.parts).map((part) => (
              <button
                key={part.id}
                type="button"
                className={`body3d-part-row ${focusedPartId === part.id ? 'active' : ''}`}
                onClick={() => setActivePart(part.id)}
                onMouseEnter={() => setHoveredPart(part.id)}
                onMouseLeave={() => setHoveredPart(null)}
              >
                <span className="body3d-part-name">{part.label}</span>
                <span className="body3d-part-metrics">
                  {part.leanKg != null ? (
                    <>
                      <span>
                        Lean: <strong>{part.leanKg}kg</strong> ({part.leanPct}%)
                      </span>
                      <span>•</span>
                      <span>
                        Fat: <strong>{part.fatKg}kg</strong> ({part.fatPct}%)
                      </span>
                    </>
                  ) : (
                    <span>No scan data</span>
                  )}
                </span>
              </button>
            ))}
          </div>

          <div className="body3d-legend">
            <span>
              <i className="body3d-dot" style={{ background: '#6c95c2' }} /> Striated Muscle
            </span>
            <span>
              <i className="body3d-dot" style={{ background: '#f59e0b' }} /> Normal Fat Zone
            </span>
            <span>
              <i className="body3d-dot" style={{ background: '#ef4444' }} /> Over-Target Fat Zone
            </span>
            <span>
              <i className="body3d-dot" style={{ background: 'rgba(226, 238, 252, 0.7)' }} /> Outer Contour
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
