import { createSlice } from '@reduxjs/toolkit';

const billingSlice = createSlice({
  name: 'billing',
  initialState: {
    currentInvoice: null,
    lineItems:      [],
    customer:       null,
    exchange:       null,
  },
  reducers: {
    setCustomer: (state, action) => {
      state.customer = action.payload;
    },
    addLineItem: (state, action) => {
      state.lineItems.push(action.payload);
    },
    removeLineItem: (state, action) => {
      state.lineItems = state.lineItems.filter((_, i) => i !== action.payload);
    },
    updateLineItem: (state, action) => {
      const { index, data } = action.payload;
      state.lineItems[index] = { ...state.lineItems[index], ...data };
    },
    setExchange: (state, action) => {
      state.exchange = action.payload;
    },
    clearBilling: (state) => {
      state.currentInvoice = null;
      state.lineItems      = [];
      state.customer       = null;
      state.exchange       = null;
    },
    setCurrentInvoice: (state, action) => {
      state.currentInvoice = action.payload;
    },
  },
});

export const {
  setCustomer,
  addLineItem,
  removeLineItem,
  updateLineItem,
  setExchange,
  clearBilling,
  setCurrentInvoice,
} = billingSlice.actions;

export default billingSlice.reducer;
