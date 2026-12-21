// src/store/slices/authSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../firebase';
import { authApi } from '../../services/api';

const DEMO_USERS = {
  'owner@gmail.com':   { username: 'owner@gmail.com',   password: 'owner123',   fullName: 'Shop Owner', roles: ['OWNER'] },
  'manager@gmail.com': { username: 'manager@gmail.com', password: 'manager123', fullName: 'Manager',    roles: ['MANAGER'] },
  'cashier@gmail.com': { username: 'cashier@gmail.com', password: 'cashier123', fullName: 'Cashier',    roles: ['CASHIER'] },
};

// ── Login thunk — with offline demo fallback when backend is unreachable ──
export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    // If username looks like an email, authenticate via Firebase Auth
    if (credentials.username?.includes('@')) {
      try {
        const userCred = await signInWithEmailAndPassword(auth, credentials.username, credentials.password);
        const token = await userCred.user.getIdToken();
        const fbPayload = {
          token,
          username: userCred.user.email,
          fullName: userCred.user.displayName || userCred.user.email,
          roles: ['OWNER'],
          mustChangePassword: false,
        };
        localStorage.setItem('jw_token', token);
        localStorage.setItem('jw_demo_user', JSON.stringify(fbPayload));
        return fbPayload;
      } catch {
        const demo = DEMO_USERS[credentials.username];
        if (demo && demo.password === credentials.password) {
          try {
            const created = await createUserWithEmailAndPassword(auth, credentials.username, credentials.password);
            const token = await created.user.getIdToken();
            const fbPayload = {
              token,
              username: created.user.email,
              fullName: demo.fullName,
              roles: demo.roles,
              mustChangePassword: false,
            };
            localStorage.setItem('jw_token', token);
            localStorage.setItem('jw_demo_user', JSON.stringify(fbPayload));
            return fbPayload;
          } catch {
            const demoPayload = {
              token: 'demo-offline-token',
              username: demo.username,
              fullName: demo.fullName,
              roles: demo.roles,
              mustChangePassword: false,
            };
            localStorage.setItem('jw_token', demoPayload.token);
            localStorage.setItem('jw_demo_user', JSON.stringify(demoPayload));
            return demoPayload;
          }
        }
        return rejectWithValue('invalidCredentials');
      }
    }
    try {
      const res = await authApi.login(credentials);
      localStorage.setItem('jw_token', res.data.token);
      return res.data;
    } catch (err) {
      // Fallback to demo login when backend is down (no response or 500 proxy error)
      if (!err.response || err.response.status >= 500) {
        const demo = DEMO_USERS[credentials.username];
        if (demo && demo.password === credentials.password) {
          const demoPayload = {
            token: 'demo-offline-token',
            username: demo.username,
            fullName: demo.fullName,
            roles: demo.roles,
            mustChangePassword: false,
          };
          localStorage.setItem('jw_token', demoPayload.token);
          localStorage.setItem('jw_demo_user', JSON.stringify(demoPayload));
          return demoPayload;
        }
        if (!err.response) {
          return rejectWithValue('backendDown');
        }
      }
      return rejectWithValue(err.response?.data?.message || 'invalidCredentials');
    }
  }
);

// ── Verify existing token on app load ─────────────────────────────────────
export const verifyToken = createAsyncThunk(
  'auth/verifyToken',
  async (_, { rejectWithValue }) => {
    if (localStorage.getItem('jw_token') === 'demo-offline-token') {
      const saved = localStorage.getItem('jw_demo_user');
      if (saved) return JSON.parse(saved);
    }
    try {
      const res = await authApi.me();   // GET /api/auth/me — returns current user
      return res.data;
    } catch {
      localStorage.removeItem('jw_token');
      localStorage.removeItem('jw_demo_user');
      return rejectWithValue('sessionExpired');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    token:   localStorage.getItem('jw_token'),
    user:    null,
    loading: false,
    error:   null,
    verified: false,
  },
  reducers: {
    logout: (state) => {
      state.token   = null;
      state.user    = null;
      state.verified = false;
      localStorage.removeItem('jw_token');
      localStorage.removeItem('jw_demo_user');
    },
    clearError: (state) => { state.error = null; },
  },
  extraReducers: (builder) => {
    // Login
    builder
      .addCase(loginUser.pending,   (state) => { state.loading = true;  state.error = null; })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading           = false;
        state.token             = action.payload.token;
        state.user              = {
          username:           action.payload.username,
          fullName:           action.payload.fullName,
          roles:              action.payload.roles,
          mustChangePassword: action.payload.mustChangePassword, // WARN FIX
        };
        state.verified          = true;
        state.mustChangePassword = action.payload.mustChangePassword; // WARN FIX
      })
      .addCase(loginUser.rejected,  (state, action) => {
        state.loading = false;
        state.error   = action.payload;
        state.token   = null;
      });

    // Verify token
    builder
      .addCase(verifyToken.fulfilled, (state, action) => {
        state.user     = action.payload;
        state.verified = true;
      })
      .addCase(verifyToken.rejected, (state) => {
        state.token    = null;
        state.user     = null;
        state.verified = false;
      });
  },
});

export const { logout, clearError } = authSlice.actions;
export default authSlice.reducer;
