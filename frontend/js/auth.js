/**
 * Authentication Module
 * Handles login, token management, and role-based redirects
 */

const API_BASE = window.location.origin;

// Initialize login form
function initLoginForm(formId, endpoint) {
  const form = document.getElementById(formId);
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const errorMsg = document.getElementById('error-msg');
    const loginBtn = document.getElementById('login-btn');

    if (!username || !password) {
      showError(errorMsg, 'Please enter both username and password.');
      return;
    }

    // Disable button and show loading
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;display:inline-block;vertical-align:middle;margin-right:8px;"></span> Authenticating...';

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        // Store token and user info
        localStorage.setItem('scada_token', data.token);
        localStorage.setItem('scada_user', JSON.stringify(data.user));

        // Determine redirect based on actual role from token
        const tokenPayload = parseJWT(data.token);
        const actualRole = tokenPayload.role;

        // Silently log suspicious activity in backend (no alert shown to hacker)
        if (data.suspicious) {
          console.log('Session activity is being monitored');
        }

        if (actualRole === 'hacker') {
          // Hacker initially sees operator dashboard, then gets redirected to decoy
          // after first modification attempt
          window.location.href = data.redirect || '/pages/decoy-dashboard.html';
        } else {
          window.location.href = data.redirect;
        }
      } else {
        showError(errorMsg, data.error || 'Login failed. Please check your credentials.');
      }
    } catch (err) {
      console.error('Login error:', err);
      showError(errorMsg, 'Connection error. Please ensure the server is running.');
    } finally {
      loginBtn.disabled = false;
      // Restore button text based on form
      if (formId.includes('admin')) {
        loginBtn.innerHTML = '🚀 Login to Dashboard';
      } else {
        loginBtn.innerHTML = '⚡ Access Dashboard';
      }
    }
  });
}

// Parse JWT token
function parseJWT(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(c =>
      '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
    ).join(''));
    return JSON.parse(jsonPayload);
  } catch (e) {
    return {};
  }
}

// Get stored token
function getToken() {
  return localStorage.getItem('scada_token');
}

// Get stored user
function getUser() {
  try {
    return JSON.parse(localStorage.getItem('scada_user'));
  } catch {
    return null;
  }
}

// Get actual role from JWT (not the displayed role)
function getActualRole() {
  const token = getToken();
  if (!token) return null;
  const payload = parseJWT(token);
  return payload.role;
}

// Check if user is authenticated
function isAuthenticated() {
  const token = getToken();
  if (!token) return false;
  
  const payload = parseJWT(token);
  if (!payload.exp) return false;
  
  // Check expiry
  return payload.exp * 1000 > Date.now();
}

// Require authentication - redirect to login if not authenticated
function requireAuth(allowedRoles = []) {
  if (!isAuthenticated()) {
    logout();
    return false;
  }

  if (allowedRoles.length > 0) {
    const role = getActualRole();
    if (!allowedRoles.includes(role)) {
      logout();
      return false;
    }
  }

  return true;
}

// Logout
function logout() {
  localStorage.removeItem('scada_token');
  localStorage.removeItem('scada_user');
  window.location.href = '/index.html';
}

// Show error message
function showError(element, message) {
  if (element) {
    element.textContent = message;
    element.classList.add('visible');
    setTimeout(() => {
      element.classList.remove('visible');
    }, 5000);
  }
}

// API fetch with auth header
async function apiFetch(url, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers
  });

  if (response.status === 401) {
    logout();
    throw new Error('Session expired');
  }

  return response;
}

