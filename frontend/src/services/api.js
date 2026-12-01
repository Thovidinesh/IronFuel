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
    throw new Error('Cannot reach the backend server. Make sure Express is running on port 5000.')
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Request failed. Please try again.')
  }
  return data
}

export function registerUser({ name, email, password, goal }) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, goal }),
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

export function updateProfileApi(token, { name, goal }) {
  return request('/auth/profile', {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, goal }),
  })
}
