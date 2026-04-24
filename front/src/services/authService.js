import axios from 'axios';

const API_URL = 'http://localhost:3000/api';

// Add interceptor to include token
axios.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

const authService = {
    // Stage 1: Login
    initiateLogin: async (email, type) => {
        const response = await axios.post(`${API_URL}/auth/login/initiate`, { email, type });
        return response.data;
    },

    loginWithPassword: async (email, type, password) => {
        const response = await axios.post(`${API_URL}/auth/login/password`, { email, type, password });
        if (response.data.token) {
            localStorage.setItem('token', response.data.token);
            localStorage.setItem('user', JSON.stringify(response.data.user));
        }
        return response.data;
    },

    verifyOTP: async (email, type, otp) => {
        const response = await axios.post(`${API_URL}/auth/verify-otp`, { email, type, otp });
        if (response.data.token) {
            localStorage.setItem('token', response.data.token);
            localStorage.setItem('user', JSON.stringify(response.data.user));
        }
        return response.data;
    },

    verifySecurityAnswer: async (email, type, answer) => {
        const response = await axios.post(`${API_URL}/auth/verify-security-question`, { email, type, answer });
        if (response.data.token) {
            localStorage.setItem('token', response.data.token);
            localStorage.setItem('user', JSON.stringify(response.data.user));
        }
        return response.data;
    },

    // First Setup
    setPassword: async (email, type, otp, password, securityQuestion = null, securityAnswer = null) => {
        const response = await axios.post(`${API_URL}/auth/set-password`, { 
            email, type, otp, password, security_question: securityQuestion, security_answer: securityAnswer 
        });
        return response.data;
    },

    // Forgot/Reset Password
    forgotPassword: async (email, type) => {
        const response = await axios.post(`${API_URL}/auth/forgot-password`, { email, type });
        return response.data;
    },

    resetPassword: async (email, type, token, newPassword) => {
        const response = await axios.post(`${API_URL}/auth/reset-password`, { email, type, token, newPassword });
        return response.data;
    },

    // Admin Account Management
    getLockedAccounts: async () => {
        const response = await axios.get(`${API_URL}/admin/locked-accounts`);
        return response.data;
    },

    unlockAccount: async (role_id, role_type) => {
        const response = await axios.post(`${API_URL}/admin/unlock-account`, { role_id, role_type });
        return response.data;
    },

    getLoginHistory: async () => {
        const response = await axios.get(`${API_URL}/admin/login-history`);
        return response.data;
    },

    logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('auth_email');
        localStorage.removeItem('auth_type');
        localStorage.removeItem('auth_otp');
        localStorage.removeItem('auth_level');
        localStorage.removeItem('auth_question');
    }
};

export default authService;
