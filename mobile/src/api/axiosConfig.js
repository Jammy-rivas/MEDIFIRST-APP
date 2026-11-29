import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Change this one line ─────────────────────────────────────────────────────
// Local Wi-Fi testing: your computer's IPv4 address from `ipconfig`.
// Railway (APK or anywhere): your Railway URL, for example https://your-app.up.railway.app
const SERVER_URL = 'http://192.168.1.33:5000';

const API_BASE_URL = `${SERVER_URL}/api`;

const request = async (method, endpoint, data = null, options = {}) => {
  try {
    let url = `${API_BASE_URL}${endpoint}`;

    if (options.params) {
      const queryString = new URLSearchParams(options.params).toString();
      url = `${url}?${queryString}`;
    }

    const token = await AsyncStorage.getItem('token');

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const fetchOptions = {
      method,
      headers,
      ...(data ? { body: JSON.stringify(data) } : {}),
    };

    const response = await fetch(url, fetchOptions);

    // Read as text first, so a non-JSON reply (for example an HTML error page) doesn't crash the app.
    const text = await response.text();
    let responseData = {};
    try {
      responseData = text ? JSON.parse(text) : {};
    } catch {
      responseData = { message: `Server returned an unexpected reply (HTTP ${response.status}).` };
    }

    if (response.status === 401) {
      await AsyncStorage.removeItem('token');
      const error = new Error(responseData.message || 'Unauthorized');
      error.response = { status: 401, data: responseData };
      throw error;
    }

    if (!response.ok) {
      const error = new Error(responseData.message || 'Request failed');
      error.response = { status: response.status, data: responseData };
      throw error;
    }

    return { data: responseData, status: response.status };
  } catch (error) {
    if (!error.response) {
      error.response = { data: { message: `Cannot reach the server at ${SERVER_URL}. Check the address and that the backend is running.` } };
    }
    throw error;
  }
};

const api = {
  get: (endpoint, options = {}) => request('GET', endpoint, null, options),
  post: (endpoint, data, options = {}) => request('POST', endpoint, data, options),
  put: (endpoint, data, options = {}) => request('PUT', endpoint, data, options),
  patch: (endpoint, data, options = {}) => request('PATCH', endpoint, data, options),
  delete: (endpoint, options = {}) => request('DELETE', endpoint, null, options),
};

export default api;
export { API_BASE_URL, SERVER_URL };