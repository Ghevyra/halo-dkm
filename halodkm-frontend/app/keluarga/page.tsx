'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { apiService } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Users, Phone, MapPin, Plus, Trash2, X, Download, Edit2 } from 'lucide-react';

type StatusJamaah = 'Warga Sekitar' | 'Anak Kos / Pendatang';

interface JamaahRecord {
    id: number;
    no_kk?: string;
    nik?: string;
    nik_kepala?: string;
    nama_lengkap?: string;
    nama?: string;
    kepala_keluarga?: string;
    status_jamaah?: StatusJamaah | string;
    tipe_jamaah?: StatusJamaah | string;
    rt?: string;
    no_hp?: string;
    jenis_kelamin?: string;
    jenis_kelamin_kepala?: string;
    tanggal_lahir?: string;
    tanggal_lahir_kepala?: string;
    alamat?: string;
}

interface JamaahFormState {
    nik: string;
    nama_lengkap: string;
    status_jamaah: StatusJamaah;
    rt: string;
    no_hp: string;
    jenis_kelamin: string;
    tanggal_lahir: string;
    alamat: string;
}

const STATUS_OPTIONS: StatusJamaah[] = [
    'Warga Sekitar',
    'Anak Kos / Pendatang',
];

const RT_OPTIONS: string[] = [
    'RT 01',
    'RT 02',
    'RT 03',
    'RT 04',
    'Luar Lingkungan / Kampung Lain',
];

const STATUS_BADGE_STYLE: Record<StatusJamaah, string> = {
    'Warga Sekitar': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Anak Kos / Pendatang': 'bg-amber-50 text-amber-700 border-amber-200',
};

const STORAGE_KEY = 'halodkm_status_jamaah_personal_map';
const NIK_STORAGE_KEY = 'halodkm_nik_jamaah_personal_map';

const EMPTY_FORM: JamaahFormState = {
    nik: '',
    nama_lengkap: '',
    status_jamaah: 'Warga Sekitar',
    rt: 'RT 01',
    no_hp: '',
    jenis_kelamin: 'Laki-laki',
    tanggal_lahir: '',
    alamat: '',
};

function toDateInputValue(rawDate?: string): string {
    if (!rawDate) return '';
    const trimmed = rawDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

    const dt = new Date(trimmed);
    if (!Number.isNaN(dt.getTime())) {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    const parts = trimmed.split(/[-/]/);
    if (parts.length === 3 && parts[2].length === 4) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
    return '';
}

export default function JamaahPage() {
    const { user } = useAuth();
    const [jamaahList, setJamaahList] = useState<JamaahRecord[]>([]);
    const [statusMap, setStatusMap] = useState<Record<string, StatusJamaah>>({});
    const [nikMap, setNikMap] = useState<Record<string, string>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [editingJamaah, setEditingJamaah] = useState<JamaahRecord | null>(null);
    const [formData, setFormData] = useState<JamaahFormState>(EMPTY_FORM);

    const isAdmin = user?.role === 'admin';

    const getJamaahName = (item: JamaahRecord): string =>
        item.nama_lengkap || item.nama || item.kepala_keluarga || '-';

    const getJamaahNik = useCallback(
        (item: JamaahRecord): string => {
            if (item.nik) return item.nik;
            if (item.nik_kepala) return item.nik_kepala;
            const byId = nikMap[String(item.id)];
            if (byId) return byId;
            const byName = nikMap[getJamaahName(item)];
            if (byName) return byName;
            return '-';
        },
        [nikMap]
    );

    const saveJamaahNik = (item: Partial<JamaahRecord>, nikValue: string) => {
        const clean = nikValue.replace(/\D/g, '').slice(0, 16);
        if (!clean) return;
        const keys = [
            item.id !== undefined ? String(item.id) : '',
            item.nama_lengkap ? String(item.nama_lengkap) : '',
            item.kepala_keluarga ? String(item.kepala_keluarga) : '',
        ].filter(Boolean);

        if (keys.length === 0) return;

        setNikMap((prev) => {
            const updated: Record<string, string> = { ...prev };
            for (const k of keys) {
                updated[k] = clean;
            }
            try {
                localStorage.setItem(NIK_STORAGE_KEY, JSON.stringify(updated));
            } catch {
                // Abaikan error penyimpanan lokal
            }
            return updated;
        });
    };

    const getJamaahStatus = useCallback(
        (item: JamaahRecord): StatusJamaah => {
            const key = String(item.id ?? item.nik ?? getJamaahName(item));
            const raw = item.status_jamaah || item.tipe_jamaah || statusMap[key];
            if (raw === 'Anak Kos / Pendatang' || raw === 'Warga Sekitar') {
                return raw;
            }
            return 'Warga Sekitar';
        },
        [statusMap]
    );

    const saveJamaahStatus = (item: Partial<JamaahRecord>, status: StatusJamaah) => {
        const key = String(item.id ?? item.nik ?? item.nama_lengkap ?? '');
        if (!key) return;
        setStatusMap((prev) => {
            const updated: Record<string, StatusJamaah> = { ...prev, [key]: status };
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
            } catch {
                // Abaikan error penyimpanan lokal
            }
            return updated;
        });
    };

    const fetchJamaah = async () => {
        setIsLoading(true);
        try {
            const response = await apiService.getJamaahList();
            if (response.success && Array.isArray(response.data)) {
                setJamaahList(response.data as JamaahRecord[]);
            }
        } catch (error) {
            console.error('Error fetching jamaah:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                setStatusMap(JSON.parse(saved) as Record<string, StatusJamaah>);
            }
            const savedNik = localStorage.getItem(NIK_STORAGE_KEY);
            if (savedNik) {
                setNikMap(JSON.parse(savedNik) as Record<string, string>);
            }
        } catch {
            // Abaikan error akses localStorage
        }
        void fetchJamaah();
    }, []);

    const resetForm = () => {
        setFormData(EMPTY_FORM);
        setEditingJamaah(null);
    };

    const handleEdit = (item: JamaahRecord) => {
        const currentNik = getJamaahNik(item);
        const existingNik = (currentNik !== '-' ? currentNik : item.no_kk || '')
            .replace(/\D/g, '')
            .slice(0, 16);

        setEditingJamaah(item);
        setFormData({
            nik: existingNik,
            nama_lengkap: getJamaahName(item) === '-' ? '' : getJamaahName(item),
            status_jamaah: getJamaahStatus(item),
            rt: item.rt || 'RT 01',
            no_hp: item.no_hp || '',
            jenis_kelamin: item.jenis_kelamin || item.jenis_kelamin_kepala || 'Laki-laki',
            tanggal_lahir: toDateInputValue(item.tanggal_lahir || item.tanggal_lahir_kepala),
            alamat: item.alamat || '',
        });
        setShowForm(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const cleanNik = formData.nik.replace(/\D/g, '').slice(0, 16);
            const cleanName = formData.nama_lengkap.trim();
            const cleanTanggalLahir = toDateInputValue(formData.tanggal_lahir);
            const fallbackNoKk =
                (editingJamaah?.no_kk || '').replace(/\D/g, '').slice(0, 16) ||
                `3207${String(Date.now()).slice(-12)}`;

            const payload = {
                no_kk: fallbackNoKk,
                nik: cleanNik,
                nik_kepala: cleanNik,
                kepala_keluarga: cleanName,
                nama_lengkap: cleanName,
                nama: cleanName,
                status_jamaah: formData.status_jamaah,
                tipe_jamaah: formData.status_jamaah,
                rt: formData.rt,
                no_hp: formData.no_hp.trim(),
                jenis_kelamin: formData.jenis_kelamin,
                jenis_kelamin_kepala: formData.jenis_kelamin,
                ...(cleanTanggalLahir
                    ? {
                          tanggal_lahir: cleanTanggalLahir,
                          tanggal_lahir_kepala: cleanTanggalLahir,
                      }
                    : {}),
                alamat: formData.alamat.trim(),
            };

            if (editingJamaah) {
                await apiService.updateJamaah(editingJamaah.id, payload);
                saveJamaahStatus({ ...editingJamaah, nik: cleanNik }, formData.status_jamaah);
                saveJamaahNik({ ...editingJamaah, nama_lengkap: cleanName }, cleanNik);
            } else {
                const createdRes = await apiService.createJamaah(payload);
                const createdId = createdRes?.data?.id;
                saveJamaahStatus(
                    { id: createdId, nik: cleanNik, nama_lengkap: cleanName },
                    formData.status_jamaah
                );
                saveJamaahNik({ id: createdId, nama_lengkap: cleanName }, cleanNik);
            }

            resetForm();
            setShowForm(false);
            await fetchJamaah();
        } catch (error: unknown) {
            console.error('Failed to save jamaah:', error);
            const axiosErr = error as {
                message?: string;
                response?: {
                    data?: {
                        message?: string;
                        error?: string;
                        errors?: Array<{ msg?: string; message?: string }>;
                    };
                };
            };
            const detailMsg =
                axiosErr?.response?.data?.errors?.map((err) => err.msg || err.message).filter(Boolean).join(', ') ||
                axiosErr?.response?.data?.message ||
                axiosErr?.response?.data?.error ||
                axiosErr?.message ||
                'Silakan coba lagi.';
            alert(`Gagal menyimpan data jamaah: ${detailMsg}`);
        }
    };

    const handleDelete = async (id: number, name: string) => {
        if (!confirm(`Hapus data jamaah atas nama ${name}?`)) return;
        try {
            await apiService.deleteJamaah(id);
            await fetchJamaah();
        } catch (error) {
            console.error('Failed to delete jamaah:', error);
            alert('Gagal menghapus data jamaah.');
        }
    };

    const handleCloseForm = () => {
        setShowForm(false);
        resetForm();
    };

    const handleExportCsv = () => {
        if (jamaahList.length === 0) {
            alert('Tidak ada data jamaah untuk di-export');
            return;
        }

        setIsExporting(true);
        try {
            const headers = [
                'NIK',
                'Nama Lengkap',
                'Status Jamaah',
                'RT',
                'Jenis Kelamin',
                'Tanggal Lahir',
                'No HP',
                'Alamat',
            ];

            const rows = jamaahList.map((item) => [
                getJamaahNik(item),
                getJamaahName(item),
                getJamaahStatus(item),
                item.rt || '-',
                item.jenis_kelamin || item.jenis_kelamin_kepala || '-',
                item.tanggal_lahir || item.tanggal_lahir_kepala || '-',
                item.no_hp || '-',
                item.alamat || '-',
            ]);

            const csvContent = [
                headers.join(','),
                ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
            ].join('\n');

            const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `data_jamaah_personal_${new Date().toISOString().split('T')[0]}.csv`;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Error exporting jamaah:', error);
            alert('Gagal mengekspor data jamaah.');
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <DashboardLayout>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900">Data Jamaah</h2>
                        <p className="text-gray-600 mt-1">
                            Pendataan jamaah secara personal yang terhubung dengan DKM masjid
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            onClick={handleExportCsv}
                            variant="secondary"
                            icon={Download}
                            disabled={isExporting}
                        >
                            {isExporting ? 'Mengekspor...' : 'Export CSV'}
                        </Button>
                        {isAdmin && (
                            <Button
                                onClick={() => {
                                    resetForm();
                                    setShowForm(!showForm);
                                }}
                                icon={showForm ? X : Plus}
                            >
                                {showForm ? 'Tutup' : 'Tambah Data Jamaah'}
                            </Button>
                        )}
                    </div>
                </div>

                {/* Add/Edit Personal Jamaah Form */}
                {showForm && isAdmin && (
                    <Card className="border-emerald-200 ring-4 ring-emerald-50">
                        <h3 className="font-bold text-lg mb-4">
                            {editingJamaah ? 'Edit Data Jamaah' : 'Tambah Data Jamaah'}
                        </h3>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">NIK</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={formData.nik}
                                        onChange={(e) => {
                                            const value = e.target.value.replace(/\D/g, '').slice(0, 16);
                                            setFormData({ ...formData, nik: value });
                                        }}
                                        placeholder="16 digit NIK"
                                        maxLength={16}
                                        pattern="[0-9]{16}"
                                        title="NIK harus 16 digit angka"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Nama Lengkap</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={formData.nama_lengkap}
                                        onChange={(e) => setFormData({ ...formData, nama_lengkap: e.target.value })}
                                        placeholder="Nama lengkap jamaah"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="grid md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Status Jamaah</label>
                                    <select
                                        className="input"
                                        value={formData.status_jamaah}
                                        onChange={(e) =>
                                            setFormData({ ...formData, status_jamaah: e.target.value as StatusJamaah })
                                        }
                                    >
                                        {STATUS_OPTIONS.map((opt) => (
                                            <option key={opt} value={opt}>
                                                {opt}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">RT</label>
                                    <select
                                        className="input"
                                        value={formData.rt}
                                        onChange={(e) => setFormData({ ...formData, rt: e.target.value })}
                                    >
                                        {RT_OPTIONS.map((rtOpt) => (
                                            <option key={rtOpt} value={rtOpt}>
                                                {rtOpt}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">No. HP</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={formData.no_hp}
                                        onChange={(e) => setFormData({ ...formData, no_hp: e.target.value })}
                                        placeholder="08xxxxxxxxxx"
                                    />
                                </div>
                            </div>

                            <div className="grid md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Jenis Kelamin</label>
                                    <select
                                        className="input"
                                        value={formData.jenis_kelamin}
                                        onChange={(e) => setFormData({ ...formData, jenis_kelamin: e.target.value })}
                                    >
                                        <option value="Laki-laki">Laki-laki</option>
                                        <option value="Perempuan">Perempuan</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Tanggal Lahir</label>
                                    <input
                                        type="date"
                                        className="input"
                                        value={formData.tanggal_lahir}
                                        onChange={(e) => setFormData({ ...formData, tanggal_lahir: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Alamat</label>
                                <textarea
                                    className="input h-20 resize-none"
                                    value={formData.alamat}
                                    onChange={(e) => setFormData({ ...formData, alamat: e.target.value })}
                                    placeholder="Alamat lengkap / kampung / domisili jamaah"
                                />
                            </div>

                            <div className="flex gap-3">
                                <Button type="submit" className="flex-1">
                                    {editingJamaah ? 'Update' : 'Simpan'}
                                </Button>
                                <Button type="button" variant="secondary" onClick={handleCloseForm}>
                                    Batal
                                </Button>
                            </div>
                        </form>
                    </Card>
                )}

                {/* Loading State */}
                {isLoading ? (
                    <div className="text-center py-12">
                        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-500"></div>
                        <p className="mt-4 text-gray-600">Memuat data jamaah...</p>
                    </div>
                ) : jamaahList.length === 0 ? (
                    <div className="text-center py-12 bg-gray-50 rounded-3xl">
                        <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">Belum ada data jamaah yang tercatat</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {jamaahList.map((item) => {
                            const statusLabel = getJamaahStatus(item);
                            const fullName = getJamaahName(item);
                            const nik = getJamaahNik(item);

                            return (
                                <div
                                    key={item.id}
                                    className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition-all duration-200"
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <div className="bg-emerald-100 p-2 rounded-lg shrink-0">
                                                    <Users className="w-5 h-5 text-emerald-600" />
                                                </div>
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h3 className="text-lg font-bold text-gray-900">
                                                            {fullName}
                                                        </h3>
                                                        <span
                                                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${STATUS_BADGE_STYLE[statusLabel]}`}
                                                        >
                                                            {statusLabel}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-gray-500">NIK: {nik}</p>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap gap-4 mt-3 text-sm text-gray-600">
                                                <div className="flex items-center gap-1">
                                                    <MapPin className="w-4 h-4 shrink-0" />
                                                    <span>{item.rt || '-'}</span>
                                                </div>
                                                {item.no_hp && (
                                                    <div className="flex items-center gap-1">
                                                        <Phone className="w-4 h-4 shrink-0" />
                                                        <span>{item.no_hp}</span>
                                                    </div>
                                                )}
                                                {(item.jenis_kelamin || item.jenis_kelamin_kepala) && (
                                                    <span>
                                                        - {item.jenis_kelamin || item.jenis_kelamin_kepala}
                                                    </span>
                                                )}
                                            </div>

                                            {item.alamat && (
                                                <p className="text-sm text-gray-600 mt-2">
                                                    <span className="font-medium text-gray-700">Alamat:</span> {item.alamat}
                                                </p>
                                            )}
                                        </div>

                                        {isAdmin && (
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    onClick={() => handleEdit(item)}
                                                    className="p-2 hover:bg-emerald-50 rounded-lg transition-colors"
                                                    title="Edit Data Jamaah"
                                                >
                                                    <Edit2 className="w-4 h-4 text-emerald-600" />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(item.id, fullName)}
                                                    className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                                                    title="Hapus Data Jamaah"
                                                >
                                                    <Trash2 className="w-4 h-4 text-red-600" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}