import axiosInstance from '../axiosInstance';

export const fetchJobs = async (params = {}) => {
    const response = await axiosInstance.get('/jobs/all/', {
        params
    });
    return response.data;
};