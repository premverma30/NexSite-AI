import { createSlice } from "@reduxjs/toolkit";

const userSlice = createSlice({
  name: "user",
  initialState: {
    userData: null,
    authStatus: "checking",
  },
  reducers: {
    setUserData: (state, action) => {
      state.userData = action.payload;
      state.authStatus = action.payload ? "authenticated" : "unauthenticated";
    },
    setAuthStatus: (state, action) => {
      state.authStatus = action.payload;
    },
  },
});

export const { setUserData, setAuthStatus } = userSlice.actions;
export default userSlice.reducer;