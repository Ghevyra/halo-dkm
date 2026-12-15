import axios, { AxiosInstance } from 'axios';
import type { AuthResponse, ApiResponse, DashboardStats, ChartData, KasTransaction } from '@/types';

// API Base URL - change this to your backend URL
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
if (!process.env.NEXT_PUBLIC_API_URL) {
    console.warn('[Warning] NEXT_PUBLIC_API_URL is not set. Using default:', API_BASE_URL);
}

export interface JamaahPersonalInput {
    nik: string;
    nama_lengkap: string;
    rt: string;
    alamat?: string;
    no_hp?: string;
    jenis_kelamin?: string;
    tanggal_lahir?: string;
    status_jamaah?: string;
}

class ApiService {
    private api: AxiosInstance;

    constructor() {
        this.api = axios.create({
            baseURL: API_BASE_URL,
            headers: {
                'Content-Type': 'application/json',
            },
        });

        // Add user info to requests for role-based access control
        this.api.interceptors.request.use((config) => {
            if (typeof window !== 'undefined') {
                const userStr = localStorage.getItem('user');
                if (userStr) {
                    config.headers['x-user-info'] = userStr;
                }
            }
            return config;
        });
    }

    // Auth
    async login(username: string, password: string): Promise<AuthResponse> {
        try {
            const { data } = await this.api.post<AuthResponse>('/auth/login', {
                username,
                password,
            });
            return data;
        } catch (error: unknown) {
            const err = error as { message?: string; config?: unknown };
            console.error('Login request failed:', err?.message || error);
            if (err?.config) {
                console.error('Request config:', err.config);
            }
            throw error;
        }
    }

    async logout(): Promise<void> {
        await this.api.post('/auth/logout');
    }

    async register(data: {
        username: string;
        password: string;
        full_name: string;
        no_hp?: string;
    }): Promise<ApiResponse<null>> {
        const { data: response } = await this.api.post('/auth/register', data);
        return response;
    }

    // Admin Reset Password
    async resetPassword(userId: number, newPassword: string): Promise<ApiResponse<null>> {
        const { data } = await this.api.post('/auth/reset-password', { userId, newPassword });
        return data;
    }

    // Dashboard
    async getDashboardStats(rw?: string): Promise<ApiResponse<{
        stats: DashboardStats;
        chart: ChartData[];
    }>> {
        const { data } = await this.api.get('/dashboard/stats', {
            params: { rw },
        });
        return data;
    }

    // Kas Masjid
    async getKasTransactions(params?: {
        start_date?: string;
        end_date?: string;
        type?: 'masuk' | 'keluar';
    }): Promise<ApiResponse<{
        data: KasTransaction[];
        summary: {
            total_masuk: number;
            total_keluar: number;
            saldo: number;
        };
    }>> {
        const { data } = await this.api.get('/kas', { params });
        return data;
    }

    async createKasTransaction(transaction: {
        type: 'masuk' | 'keluar';
        amount: number;
        description: string;
        category?: string;
        tanggal: string;
    }): Promise<ApiResponse<null>> {
        const { data } = await this.api.post('/kas', transaction);
        return data;
    }

    async deleteKasTransaction(id: number): Promise<ApiResponse<null>> {
        const { data } = await this.api.delete(`/kas/${id}`);
        return data;
    }

    async updateKasTransaction(id: number, transaction: {
        type: 'masuk' | 'keluar';
        amount: number;
        description: string;
        category?: string;
        tanggal: string;
    }): Promise<ApiResponse<null>> {
        const { data } = await this.api.put(`/kas/${id}`, transaction);
        return data;
    }

    // Data Jamaah (Personal)
    async getJamaahList(rt?: string): Promise<ApiResponse<import('@/types').Family[]>> {
        const { data } = await this.api.get('/families', {
            params: { rt },
        });
        return data;
    }

    async getJamaahById(id: number): Promise<ApiResponse<import('@/types').Family>> {
        const { data } = await this.api.get(`/families/${id}`);
        return data;
    }

    async createJamaah(jamaah: JamaahPersonalInput): Promise<ApiResponse<{ id: number }>> {
        const { data } = await this.api.post('/families', jamaah);
        return data;
    }

    async updateJamaah(id: number, jamaah: JamaahPersonalInput): Promise<ApiResponse<null>> {
        const { data } = await this.api.put(`/families/${id}`, jamaah);
        return data;
    }

    async deleteJamaah(id: number): Promise<ApiResponse<null>> {
        const { data } = await this.api.delete(`/families/${id}`);
        return data;
    }

    // Info Publik Management
    async getInfoPublik(): Promise<ApiResponse<import('@/types').InfoPublik[]>> {
        const { data } = await this.api.get('/info');
        return data;
    }

    async createInfoPublik(info: {
        title: string;
        content: string;
        category: string;
        tanggal: string;
    }): Promise<ApiResponse<null>> {
        const { data } = await this.api.post('/info', info);
        return data;
    }

    async updateInfoPublik(id: number, info: {
        title: string;
        content: string;
        category: string;
        tanggal: string;
    }): Promise<ApiResponse<null>> {
        const { data } = await this.api.put(`/info/${id}`, info);
        return data;
    }

    async deleteInfoPublik(id: number): Promise<ApiResponse<null>> {
        const { data } = await this.api.delete(`/info/${id}`);
        return data;
    }

    // User Management (Admin only)
    async getUsers(): Promise<ApiResponse<unknown[]>> {
        const { data } = await this.api.get('/users');
        return data;
    }

    async createUser(user: {
        username: string;
        password: string;
        full_name: string;
        role: 'admin' | 'jamaah';
        rt?: string;
    }): Promise<ApiResponse<null>> {
        const { data } = await this.api.post('/users', user);
        return data;
    }

    async deleteUser(id: number): Promise<ApiResponse<null>> {
        const { data } = await this.api.delete(`/users/${id}`);
        return data;
    }

    // Audit Logs (Admin only)
    async getAuditLogs(): Promise<ApiResponse<unknown[]>> {
        const { data } = await this.api.get('/audit');
        return data;
    }

    // Penduduk Khusus Management
    async getPendudukKhusus(label?: string): Promise<ApiResponse<{
        data: import('@/types').PendudukKhusus[];
        total: number;
        labelCounts: {
            kontrak: number;
            pedagang: number;
            warga_dusun_lain: number;
        };
    }>> {
        const { data } = await this.api.get('/penduduk-khusus', { params: { label } });
        return data;
    }

    async createPendudukKhusus(penduduk: {
        nik: string;
        nama: string;
        jenis_kelamin: string;
        alamat?: string;
        no_hp?: string;
        label: 'kontrak' | 'pedagang' | 'warga_dusun_lain';
        keterangan?: string;
    }): Promise<ApiResponse<{ id: number }>> {
        const { data } = await this.api.post('/penduduk-khusus', penduduk);
        return data;
    }

    async updatePendudukKhusus(id: number, penduduk: {
        nik: string;
        nama: string;
        jenis_kelamin: string;
        alamat?: string;
        no_hp?: string;
        label: 'kontrak' | 'pedagang' | 'warga_dusun_lain';
        keterangan?: string;
    }): Promise<ApiResponse<null>> {
        const { data } = await this.api.put(`/penduduk-khusus/${id}`, penduduk);
        return data;
    }

    async deletePendudukKhusus(id: number): Promise<ApiResponse<null>> {
        const { data } = await this.api.delete(`/penduduk-khusus/${id}`);
        return data;
    }

    // Penduduk Search
    async searchPenduduk(query: string): Promise<ApiResponse<import('@/types').PendudukSearchResult[]>> {
        const { data } = await this.api.get('/penduduk/search', { params: { q: query } });
        return data;
    }
}

export const apiService = new ApiService();