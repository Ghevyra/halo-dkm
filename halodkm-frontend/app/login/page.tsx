'use client';

import { useState } from 'react';
import { LogIn, Loader, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth-context';

export default function LoginPage() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const { login } = useAuth();

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            await login(username, password);
            // Redirect handled by AuthContext
        } catch (err: any) {
            setError(err.message || 'Login gagal. Periksa username dan password Anda.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-white flex items-center justify-center p-6">
            <div className="w-full max-w-md">
                {/* Logo/Header */}
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-black text-emerald-700 mb-2">HaloDKM</h1>
                    <p className="text-gray-600">Transparansi Kas & Data Jamaah</p>
                </div>

                {/* Card */}
                <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-8">
                    <h2 className="text-2xl font-bold text-gray-900 mb-6">Masuk ke Sistem</h2>

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-6">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">
                                Username
                            </label>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="input w-full"
                                placeholder="Masukkan username"
                                required
                                disabled={isLoading}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">
                                Password
                            </label>
                            <div className="relative">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="input w-full pr-12"
                                    placeholder="Masukkan password"
                                    required
                                    disabled={isLoading}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                                >
                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                        </div>

                        <Button
                            type="submit"
                            className="w-full"
                            disabled={isLoading}
                            icon={isLoading ? Loader : LogIn}
                        >
                            {isLoading ? 'Memproses...' : 'Masuk'}
                        </Button>
                    </form>

                    {/* Forgot Password / Info Akun */}
                    <div className="mt-5 text-center space-y-2">
                        <p className="text-sm text-gray-500">
                            Lupa password?{' '}
                            <a
                                href="https://wa.me/6285891613804?text=Halo%20Admin%2C%20saya%20lupa%20password%20akun%20HaloDKM.%20Username%20saya%3A%20"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-emerald-600 font-medium hover:underline transition"
                            >
                                Hubungi Admin
                            </a>
                        </p>
                        <p className="text-xs text-gray-400">
                            Belum memiliki akun? Silakan{' '}
                            <a
                                href="https://wa.me/6285891613804?text=Halo%20Admin%2C%20saya%20belum%20memiliki%20akun%20HaloDKM%20dan%20ingin%20dibuatkan%20akun%20jamaah."
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-emerald-600 hover:underline transition"
                            >
                                hubungi pengurus DKM
                            </a>{' '}
                            untuk pembuatan akun jamaah.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}