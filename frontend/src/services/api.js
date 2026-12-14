const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'

async function request(path, options = {}) {
  const { headers: customHeaders, ...restOptions } = options

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...restOptions,
      headers: {
        'Content-Type': 'application/json',
        ...(customHeaders || {}),
      },
    })
  } catch {
    throw new Error('Unable to connect right now. Please try again in a moment.')
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const rawError = typeof data.error === 'string' ? data.error.trim() : ''
    const isTechnical =
      response.status >= 500 ||
      !rawError ||
      rawError.includes('prisma') ||
      rawError.includes('Prisma') ||
      rawError.includes('SQL') ||
      rawError.includes('ECONNREFUSED')

    const friendlyMessage = isTechnical
      ? 'Something went wrong on our end. Please try again in a moment.'
      : rawError

    const err = new Error(friendlyMessage)
    err.status = response.status
    err.code = data.code || null
    throw err
  }
  return data
}

export function registerUser({ name, email, password, goal, workoutPlace }) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, goal, workoutPlace }),
  })
}

export function loginUser({ email, password }) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function fetchCurrentUser(token) {
  return request('/auth/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function updateProfileApi(token, { name, goal, workoutPlace }) {
  return request('/auth/profile', {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, goal, workoutPlace }),
  })
}

export function askAiCoachApi(token, payload) {
  return request('/ai/coach', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })
}

export function generateAiPlanApi(token, payload) {
  return request('/ai/plan', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })
}

export function generateWorkoutAndDietApi(token, payload) {
  return request('/ai/generate-workout-diet', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })
}

export function extractInBodyApi(token, { imageBase64, fileName }) {
  return request('/inbody/extract', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ imageBase64, fileName }),
  })
}

export function saveInBodyReportApi(token, report) {
  return request('/inbody', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(report),
  })
}

export function listInBodyReportsApi(token) {
  return request('/inbody', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function deleteInBodyReportApi(token, id) {
  return request(`/inbody/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}
