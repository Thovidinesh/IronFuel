import { useState } from 'react'
import { Upload, Check, Trash2, FileSpreadsheet, Sparkles } from 'lucide-react'
import { extractInBodyApi, saveInBodyReportApi, deleteInBodyReportApi } from '../services/api'

const TEXT_FIELDS = new Set(['testDate', 'deviceModel', 'gender'])
const SEGMENTAL_STATUS_OPTIONS = ['Under', 'Normal', 'Slightly Over', 'Over']

const FIELD_GROUPS = [
  {
    id: 'profile',
    title: 'Scan Profile',
    subtitle: 'Report metadata and baseline body stats',
    fields: [
      { key: 'testDate', label: 'Test Date', inputMode: 'text', placeholder: 'e.g., 2026.11.21 17:45' },
      { key: 'deviceModel', label: 'Device', inputMode: 'text', placeholder: 'e.g., InBody270' },
      { key: 'heightCm', label: 'Height (cm)', inputMode: 'decimal', unit: 'cm', placeholder: 'e.g., 175' },
      { key: 'age', label: 'Age (yrs)', inputMode: 'numeric', unit: 'yrs', placeholder: 'e.g., 21' },
      { key: 'gender', label: 'Gender', inputMode: 'text', placeholder: 'Male / Female' },
    ],
  },
  {
    id: 'composition',
    title: 'Body Composition & Muscle-Fat',
    subtitle: 'Measured values, % of target midpoint, reference range, and status',
    fields: [
      { key: 'weightKg', label: 'Weight (kg)', inputMode: 'decimal', unit: 'kg' },
      { key: 'smm', label: 'SMM (kg)', inputMode: 'decimal', unit: 'kg' },
      { key: 'bodyFatMass', label: 'Body Fat Mass (kg)', inputMode: 'decimal', unit: 'kg' },
      { key: 'pbf', label: 'PBF (%)', inputMode: 'decimal', unit: '%' },
      { key: 'totalBodyWater', label: 'Total Body Water (L)', inputMode: 'decimal', unit: 'L' },
      { key: 'proteinMass', label: 'Protein (kg)', inputMode: 'decimal', unit: 'kg' },
      { key: 'minerals', label: 'Minerals (kg)', inputMode: 'decimal', unit: 'kg' },
      { key: 'fatFreeMass', label: 'Fat Free Mass (kg)', inputMode: 'decimal', unit: 'kg' },
    ],
  },
  {
    id: 'metabolic',
    title: 'Obesity & Metabolic Health',
    subtitle: 'Clinical thresholds and daily calorie output',
    fields: [
      { key: 'inBodyScore', label: 'InBody Score (/100)', inputMode: 'numeric', unit: 'pts' },
      { key: 'bmi', label: 'BMI (kg/m²)', inputMode: 'decimal', unit: '' },
      { key: 'visceralFatLevel', label: 'Visceral Fat Level', inputMode: 'numeric', unit: 'Lvl' },
      { key: 'waistHipRatio', label: 'Waist-Hip Ratio', inputMode: 'decimal', unit: '' },
      { key: 'obesityDegree', label: 'Obesity Degree (%)', inputMode: 'decimal', unit: '%' },
      { key: 'bmr', label: 'BMR (kcal)', inputMode: 'numeric', unit: 'kcal' },
      { key: 'recommendedCalories', label: 'Recommended Intake', inputMode: 'numeric', unit: 'kcal' },
      { key: 'smi', label: 'SMI (kg/m²)', inputMode: 'decimal', unit: 'kg/m²' },
    ],
  },
  {
    id: 'control',
    title: 'Weight & Body Control Targets',
    subtitle: 'Recommended adjustments toward your ideal balance',
    fields: [
      { key: 'targetWeight', label: 'Target Weight (kg)', inputMode: 'decimal', unit: 'kg' },
      { key: 'weightControl', label: 'Weight Control (kg)', inputMode: 'text', signed: true, unit: 'kg', placeholder: 'e.g., -4.9' },
      { key: 'fatControl', label: 'Fat Control (kg)', inputMode: 'text', signed: true, unit: 'kg', placeholder: 'e.g., -6.7' },
      { key: 'muscleControl', label: 'Muscle Control (kg)', inputMode: 'text', signed: true, unit: 'kg', placeholder: 'e.g., +1.8' },
    ],
  },
  {
    id: 'segmentalLean',
    title: 'Segmental Lean Analysis (kg / % / Status)',
    subtitle: 'Muscle mass, evaluation percentage, and Under / Normal / Over status',
    segmental: 'lean',
    fields: [
      { key: 'leanLeftArm', label: 'Left Arm Lean (kg)', shortLabel: 'L-Arm', inputMode: 'decimal', placeholder: '3.16', pctPlaceholder: '96.7' },
      { key: 'leanRightArm', label: 'Right Arm Lean (kg)', shortLabel: 'R-Arm', inputMode: 'decimal', placeholder: '3.19', pctPlaceholder: '97.6' },
      { key: 'leanTrunk', label: 'Trunk Lean (kg)', shortLabel: 'Trunk', inputMode: 'decimal', placeholder: '25.9', pctPlaceholder: '99.4' },
      { key: 'leanLeftLeg', label: 'Left Leg Lean (kg)', shortLabel: 'L-Leg', inputMode: 'decimal', placeholder: '8.29', pctPlaceholder: '91.2' },
      { key: 'leanRightLeg', label: 'Right Leg Lean (kg)', shortLabel: 'R-Leg', inputMode: 'decimal', placeholder: '8.31', pctPlaceholder: '91.5' },
    ],
  },
  {
    id: 'segmentalFat',
    title: 'Segmental Fat Analysis (kg / % / Status)',
    subtitle: 'Fat mass, evaluation percentage, and Under / Normal / Over status',
    segmental: 'fat',
    fields: [
      { key: 'fatLeftArm', label: 'Left Arm Fat (kg)', shortLabel: 'L-Arm', inputMode: 'decimal', placeholder: '0.9', pctPlaceholder: '150.2' },
      { key: 'fatRightArm', label: 'Right Arm Fat (kg)', shortLabel: 'R-Arm', inputMode: 'decimal', placeholder: '0.9', pctPlaceholder: '149.5' },
      { key: 'fatTrunk', label: 'Trunk Fat (kg)', shortLabel: 'Trunk', inputMode: 'decimal', placeholder: '9.3', pctPlaceholder: '218.4' },
      { key: 'fatLeftLeg', label: 'Left Leg Fat (kg)', shortLabel: 'L-Leg', inputMode: 'decimal', placeholder: '2.2', pctPlaceholder: '129.1' },
      { key: 'fatRightLeg', label: 'Right Leg Fat (kg)', shortLabel: 'R-Leg', inputMode: 'decimal', placeholder: '2.2', pctPlaceholder: '129.4' },
    ],
  },
]

function formatSignedValue(val) {
  if (val === undefined || val === null || val === '') return ''
  const num = Number(val)
  if (!Number.isFinite(num)) return String(val)
  if (num > 0) return `+${num}`
  return String(num)
}

function getStatusToneClass(statusText) {
  const s = String(statusText || '').trim().toLowerCase()
  if (!s) return 'pill-blue'
  if (s.includes('under') || s === 'low' || s === 'build' || s === 'gain') return 'pill-blue'
  if (s.includes('slightly') || s === 'elevated' || s === 'improve' || s === 'reduce') return 'pill-orange'
  if (s === 'over' || s === 'high') return 'pill-rose'
  return 'pill-emerald'
}

function inferSegmentalStatus(groupType, pctRaw) {
  const pct = Number(pctRaw)
  if (!Number.isFinite(pct)) return ''
  if (groupType === 'lean') {
    if (pct < 85) return 'Under'
    if (pct <= 115) return 'Normal'
    return 'Over'
  }
  if (pct < 80) return 'Under'
  if (pct <= 160) return 'Normal'
  return 'Over'
}

function parseRangeBounds(rangeStr) {
  if (!rangeStr || typeof rangeStr !== 'string') return null
  const match = rangeStr.match(/(\d+(?:\.\d+)?)\s*[~\-–]\s*(\d+(?:\.\d+)?)/)
  if (!match) return null
  const min = Number(match[1])
  const max = Number(match[2])
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null
  return { min, max }
}

function getMetricInterpretation(key, rawValue, gender, sheetRanges = {}, weightKgRaw = null) {
  const isFemale = String(gender || '').trim().toLowerCase().startsWith('f')
  const num = rawValue !== '' && rawValue !== null && rawValue !== undefined ? Number(rawValue) : NaN
  const hasNum = Number.isFinite(num)
  const weightKg = Number(weightKgRaw)

  const sheetRaw = sheetRanges?.[key]
  const sheetBounds = parseRangeBounds(sheetRaw)

  if (key === 'weightControl' || key === 'fatControl' || key === 'muscleControl') {
    const rangeLabel = key === 'muscleControl' ? 'Target: + gain or 0' : 'Target: ±0 kg'
    if (!hasNum) return { rangeLabel, badge: null }
    if (num === 0) return { rangeLabel, badge: { text: 'On Target', toneClass: 'pill-emerald' } }
    if (key === 'muscleControl') {
      return {
        rangeLabel,
        badge: { text: num > 0 ? 'Build' : 'Maintain', toneClass: num > 0 ? 'pill-blue' : 'pill-emerald' },
      }
    }
    return {
      rangeLabel,
      badge: { text: num < 0 ? 'Reduce' : 'Gain', toneClass: num < 0 ? 'pill-orange' : 'pill-blue' },
    }
  }

  if (key === 'smm') {
    const minPct = isFemale ? 32 : 38
    const maxPct = isFemale ? 42 : 50
    const baseLabel = `Normal: ${minPct}–${maxPct}% of wt`
    if (!hasNum || !Number.isFinite(weightKg) || weightKg <= 0) {
      return { rangeLabel: baseLabel, badge: null }
    }
    const smmPct = ((num / weightKg) * 100).toFixed(1)
    const pctNum = Number(smmPct)
    const badge =
      pctNum < minPct
        ? { text: 'Under', toneClass: 'pill-blue' }
        : pctNum <= maxPct
        ? { text: 'Normal', toneClass: 'pill-emerald' }
        : { text: 'Over', toneClass: 'pill-emerald' }
    return { rangeLabel: `${baseLabel} • ${smmPct}%`, badge }
  }

  const standardMap = {
    pbf: {
      min: isFemale ? 18 : 10,
      max: isFemale ? 28 : 20,
      label: isFemale ? '18–28%' : '10–20%',
    },
    bmi: { min: 18.5, max: 24.9, label: '18.5–24.9' },
    visceralFatLevel: { min: 1, max: 9, label: '1–9 (Normal)' },
    waistHipRatio: {
      min: isFemale ? 0.75 : 0.80,
      max: isFemale ? 0.85 : 0.90,
      label: isFemale ? '0.75–0.85' : '0.80–0.90',
    },
    obesityDegree: { min: 90, max: 110, label: '90–110%' },
    smi: {
      min: isFemale ? 5.7 : 7.0,
      max: null,
      label: isFemale ? '≥ 5.7 kg/m²' : '≥ 7.0 kg/m²',
    },
    inBodyScore: { min: 70, max: 100, label: '70–100+ pts' },
  }

  const bounds = sheetBounds || standardMap[key] || null
  if (!bounds) return { rangeLabel: '', badge: null }

  let rangeLabel = sheetBounds
    ? `Range: ${sheetRaw.replace('~', '–')}`
    : `Normal: ${bounds.label}`

  if (hasNum && sheetBounds && bounds.max > 0) {
    const midpoint = (bounds.min + bounds.max) / 2
    if (midpoint > 0) {
      const pctOfMid = Math.round((num / midpoint) * 100)
      rangeLabel = `${rangeLabel} • ${pctOfMid}%`
    }
  }

  if (!hasNum) return { rangeLabel, badge: null }

  if (key === 'pbf') {
    if (num < bounds.min) return { rangeLabel, badge: { text: 'Under', toneClass: 'pill-blue' } }
    if (num <= bounds.max) return { rangeLabel, badge: { text: 'Normal', toneClass: 'pill-emerald' } }
    if (num <= bounds.max + 5) return { rangeLabel, badge: { text: 'Slightly Over', toneClass: 'pill-orange' } }
    return { rangeLabel, badge: { text: 'Over', toneClass: 'pill-rose' } }
  }

  if (key === 'bmi') {
    if (num < 18.5) return { rangeLabel, badge: { text: 'Under', toneClass: 'pill-blue' } }
    if (num <= 24.9) return { rangeLabel, badge: { text: 'Normal', toneClass: 'pill-emerald' } }
    if (num <= 29.9) return { rangeLabel, badge: { text: 'Slightly Over', toneClass: 'pill-orange' } }
    return { rangeLabel, badge: { text: 'Over', toneClass: 'pill-rose' } }
  }

  if (key === 'visceralFatLevel') {
    if (num <= 9) return { rangeLabel, badge: { text: 'Normal', toneClass: 'pill-emerald' } }
    if (num <= 14) return { rangeLabel, badge: { text: 'Slightly Over', toneClass: 'pill-orange' } }
    return { rangeLabel, badge: { text: 'Over', toneClass: 'pill-rose' } }
  }

  if (key === 'smi') {
    return num >= bounds.min
      ? { rangeLabel, badge: { text: 'Normal', toneClass: 'pill-emerald' } }
      : { rangeLabel, badge: { text: 'Under', toneClass: 'pill-orange' } }
  }

  if (key === 'inBodyScore') {
    if (num >= 80) return { rangeLabel, badge: { text: 'Strong', toneClass: 'pill-emerald' } }
    if (num >= 70) return { rangeLabel, badge: { text: 'Normal', toneClass: 'pill-emerald' } }
    return { rangeLabel, badge: { text: 'Under', toneClass: 'pill-orange' } }
  }

  if (num < bounds.min) return { rangeLabel, badge: { text: 'Under', toneClass: 'pill-blue' } }
  if (bounds.max !== null && num > bounds.max) {
    return { rangeLabel, badge: { text: 'Over', toneClass: 'pill-rose' } }
  }
  return { rangeLabel, badge: { text: 'Normal', toneClass: 'pill-emerald' } }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read the selected image file.'))
    reader.readAsDataURL(file)
  })
}

export default function InBodySection({
  authToken,
  reports,
  onReportSaved,
  onReportDeleted,
  onSyncFromReport,
}) {
  const [previewUrl, setPreviewUrl] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState(null)
  const [segmentalDetails, setSegmentalDetails] = useState({})
  const [meta, setMeta] = useState(null)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setError('')
    setSuccessMsg('')

    if (!authToken) {
      setError('Please sign in first to extract and save your InBody report to the database.')
      return
    }

    try {
      const dataUrl = await readFileAsDataUrl(file)
      setPreviewUrl(dataUrl)
      setExtracting(true)

      const res = await extractInBodyApi(authToken, {
        imageBase64: dataUrl,
        fileName: file.name,
      })

      const extracted = { ...(res.extracted || {}) }
      for (const [key, val] of Object.entries(extracted)) {
        if (val === undefined || val === null) continue
        if (key === 'weightControl' || key === 'fatControl' || key === 'muscleControl') {
          extracted[key] = formatSignedValue(val)
        } else {
          extracted[key] = String(val)
        }
      }

      const rawSeg = res.segmentalDetails || {}
      const formattedSeg = {}
      for (const [k, item] of Object.entries(rawSeg)) {
        if (!item || typeof item !== 'object') continue
        formattedSeg[k] = {
          pct: item.pct !== null && item.pct !== undefined ? String(item.pct) : '',
          status: item.status || '',
        }
      }

      setDraft(extracted)
      setSegmentalDetails(formattedSeg)
      setMeta({
        fieldsCount: res.fieldsCount || 0,
        confidence: res.confidence || 0,
        ranges: res.ranges || {},
      })
    } catch (err) {
      setError(err.message || 'Could not extract data from this image.')
    } finally {
      setExtracting(false)
    }
  }

  const handleFieldChange = (key, rawVal) => {
    setDraft((prev) => ({
      ...prev,
      [key]: rawVal,
    }))
  }

  const handleSegmentalDetailChange = (key, groupType, patch) => {
    setSegmentalDetails((prev) => {
      const current = prev[key] || { pct: '', status: '' }
      const next = { ...current, ...patch }
      if ('pct' in patch && !('status' in patch)) {
        const inferred = inferSegmentalStatus(groupType, patch.pct)
        if (inferred) next.status = inferred
      }
      return { ...prev, [key]: next }
    })
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!draft || !authToken || saving) return

    setError('')
    setSuccessMsg('')
    setSaving(true)
    try {
      const payload = {}
      for (const [key, val] of Object.entries(draft)) {
        if (val === '' || val === null || val === undefined) {
          payload[key] = null
          continue
        }
        if (TEXT_FIELDS.has(key)) {
          payload[key] = String(val).trim()
        } else {
          const parsed = Number(String(val).trim())
          payload[key] = Number.isFinite(parsed) ? parsed : null
        }
      }

      const cleanedSegmentalDetails = {}
      for (const [key, detail] of Object.entries(segmentalDetails)) {
        const kgVal = payload[key] ?? null
        const pctParsed =
          detail?.pct !== '' && detail?.pct !== null && detail?.pct !== undefined
            ? Number(String(detail.pct).trim())
            : null
        const statusVal = detail?.status ? String(detail.status).trim() : null
        if (kgVal !== null || Number.isFinite(pctParsed) || statusVal) {
          cleanedSegmentalDetails[key] = {
            kg: kgVal,
            pct: Number.isFinite(pctParsed) ? pctParsed : null,
            status: statusVal,
          }
        }
      }

      const res = await saveInBodyReportApi(authToken, {
        ...payload,
        rawExtractedJson: {
          draft: payload,
          ranges: meta?.ranges || {},
          segmentalDetails: cleanedSegmentalDetails,
          fieldsCount: meta?.fieldsCount || 0,
          confidence: meta?.confidence || 0,
        },
      })
      onReportSaved(res.report)
      onSyncFromReport(res.report)
      setSuccessMsg('InBody report saved..')
      setDraft(null)
      setSegmentalDetails({})
      setPreviewUrl('')
      setMeta(null)
    } catch (err) {
      setError(err.message || 'Could not save InBody report.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    if (!authToken) return
    setError('')
    try {
      await deleteInBodyReportApi(authToken, id)
      onReportDeleted(id)
    } catch (err) {
      setError(err.message || 'Could not delete report.')
    }
  }

  const sheetRanges = meta?.ranges || {}

  return (
    <div className="inbody-root">
      <div className="card inbody-upload-card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <span className="card-title">
              <FileSpreadsheet size={18} color="var(--orange)" /> Upload InBody Report (Auto-Extract)
            </span>
            <p className="stat-sub" style={{ marginTop: 4 }}>
              Upload a photo of your InBody sheet—our open-source OCR extracts every metric, percentage, reference range, and Under / Normal / Over status.
            </p>
          </div>
          <label className="btn btn-primary" style={{ cursor: extracting ? 'wait' : 'pointer' }}>
            <Upload size={15} /> {extracting ? 'Scanning Image...' : 'Upload InBody Photo'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              disabled={extracting}
              style={{ display: 'none' }}
            />
          </label>
        </div>

        {error && <div className="notice-banner notice-warn">{error}</div>}
        {successMsg && <div className="notice-banner notice-good">{successMsg}</div>}

        {draft && (
          <form onSubmit={handleSave} className="inbody-review-wrap">
            <div className="inbody-review-top">
              {previewUrl && (
                <img src={previewUrl} alt="Uploaded InBody preview" className="inbody-preview-thumb" />
              )}
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  <span className="pill pill-emerald">
                    <Sparkles size={12} /> Extracted {meta?.fieldsCount || 0} fields
                  </span>
                  {meta?.confidence > 0 && (
                    <span className="pill pill-blue">
                      OCR confidence {Math.round(meta.confidence * 100)}%
                    </span>
                  )}
                </div>
                <p className="stat-sub">
                  All fields below are direct-entry inputs with evaluation percentages and Under / Normal / Over status badges.
                </p>

                <div className="inbody-highlights">
                  {[
                    { key: 'weightKg', label: 'Weight', suffix: ' kg' },
                    { key: 'smm', label: 'SMM', suffix: ' kg' },
                    { key: 'pbf', label: 'PBF', suffix: '%' },
                    { key: 'bmi', label: 'BMI', suffix: '' },
                  ].map((item) => {
                    const info = getMetricInterpretation(
                      item.key,
                      draft[item.key],
                      draft.gender,
                      sheetRanges,
                      draft.weightKg,
                    )
                    return (
                      <div key={item.key} className="inbody-highlight-chip">
                        <span className="inbody-highlight-label">{item.label}</span>
                        <div className="inbody-highlight-val-row">
                          <strong>
                            {draft[item.key] !== '' && draft[item.key] != null
                              ? `${draft[item.key]}${item.suffix}`
                              : '—'}
                          </strong>
                          {info.badge && (
                            <span className={`pill pill-xs ${info.badge.toneClass}`}>{info.badge.text}</span>
                          )}
                        </div>
                        {info.rangeLabel && <span className="inbody-range-caption">{info.rangeLabel}</span>}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="inbody-groups-stack">
              {FIELD_GROUPS.map((group) => (
                <div key={group.id} className="inbody-group-card">
                  <div className="inbody-group-head">
                    <h4>{group.title}</h4>
                    <span>{group.subtitle}</span>
                  </div>

                  <div className="inbody-fields-grid">
                    {group.fields.map((field) => {
                      if (group.segmental) {
                        const segDetail = segmentalDetails[field.key] || { pct: '', status: '' }
                        const segStatus =
                          segDetail.status || inferSegmentalStatus(group.segmental, segDetail.pct)
                        return (
                          <div key={field.key} className="inbody-field-card">
                            <div className="inbody-field-top">
                              <span className="inbody-field-label">{field.label}</span>
                              {segStatus && (
                                <span className={`pill pill-xs ${getStatusToneClass(segStatus)}`}>
                                  {segStatus}
                                </span>
                              )}
                            </div>
                            <input
                              className="input inbody-clean-input"
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              placeholder={field.placeholder || '—'}
                              value={draft[field.key] ?? ''}
                              onChange={(e) => handleFieldChange(field.key, e.target.value)}
                            />
                            <div className="inbody-seg-subrow">
                              <div className="inbody-seg-pct-wrap">
                                <input
                                  className="input inbody-seg-mini-input"
                                  type="text"
                                  inputMode="decimal"
                                  autoComplete="off"
                                  placeholder={field.pctPlaceholder || '%'}
                                  value={segDetail.pct ?? ''}
                                  onChange={(e) =>
                                    handleSegmentalDetailChange(field.key, group.segmental, {
                                      pct: e.target.value,
                                    })
                                  }
                                />
                                <span className="inbody-seg-pct-suffix">%</span>
                              </div>
                              <select
                                className="input inbody-seg-status-select"
                                value={segStatus}
                                onChange={(e) =>
                                  handleSegmentalDetailChange(field.key, group.segmental, {
                                    status: e.target.value,
                                  })
                                }
                              >
                                <option value="">Status</option>
                                {SEGMENTAL_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        )
                      }

                      const interp = getMetricInterpretation(
                        field.key,
                        draft[field.key],
                        draft.gender,
                        sheetRanges,
                        draft.weightKg,
                      )
                      return (
                        <label key={field.key} className="inbody-field-card">
                          <div className="inbody-field-top">
                            <span className="inbody-field-label">{field.label}</span>
                            {interp.badge && (
                              <span className={`pill pill-xs ${interp.badge.toneClass}`}>
                                {interp.badge.text}
                              </span>
                            )}
                          </div>
                          <input
                            className="input inbody-clean-input"
                            type="text"
                            inputMode={field.inputMode}
                            autoComplete="off"
                            placeholder={field.placeholder || '—'}
                            value={draft[field.key] ?? ''}
                            onChange={(e) => handleFieldChange(field.key, e.target.value)}
                          />
                          {interp.rangeLabel && (
                            <span className="inbody-range-caption">{interp.rangeLabel}</span>
                          )}
                        </label>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="modal-actions" style={{ marginTop: 18 }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setDraft(null)
                  setSegmentalDetails({})
                  setPreviewUrl('')
                  setMeta(null)
                }}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Check size={15} /> {saving ? 'Saving to DB...' : 'Save InBody Report'}
              </button>
            </div>
          </form>
        )}
      </div>

      {reports.length > 0 && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Saved InBody Scan History ({reports.length})</span>
            <span className="stat-sub">Stored in PostgreSQL (`inbody_reports`) for trend &amp; AI analysis</span>
          </div>

          <div className="inbody-history-list">
            {reports.map((rep) => {
              const repRanges = rep.rawExtractedJson?.ranges || {}
              const repSeg = rep.rawExtractedJson?.segmentalDetails || {}
              const historyMetrics = [
                { key: 'weightKg', label: 'Weight', val: rep.weightKg, unit: ' kg' },
                { key: 'smm', label: 'SMM', val: rep.smm, unit: ' kg' },
                { key: 'pbf', label: 'PBF', val: rep.pbf, unit: '%' },
                { key: 'bmi', label: 'BMI', val: rep.bmi, unit: '' },
                { key: 'bodyFatMass', label: 'Body Fat', val: rep.bodyFatMass, unit: ' kg' },
                { key: 'totalBodyWater', label: 'Body Water', val: rep.totalBodyWater, unit: ' L' },
                { key: 'proteinMass', label: 'Protein', val: rep.proteinMass, unit: ' kg' },
                { key: 'minerals', label: 'Minerals', val: rep.minerals, unit: ' kg' },
                { key: 'visceralFatLevel', label: 'Visceral Fat', val: rep.visceralFatLevel, unit: '' },
                { key: 'waistHipRatio', label: 'Waist-Hip', val: rep.waistHipRatio, unit: '' },
                { key: 'fatFreeMass', label: 'Fat Free Mass', val: rep.fatFreeMass, unit: ' kg' },
                { key: 'bmr', label: 'BMR', val: rep.bmr, unit: ' kcal' },
              ].filter((m) => m.val !== null && m.val !== undefined)

              const renderSegRow = (title, groupType, keys) => {
                const items = keys
                  .map((k) => {
                    const kgVal = rep[k.key] ?? repSeg[k.key]?.kg
                    const pctVal = repSeg[k.key]?.pct
                    const statusVal =
                      repSeg[k.key]?.status || inferSegmentalStatus(groupType, pctVal)
                    if (kgVal == null && pctVal == null && !statusVal) return null
                    return { ...k, kgVal, pctVal, statusVal }
                  })
                  .filter(Boolean)

                if (items.length === 0) return null
                return (
                  <div className="inbody-seg-history-row">
                    <span className="inbody-seg-history-title">{title}</span>
                    <div className="inbody-seg-chips">
                      {items.map((item) => (
                        <span key={item.key} className="inbody-seg-chip">
                          <strong>{item.shortLabel}:</strong>{' '}
                          {item.kgVal != null ? `${item.kgVal}kg` : '—'}
                          {item.pctVal != null ? ` (${item.pctVal}%)` : ''}
                          {item.statusVal && (
                            <span className={`pill pill-xs ${getStatusToneClass(item.statusVal)}`}>
                              {item.statusVal}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              }

              return (
                <div key={rep.id} className="inbody-history-card">
                  <div className="inbody-history-top">
                    <div className="inbody-history-title-wrap">
                      <span className="item-title">
                        {rep.testDate || new Date(rep.createdAt).toLocaleDateString()}
                      </span>
                      {rep.deviceModel && <span className="pill pill-blue">{rep.deviceModel}</span>}
                      {rep.inBodyScore != null && (
                        <span className="pill pill-orange">Score {rep.inBodyScore}/100</span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                        onClick={() => onSyncFromReport(rep)}
                      >
                        Sync to BMI
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => handleDelete(rep.id)}
                        aria-label="Delete InBody report"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="inbody-history-grid">
                    {historyMetrics.map((m) => {
                      const interp = getMetricInterpretation(
                        m.key,
                        m.val,
                        rep.gender,
                        repRanges,
                        rep.weightKg,
                      )
                      return (
                        <div key={m.key} className="inbody-history-tile">
                          <div className="inbody-field-top">
                            <span className="inbody-history-label">{m.label}</span>
                            {interp.badge && (
                              <span className={`pill pill-xs ${interp.badge.toneClass}`}>
                                {interp.badge.text}
                              </span>
                            )}
                          </div>
                          <div className="inbody-history-val">
                            {m.val}
                            {m.unit}
                          </div>
                          {interp.rangeLabel && (
                            <div className="inbody-range-caption">{interp.rangeLabel}</div>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {renderSegRow('Segmental Lean', 'lean', FIELD_GROUPS[4].fields)}
                  {renderSegRow('Segmental Fat', 'fat', FIELD_GROUPS[5].fields)}

                  {(rep.targetWeight != null ||
                    rep.weightControl != null ||
                    rep.fatControl != null ||
                    rep.muscleControl != null ||
                    rep.recommendedCalories != null) && (
                    <div className="inbody-history-footer">
                      {rep.targetWeight != null && (
                        <span>
                          Target Weight: <strong>{rep.targetWeight} kg</strong>
                        </span>
                      )}
                      {rep.weightControl != null && (
                        <span>
                          Weight Ctrl: <strong>{formatSignedValue(rep.weightControl)} kg</strong>
                        </span>
                      )}
                      {rep.fatControl != null && (
                        <span>
                          Fat Ctrl: <strong>{formatSignedValue(rep.fatControl)} kg</strong>
                        </span>
                      )}
                      {rep.muscleControl != null && (
                        <span>
                          Muscle Ctrl: <strong>{formatSignedValue(rep.muscleControl)} kg</strong>
                        </span>
                      )}
                      {rep.recommendedCalories != null && (
                        <span>
                          Rec Intake: <strong>{rep.recommendedCalories} kcal</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
