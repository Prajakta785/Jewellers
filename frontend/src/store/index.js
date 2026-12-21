import { configureStore } from '@reduxjs/toolkit';
import authReducer     from './slices/authSlice';
import ratesReducer    from './slices/ratesSlice';
import billingReducer  from './slices/billingSlice';
import settingsReducer from './slices/settingsSlice';

export const store = configureStore({
  reducer: {
    auth:     authReducer,
    rates:    ratesReducer,
    billing:  billingReducer,
    settings: settingsReducer,
  },
});
