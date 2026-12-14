import { useState } from 'react'
import { Flame, Plus, Trash2, Utensils, Droplets, SlidersHorizontal, Sparkles, Pizza } from 'lucide-react'
import { MEAL_CATEGORIES } from '../data/initialData'
import { MAX_CHEAT_DAYS_PER_WEEK, calculateStreakStats } from '../utils/streakAndDelta'

const QUICK_RECOMMENDATIONS = [
  {
    name: '200g Greek Yogurt + 1 Scoop Whey',
    category: 'Snacks',
    calories: 250,
    protein: 38,
    carbs: 10,
    fat: 5,
    reason: 'Fast, light protein boost with minimal fat.',
  },
  {
    name: '4 Egg Whites, 2 Whole Eggs & Toast',
    category: 'Breakfast',
    calories: 360,
    protein: 32,
    carbs: 28,
    fat: 12,
    reason: 'Balanced whole-food meal to close your protein gap.',
  },
  {
    name: '150g Grilled Chicken / Paneer Salad Bowl',
    category: 'Dinner',
    calories: 410,
    protein: 42,
    carbs: 24,
    fat: 14,
    reason: 'High-satiety dinner that stays friendly on calories.',
  },
]

export default function DietPanel({
  meals,
  goals,
  waterGlasses,
  onAddMeal,
  onDeleteMeal,
  onUpdateGoals,
  onToggleWater,
  aiDietPlan,
  onApplyAiDietPlan,
  onOpenAiGenerator,
  streakMap = {},
  onSetStreakDay,
  streakNotice = '',
}) {
  const [mealName, setMealName] = useState('')
  const [category, setCategory] = useState('Breakfast')
  const [calories, setCalories] = useState('')
  const [protein, setProtein] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fat, setFat] = useState('')
  const [editingGoals, setEditingGoals] = useState(false)
  const [justLoggedMeal, setJustLoggedMeal] = useState(false)

  const totals = meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + Number(meal.calories || 0),
      protein: acc.protein + Number(meal.protein || 0),
      carbs: acc.carbs + Number(meal.carbs || 0),
      fat: acc.fat + Number(meal.fat || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  )

  const proteinLeft = Math.max(0, goals.protein - totals.protein)
  const exceededCalories = totals.calories > goals.calories
  const streakStats = calculateStreakStats(streakMap)

  const nextRecommendation =
    proteinLeft >= 35
      ? QUICK_RECOMMENDATIONS[0]
      : proteinLeft > 0
      ? QUICK_RECOMMENDATIONS[1]
      : QUICK_RECOMMENDATIONS[2]

  const handleAddMeal = (e) => {
    e.preventDefault()
    if (!mealName.trim()) return
    onAddMeal({
      id: `meal-${Date.now()}`,
      name: mealName.trim(),
      category,
      calories: Number(calories) || 0,
      protein: Number(protein) || 0,
      carbs: Number(carbs) || 0,
      fat: Number(fat) || 0,
    })
    setMealName('')
    setCalories('')
    setProtein('')
    setCarbs('')
    setFat('')
    setJustLoggedMeal(true)
  }

  const handleQuickAddRecommendation = () => {
    onAddMeal({
      id: `meal-${Date.now()}`,
      name: nextRecommendation.name,
      category: nextRecommendation.category,
      calories: nextRecommendation.calories,
      protein: nextRecommendation.protein,
      carbs: nextRecommendation.carbs,
      fat: nextRecommendation.fat,
    })
    setJustLoggedMeal(true)
  }

  return (
    <div>
      {streakNotice && <div className="notice-banner notice-warn">{streakNotice}</div>}

      {exceededCalories && (
        <div
          className="notice-banner notice-warn"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}
        >
          <span>
            {streakStats.todayStatus === 'cheat'
              ? 'Planned Cheat Day active — your consistency streak is protected!'
              : "You've gone over today's target. Mark as a planned Cheat Day to keep your streak alive."}
          </span>
          {onSetStreakDay && (
            <button
              type="button"
              className={`btn ${streakStats.todayStatus === 'cheat' ? 'btn-blue' : 'btn-ghost'}`}
              style={{ padding: '5px 12px', fontSize: '0.78rem' }}
              onClick={() => onSetStreakDay(streakStats.todayKey, 'cheat')}
            >
              <Pizza size={14} />{' '}
              {streakStats.todayStatus === 'cheat'
                ? 'Cheat Day Protected'
                : `Mark Cheat Day (${streakStats.cheatDaysUsedThisWeek}/${MAX_CHEAT_DAYS_PER_WEEK})`}
            </button>
          )}
        </div>
      )}

      {justLoggedMeal && !exceededCalories && (
        <div className="notice-banner notice-good">
          Good. That&apos;s one meal sorted.
        </div>
      )}

      <div className="ai-quick-banner">
        <div className="ai-quick-banner-text">
          <Sparkles size={16} color="var(--emerald)" />
          <span>
            {aiDietPlan
              ? `AI Diet ready: ${aiDietPlan.dailyTargets?.calories || 0} kcal • ${aiDietPlan.dailyTargets?.protein || 0}g protein (${aiDietPlan.meals?.length || 0} meals)`
              : 'Generate an AI daily diet & workout plan calibrated to your BMI Report & InBody scan.'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {aiDietPlan && onApplyAiDietPlan && (
            <button
              type="button"
              className="btn btn-blue"
              style={{ padding: '7px 14px', fontSize: '0.8rem' }}
              onClick={() => onApplyAiDietPlan(aiDietPlan)}
            >
              Apply AI Targets &amp; Meals
            </button>
          )}
          {onOpenAiGenerator && (
            <button
              type="button"
              className={`btn ${aiDietPlan ? 'btn-ghost' : 'btn-primary'}`}
              style={{ padding: '7px 14px', fontSize: '0.8rem' }}
              onClick={onOpenAiGenerator}
            >
              <Sparkles size={14} /> {aiDietPlan ? 'Regenerate in BMI' : 'Build AI Workout & Diet'}
            </button>
          )}
        </div>
      </div>

      <div className="macro-row">
        <div className="macro-box">
          <div className="stat-sub">Fuel you&apos;ve put in today</div>
          <div className="stat-value" style={{ fontSize: '1.45rem', color: 'var(--orange)' }}>
            {totals.calories}{' '}
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>/ {goals.calories} kcal</span>
          </div>
        </div>
        <div className="macro-box">
          <div className="stat-sub">
            {proteinLeft > 0 ? "You're still short on protein" : 'Protein goal covered'}
          </div>
          <div className="stat-value" style={{ fontSize: '1.45rem', color: 'var(--emerald)' }}>
            {totals.protein}g{' '}
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {proteinLeft > 0 ? `(${proteinLeft}g left)` : `/ ${goals.protein}g`}
            </span>
          </div>
        </div>
        <div className="macro-box">
          <div className="stat-sub">Carbs logged</div>
          <div className="stat-value" style={{ fontSize: '1.45rem', color: 'var(--blue-bright)' }}>
            {totals.carbs}g{' '}
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>/ {goals.carbs}g</span>
          </div>
        </div>
        <div className="macro-box">
          <div className="stat-sub">Healthy fats</div>
          <div className="stat-value" style={{ fontSize: '1.45rem', color: 'var(--text)' }}>
            {totals.fat}g{' '}
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>/ {goals.fat}g</span>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <Utensils size={18} color="var(--orange)" /> Meals sorted today
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setEditingGoals((prev) => !prev)}
            >
              <SlidersHorizontal size={15} /> {editingGoals ? 'Hide Targets' : 'Edit Targets'}
            </button>
          </div>

          {editingGoals && (
            <div className="macro-box" style={{ marginBottom: 16 }}>
              <strong style={{ fontSize: '0.88rem' }}>Daily Nutrition Targets</strong>
              <div className="form-grid">
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Calories (kcal)
                  <input
                    className="input"
                    type="number"
                    value={goals.calories}
                    onChange={(e) => onUpdateGoals({ ...goals, calories: Number(e.target.value) || 0 })}
                  />
                </label>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Protein (g)
                  <input
                    className="input"
                    type="number"
                    value={goals.protein}
                    onChange={(e) => onUpdateGoals({ ...goals, protein: Number(e.target.value) || 0 })}
                  />
                </label>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Carbs (g)
                  <input
                    className="input"
                    type="number"
                    value={goals.carbs}
                    onChange={(e) => onUpdateGoals({ ...goals, carbs: Number(e.target.value) || 0 })}
                  />
                </label>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Fat (g)
                  <input
                    className="input"
                    type="number"
                    value={goals.fat}
                    onChange={(e) => onUpdateGoals({ ...goals, fat: Number(e.target.value) || 0 })}
                  />
                </label>
              </div>
            </div>
          )}

          {meals.length === 0 ? (
            <div className="empty-state">Nothing logged yet today. Start with your first meal.</div>
          ) : (
            <div className="list-stack">
              {meals.map((meal) => (
                <div key={meal.id} className="item-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="item-title">{meal.name}</div>
                    <div className="item-meta">
                      <span className="pill pill-orange">{meal.category}</span>
                      <span>
                        <Flame size={12} style={{ verticalAlign: 'text-bottom' }} /> {meal.calories} kcal
                      </span>
                      <span>• P: {meal.protein}g</span>
                      <span>• C: {meal.carbs}g</span>
                      <span>• F: {meal.fat}g</span>
                      <span className="pill pill-emerald">Meal sorted</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => onDeleteMeal(meal.id)}
                    aria-label={`Delete ${meal.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <span className="card-title">
                <Sparkles size={17} color="var(--orange)" /> Here&apos;s what I&apos;d eat next
              </span>
              <span className="pill pill-blue">{nextRecommendation.protein}g protein</span>
            </div>
            <div className="item-title" style={{ marginBottom: 4 }}>
              {nextRecommendation.name}
            </div>
            <p className="stat-sub" style={{ marginBottom: 12 }}>
              {nextRecommendation.reason} ({nextRecommendation.calories} kcal • P:{nextRecommendation.protein}g • C:
              {nextRecommendation.carbs}g • F:{nextRecommendation.fat}g)
            </p>
            <button type="button" className="btn btn-blue" onClick={handleQuickAddRecommendation}>
              <Plus size={15} /> Log this meal
            </button>
          </div>

          <div className="card">
            <div className="card-header">
              <span className="card-title">Log a meal or snack</span>
            </div>
            <form onSubmit={handleAddMeal}>
              <div className="form-grid">
                <input
                  className="input"
                  style={{ gridColumn: '1 / -1' }}
                  type="text"
                  placeholder="Food or meal name (e.g., Paneer & Roti)"
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  required
                />
                <select
                  className="input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {MEAL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  type="number"
                  min="0"
                  placeholder="Calories (kcal)"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  required
                />
                <input
                  className="input"
                  type="number"
                  min="0"
                  placeholder="Protein (g)"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                />
                <input
                  className="input"
                  type="number"
                  min="0"
                  placeholder="Carbs (g)"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                />
                <input
                  className="input"
                  type="number"
                  min="0"
                  placeholder="Fat (g)"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" style={{ marginTop: 14, width: '100%' }}>
                <Plus size={16} /> Add to Today&apos;s Fuel
              </button>
            </form>
          </div>

          <div className="card">
            <div className="card-header">
              <span className="card-title">
                <Droplets size={18} color="var(--blue-bright)" /> Hydration
              </span>
              <span className="pill pill-blue">
                {waterGlasses}/{goals.waterGoal} glasses ({(waterGlasses * 0.25).toFixed(2)} L)
              </span>
            </div>
            <div className="water-cups">
              {Array.from({ length: goals.waterGoal }).map((_, idx) => {
                const filled = idx < waterGlasses
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`water-cup ${filled ? 'filled' : ''}`}
                    onClick={() => onToggleWater(idx + 1)}
                  >
                    <Droplets size={16} />
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
