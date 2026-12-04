const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const env = require('../config/env')
const { prisma } = require('../config/prisma')

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const ALLOWED_WORKOUT_PLACES = ['Going to Gym', 'Home Workout']

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  goal: true,
  workoutPlace: true,
  calorieGoal: true,
  proteinGoal: true,
  carbsGoal: true,
  fatGoal: true,
  createdAt: true,
}

function signAuthToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email, name: user.name },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  )
}

async function register(req, res, next) {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    const goal = typeof req.body?.goal === 'string' && req.body.goal.trim()
      ? req.body.goal.trim()
      : 'Lean Strength'
    const rawPlace = typeof req.body?.workoutPlace === 'string' ? req.body.workoutPlace.trim() : ''
    const workoutPlace = ALLOWED_WORKOUT_PLACES.includes(rawPlace) ? rawPlace : 'Going to Gym'

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' })
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' })
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' })
    }

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } })
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' })
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const user = await prisma.user.create({
      data: { name, email, passwordHash, goal, workoutPlace },
      select: SAFE_USER_SELECT,
    })

    const token = signAuthToken(user)
    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user,
    })
  } catch (err) {
    return next(err)
  }
}

async function login(req, res, next) {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required.' })
    }

    const userRecord = await prisma.user.findUnique({ where: { email } })
    if (!userRecord) {
      return res.status(404).json({
        error: 'User not found. Please register to create an account.',
        code: 'USER_NOT_FOUND',
      })
    }

    const isPasswordValid = await bcrypt.compare(password, userRecord.passwordHash)
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Incorrect password. Please try again.' })
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      goal: userRecord.goal,
      workoutPlace: userRecord.workoutPlace,
      calorieGoal: userRecord.calorieGoal,
      proteinGoal: userRecord.proteinGoal,
      carbsGoal: userRecord.carbsGoal,
      fatGoal: userRecord.fatGoal,
      createdAt: userRecord.createdAt,
    }

    const token = signAuthToken(user)
    return res.json({
      message: 'Signed in successfully.',
      token,
      user,
    })
  } catch (err) {
    return next(err)
  }
}

async function me(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: SAFE_USER_SELECT,
    })

    if (!user) {
      return res.status(404).json({ error: 'User account not found.' })
    }

    return res.json({ user })
  } catch (err) {
    return next(err)
  }
}

async function updateProfile(req, res, next) {
  try {
    const rawName = req.body?.name
    const rawGoal = req.body?.goal
    const rawPlace = req.body?.workoutPlace
    const name = typeof rawName === 'string' ? rawName.trim() : undefined
    const goal = typeof rawGoal === 'string' ? rawGoal.trim() : undefined
    const workoutPlace = typeof rawPlace === 'string' ? rawPlace.trim() : undefined

    if (name !== undefined && name.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' })
    }
    if (workoutPlace !== undefined && !ALLOWED_WORKOUT_PLACES.includes(workoutPlace)) {
      return res.status(400).json({ error: 'Workout preference must be Going to Gym or Home Workout.' })
    }
    if (!name && !goal && !workoutPlace) {
      return res.status(400).json({ error: 'Provide a valid name, goal, or workout preference to update.' })
    }

    const user = await prisma.user.update({
      where: { id: req.user.userId },
      data: {
        ...(name ? { name } : {}),
        ...(goal ? { goal } : {}),
        ...(workoutPlace ? { workoutPlace } : {}),
      },
      select: SAFE_USER_SELECT,
    })

    return res.json({ user })
  } catch (err) {
    return next(err)
  }
}

module.exports = { register, login, me, updateProfile }
