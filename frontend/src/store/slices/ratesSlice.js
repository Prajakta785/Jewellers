import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { ratesApi } from '../../services/api';

export const fetchTodaysRates = createAsyncThunk(
  'rates/fetchToday',
  async (_, { rejectWithValue }) => {
    try {
      const [goldRes, silverRes] = await Promise.all([
        ratesApi.getGoldToday().catch(() => null),
        ratesApi.getSilverToday().catch(() => null),
      ]);
      return {
        gold: goldRes ? goldRes.data : null,
        silver: silverRes ? silverRes.data : null,
      };
    } catch (err) {
      return rejectWithValue('Rates fetch failed');
    }
  }
);

const ratesSlice = createSlice({
  name: 'rates',
  initialState: {
    gold:    null,   // full MetalRate object: { rate24K, rate22K, rate18K ... }
    silver:  null,   // full MetalRate object: { silverRate999PerKg, silverRatePerGram ... }
    loading: false,
    error:   null,
  },
  reducers: {
    // Allow manual update from Settings module
    setGoldRate:   (state, action) => { state.gold   = action.payload; },
    setSilverRate: (state, action) => { state.silver = action.payload; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTodaysRates.pending,   (state)         => { state.loading = true; })
      .addCase(fetchTodaysRates.fulfilled, (state, action) => {
        state.loading = false;
        state.gold    = action.payload.gold;
        state.silver  = action.payload.silver;
      })
      .addCase(fetchTodaysRates.rejected,  (state) => { state.loading = false; });
  },
});

export const { setGoldRate, setSilverRate } = ratesSlice.actions;
export default ratesSlice.reducer;
