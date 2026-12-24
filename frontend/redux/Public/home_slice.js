import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { getHomeContent } from "./home_api";
import { BASELINE_HOME_SECTIONS, mapHomeSections } from "@/components/Public/Home/homeData";

export const fetchHomeContent = createAsyncThunk(
  "home/fetchHomeContent",
  async (_, { rejectWithValue }) => {
    try {
      const data = await getHomeContent();
      return data;
    } catch (error) {
      return rejectWithValue(error?.response?.data?.message || "Failed to fetch home content");
    }
  }
);

const initialState = {
  sections: BASELINE_HOME_SECTIONS,
  isFetched: false,
  loading: false,
  error: null,
};

const homeSlice = createSlice({
  name: "home",
  initialState,
  reducers: {
    resetHomeContent: (state) => {
      state.sections = BASELINE_HOME_SECTIONS;
      state.isFetched = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchHomeContent.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchHomeContent.fulfilled, (state, action) => {
        state.loading = false;
        state.isFetched = true;
        const rawSections = action.payload?.data?.sections || {};
        state.sections = mapHomeSections(rawSections);
      })
      .addCase(fetchHomeContent.rejected, (state, action) => {
        state.loading = false;
        state.isFetched = true;
        state.error = action.payload || null;
      });
  },
});

export const { resetHomeContent } = homeSlice.actions;
export default homeSlice.reducer;
