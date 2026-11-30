export const COACHES = [
  {
    id: 'strict',
    name: 'The Strict Coach',
    recommended: true,
    avatar: '/coaches/strict.jpg',
    quote: '"You said you wanted results. Your actions need to match your goals."',
    traits: 'Direct, disciplined, challenging and accountable.',
  },
  {
    id: 'supportive',
    name: 'The Supportive Coach',
    recommended: false,
    avatar: '/coaches/supportive.jpg',
    quote: '"You\'ve had a tough week. That\'s okay. Let\'s get one good session done today."',
    traits: 'Encouraging, patient and motivating.',
  },
  {
    id: 'science',
    name: 'The Science Coach',
    recommended: false,
    avatar: '/coaches/science.jpg',
    quote: '"Your training volume has increased. Let\'s evaluate recovery before adding more sets."',
    traits: 'Analytical, evidence-oriented and data-driven.',
  },
]

export function getCoachBriefing(coachId, { pendingExercises, totalExercises, proteinLeft, calorieDiff }) {
  if (totalExercises > 0 && pendingExercises === 0 && proteinLeft <= 0 && calorieDiff >= 0) {
    if (coachId === 'strict') {
      return "That's another promise kept. Rest up and show up the same way tomorrow."
    }
    if (coachId === 'supportive') {
      return "You showed up for both your training and meals today. Be proud of that consistency."
    }
    return 'Session volume completed and protein target met within caloric budget. Recovery window is optimal.'
  }

  if (calorieDiff < 0) {
    if (coachId === 'strict') {
      return "You've gone over today's target. Let's review what happened and tighten tomorrow."
    }
    if (coachId === 'supportive') {
      return "You've gone over today's target. One high day doesn't erase your work—reset at your next meal."
    }
    return `Caloric surplus of ${Math.abs(calorieDiff)} kcal detected. Maintain training intensity and normalize tomorrow's intake.`
  }

  if (pendingExercises > 0) {
    if (coachId === 'strict') {
      return `${pendingExercises} exercise${pendingExercises === 1 ? '' : 's'} still waiting on your plan. Put the phone down and get under the bar.`
    }
    if (coachId === 'supportive') {
      return `Take it one set at a time—${pendingExercises} movement${pendingExercises === 1 ? '' : 's'} left to wrap up today's session.`
    }
    return `${pendingExercises} of ${totalExercises} prescribed exercises remain. Keep rest intervals between 60–90 seconds.`
  }

  if (proteinLeft > 0) {
    if (coachId === 'strict') {
      return `You're still short on protein by ${proteinLeft}g. Don't leave recovery on the table.`
    }
    if (coachId === 'supportive') {
      return `You're ${proteinLeft}g short on protein—grab a quick shake or Greek yogurt to finish strong.`
    }
    return `Protein deficit of ${proteinLeft}g remaining. Add ~${Math.min(40, proteinLeft)}g bioavailable protein to support MPS.`
  }

  return 'Rest day. Recovery is part of the plan.'
}
