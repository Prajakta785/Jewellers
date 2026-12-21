// src/store/slices/settingsSlice.js
// Company settings globally available — PrintHeader, Dashboard सगळीकडे वापरतो
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { settingsApi } from '../../services/api';

export const loadSettings = createAsyncThunk('settings/load', async () => {
  const res = await settingsApi.get();
  return res.data;
});

export const loadFinancialYear = createAsyncThunk('settings/loadFY', async () => {
  const res = await settingsApi.getFinancialYears();
  return res.data;
});

const settingsSlice = createSlice({
  name: 'settings',
  initialState: {
    data: {},
    financialYear: null,
    loading: false,
    loaded: false,
  },
  reducers: {
    updateSettings: (state, action) => { state.data = { ...state.data, ...action.payload }; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadSettings.pending, (s) => { s.loading = true; })
      .addCase(loadSettings.fulfilled, (s, a) => {
        s.data = a.payload;
        s.loading = false;
        s.loaded = true;
      })
      .addCase(loadSettings.rejected, (s) => { s.loading = false; })
      .addCase(loadFinancialYear.fulfilled, (s, a) => {
        // Get current active FY
        const fys = Array.isArray(a.payload) ? a.payload : (a.payload?.content || []);
        s.financialYear = fys.find(f => f.isActive) || fys[0] || null;
      });
  },
});

export const { updateSettings } = settingsSlice.actions;
export default settingsSlice.reducer;
