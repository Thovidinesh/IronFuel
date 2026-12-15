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

function formatLocalKey(dateObj) {
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const STREAK_MILESTONES = [
  { days: 3, label: '3d Spark', reward: 'Momentum Ignited', isCheatReward: false },
  { days: 7, label: '7d Streak', reward: 'Cheat Meal #1', isCheatReward: true },
  { days: 14, label: '14d Streak', reward: 'Cheat Meal #2', isCheatReward: true },
  { days: 21, label: '21d Habit', reward: 'Core Discipline', isCheatReward: false },
  { days: 30, label: '30d Shield', reward: 'Cheat Feast #3', isCheatReward: true },
  { days: 60, label: '60d Elite', reward: 'Elite Feast #4', isCheatReward: true },
]

function computeStreakRunMap(streakMap = {}) {
  const activeDates = Object.keys(streakMap)
    .filter((k) => streakMap[k] === 'completed' || streakMap[k] === 'cheat')
    .sort()

  const runByDate = {}
  let run = 0
  let prevTs = null

  for (const key of activeDates) {
    const [y, m, d] = key.split('-').map(Number)
    const ts = new Date(y, m - 1, d, 12, 0, 0).getTime()
    if (prevTs !== null && Math.round((ts - prevTs) / 86400000) === 1) {
      run += 1
    } else {
      run = 1
    }
    runByDate[key] = run
    prevTs = ts
  }

  return { activeDates, runByDate }
}

export function buildLeetCodeHeatmap(streakMap = {}, weeksCount = 18) {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const milestoneByDay = STREAK_MILESTONES.reduce((acc, m) => {
    acc[m.days] = m
    return acc
  }, {})
  const { runByDate } = computeStreakRunMap(streakMap)

  const today = new Date()
  today.setHours(12, 0, 0, 0)
  const todayKey = formatLocalKey(today)

  // Day index with Monday = 0 .. Sunday = 6
  const jsDay = today.getDay()
  const mondayOffset = jsDay === 0 ? 6 : jsDay - 1
  const currentWeekMonday = new Date(today)
  currentWeekMonday.setDate(today.getDate() - mondayOffset)

  const startMonday = new Date(currentWeekMonday)
  startMonday.setDate(currentWeekMonday.getDate() - (weeksCount - 1) * 7)

  const weeks = []
  let prevMonth = -1

  for (let w = 0; w < weeksCount; w += 1) {
    const weekStart = new Date(startMonday)
    weekStart.setDate(startMonday.getDate() + w * 7)

    const nextWeekStart = new Date(startMonday)
    nextWeekStart.setDate(startMonday.getDate() + (w + 1) * 7)

    const month = weekStart.getMonth()
    const isMonthStart = w > 0 && month !== prevMonth
    // Avoid overlapping labels when week 0 only has a few days before month 1 starts
    const hidePartialFirstMonth = w === 0 && nextWeekStart.getMonth() !== month
    const monthLabel = !hidePartialFirstMonth && month !== prevMonth ? monthNames[month] : ''
    prevMonth = month

    const days = []
    for (let d = 0; d < 7; d += 1) {
      const cellDate = new Date(weekStart)
      cellDate.setDate(weekStart.getDate() + d)
      const dateKey = formatLocalKey(cellDate)
      const isToday = dateKey === todayKey
      const isFuture = cellDate > today
      const status = isFuture ? 'future' : streakMap[dateKey] || 'pending'
      const streakDayNum = isFuture ? 0 : runByDate[dateKey] || 0
      const milestone = streakDayNum > 0 ? milestoneByDay[streakDayNum] || null : null

      days.push({
        dateKey,
        displayDate: cellDate.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        isToday,
        isFuture,
        status,
        streakDayNum,
        milestone,
      })
    }

    weeks.push({ weekIndex: w, monthLabel, isMonthStart, days })
  }

  return weeks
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

  // Compute max streak & total active days across all recorded dates
  const { activeDates, runByDate } = computeStreakRunMap(streakMap)
  let maxStreak = streakDays
  for (const key of activeDates) {
    if (runByDate[key] > maxStreak) {
      maxStreak = runByDate[key]
    }
  }

  const cheatDaysUsedThisWeek = countRecentCheatDays(streakMap)
  const cheatDaysRemaining = Math.max(0, MAX_CHEAT_DAYS_PER_WEEK - cheatDaysUsedThisWeek)

  const milestones = STREAK_MILESTONES.map((m) => ({
    ...m,
    unlocked: streakDays >= m.days,
    achievedEver: maxStreak >= m.days,
  }))

  const earnedCheatMeals = milestones.filter((m) => m.unlocked && m.isCheatReward).length
  const nextMilestone = milestones.find((m) => !m.unlocked) || null
  const prevMilestoneDays = milestones.reduce(
    (prev, m) => (m.unlocked && m.days > prev ? m.days : prev),
    0
  )
  const progressToNextPct = nextMilestone
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((streakDays - prevMilestoneDays) / Math.max(1, nextMilestone.days - prevMilestoneDays)) * 100
          )
        )
      )
    : 100

  return {
    todayKey,
    todayStatus,
    streakDays,
    maxStreak,
    totalActiveDays: activeDates.length,
    completedDaysInStreak,
    cheatDaysInStreak,
    cheatDaysUsedThisWeek,
    cheatDaysRemaining,
    milestones,
    earnedCheatMeals,
    nextMilestone,
    progressToNextPct,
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
