const API_URL = "http://localhost:5000/api";

// Get saved JWT token
const getToken = () => {
  return sessionStorage.getItem("token");
};

// A 401 means the token is gone or expired. Send the user back to the login page.
function handleExpiredSession() {
  if (!getToken()) {
    return;
  }

  sessionStorage.removeItem("token");
  sessionStorage.removeItem("user");

  if (!window.location.pathname.startsWith("/login")) {
    window.location.href = "/login";
  }
}

// API request function
const apiRequest = async (endpoint, options = {}) => {
  const token = getToken();

  let response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    });
  } catch {
    // The server is stopped, or the network is down.
    throw new Error(
      "Cannot reach the server. Make sure the backend is running on port 5000."
    );
  }

  // Read the JSON body. Some errors have no body, so this must not crash.
  let data;

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (response.status === 401) {
    handleExpiredSession();
  }

  if (!response.ok) {
    const error = new Error(
      data.message || `Request failed with status ${response.status}.`
    );
    error.status = response.status;
    error.code = data.code || "";
    error.data = data;
    throw error;
  }

  return data;
};

// API methods
const api = {
  get: (endpoint) =>
    apiRequest(endpoint, {
      method: "GET",
    }),

  post: (endpoint, body) =>
    apiRequest(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  put: (endpoint, body) =>
    apiRequest(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  patch: (endpoint, body) =>
    apiRequest(endpoint, {
      method: "PATCH",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),

  delete: (endpoint) =>
    apiRequest(endpoint, {
      method: "DELETE",
    }),
};

export { API_URL };
export default api;
