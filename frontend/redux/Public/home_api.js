import axiosInstance from "@/lib/axios";

export const getHomeContent = async () => {
  const response = await axiosInstance.get("/content/home", {
    params: { _t: Date.now() },
  });
  return response.data;
};
