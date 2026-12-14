export const MAX_CHEAT_DAYS_PER_WEEK = 2

export function getLocalDateKey(offsetDays = 0) {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + offsetDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function getLast7DayWindow(streakMap = {}) {
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const days = []
  for (let offset = -6; offset <= 0; offset += 1) {
    const d = new Date()
    d.setHours(12, 0, 0, 0)
    d.setDate(d.getDate() + offset)
    const dateKey = getLocalDateKey(offset)
    days.push({
      dateKey,
      shortLabel: offset === 0 ? 'Today' : labels[d.getDay()],
      dayNum: d.getDate(),
      isToday: offset === 0,
      status: streakMap[dateKey] || 'pending',
    })
  }
  return days
}

export function countRecentCheatDays(streakMap = {}) {
  let count = 0
  for (let offset = -6; offset <= 0; offset += 1) {
    const key = getLocalDateKey(offset)
    if (streakMap[key] === 'cheat') count += 1
  }
  return count
}

export function calculateStreakStats(streakMap = {}) {
  const todayKey = getLocalDateKey(0)
  const todayStatus = streakMap[todayKey] || 'pending'

  let offset = todayStatus === 'pending' ? -1 : 0
  let streakDays = 0
  let completedDaysInStreak = 0
  let cheatDaysInStreak = 0

  for (let guard = 0; guard < 365; guard += 1) {
    const status = streakMap[getLocalDateKey(offset)]
    if (status === 'completed') {
      streakDays += 1
      completedDaysInStreak += 1
      offset -= 1
    } else if (status === 'cheat') {
      streakDays += 1
      cheatDaysInStreak += 1
      offset -= 1
    } else {
      break
    }
  }

  const cheatDaysUsedThisWeek = countRecentCheatDays(streakMap)
  const cheatDaysRemaining = Math.max(0, MAX_CHEAT_DAYS_PER_WEEK - cheatDaysUsedThisWeek)

  return {
    todayKey,
    todayStatus,
    streakDays,
    completedDaysInStreak,
    cheatDaysInStreak,
    cheatDaysUsedThisWeek,
    cheatDaysRemaining,
  }
}

export function computeScanDelta(latestReport, previousReport) {
  if (!latestReport || !previousReport) return null

  const specs = [
    { key: 'weightKg', label: 'Weight', unit: ' kg', decimals: 1, goodWhen: 'target' },
    { key: 'smm', label: 'SMM (Muscle)', unit: ' kg', decimals: 1, goodWhen: 'up' },
    { key: 'pbf', label: 'PBF (%)', unit: '%', decimals: 1, goodWhen: 'down' },
    { key: 'bodyFatMass', label: 'Body Fat Mass', unit: ' kg', decimals: 1, goodWhen: 'down' },
    { key: 'bmi', label: 'BMI', unit: '', decimals: 1, goodWhen: 'bmi' },
    { key: 'visceralFatLevel', label: 'Visceral Fat', unit: ' Lvl', decimals: 0, goodWhen: 'down' },
    { key: 'inBodyScore', label: 'InBody Score', unit: ' pts', decimals: 0, goodWhen: 'up' },
  ]

  const targetWt = Number(latestReport.targetWeight ?? previousReport.targetWeight)
  const items = []

  for (const spec of specs) {
    const curr = Number(latestReport[spec.key])
    const prev = Number(previousReport[spec.key])
    if (!Number.isFinite(curr) || !Number.isFinite(prev)) continue

    const diff = Number((curr - prev).toFixed(spec.decimals))
    const formattedDiff = diff > 0 ? `+${diff}` : String(diff)

    let direction = 'neutral'
    if (diff !== 0) {
      if (spec.goodWhen === 'up') {
        direction = diff > 0 ? 'positive' : 'negative'
      } else if (spec.goodWhen === 'down') {
        direction = diff < 0 ? 'positive' : 'negative'
      } else if (spec.goodWhen === 'target') {
        if (Number.isFinite(targetWt) && targetWt > 0) {
          direction = Math.abs(curr - targetWt) < Math.abs(prev - targetWt) ? 'positive' : 'negative'
        } else {
          direction = 'neutral'
        }
      } else if (spec.goodWhen === 'bmi') {
        // Healthy BMI window 18.5 - 24.9
        const dist = (v) => (v < 18.5 ? 18.5 - v : v > 24.9 ? v - 24.9 : 0)
        if (dist(curr) !== dist(prev)) {
          direction = dist(curr) < dist(prev) ? 'positive' : 'negative'
        }
      }
    }

    items.push({
      key: spec.key,
      label: spec.label,
      unit: spec.unit,
      prev,
      curr,
      diff,
      formattedDiff,
      direction,
    })
  }

  if (items.length === 0) return null

  return {
    previousDate:
      previousReport.testDate || new Date(previousReport.createdAt).toLocaleDateString(),
    latestDate:
      latestReport.testDate || new Date(latestReport.createdAt).toLocaleDateString(),
    items,
  }
}
