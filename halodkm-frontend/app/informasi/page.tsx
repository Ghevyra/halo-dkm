'use client';

import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Toast, ConfirmDialog, type ToastType } from '@/components/ui/Toast';
import { apiService } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import type { InfoPublik } from '@/types';
import { Calendar, Megaphone, Plus, Trash2, X, Edit2 } from 'lucide-react';

const DEFAULT_CATEGORY = 'Kegiatan Masjid';

export default function InformasiPage() {
    const { user } = useAuth();
    const [infoList, setInfoList] = useState<InfoPublik[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [selectedInfo, setSelectedInfo] = useState<InfoPublik | null>(null);
    const [editingInfo, setEditingInfo] = useState<InfoPublik | null>(null);
    const [toast, setToast] = useState<{ message: string; type: ToastType; title?: string } | null>(null);
    const [confirmDialog, setConfirmDialog] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        onConfirm: () => void;
        isLoading: boolean;
    }>({ isOpen: false, title: '', message: '', onConfirm: () => { }, isLoading: false });

    const showToast = (message: string, type: ToastType, title?: string) => {
        setToast({ message, type, title });
    };

    const [formData, setFormData] = useState({
        title: '',
        content: '',
        tanggal: new Date().toISOString().split('T')[0],
    });

    const isAdmin = user?.role === 'admin';

    useEffect(() => {
        fetchInfo();
    }, []);

    const fetchInfo = async () => {
        setIsLoading(true);
        try {
            const response = await apiService.getInfoPublik();
            if (response.success && response.data) {
                setInfoList(response.data);
            }
        } catch (error) {
            console.error('Error fetching info:', error);
            showToast('Gagal memuat informasi', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    const resetForm = () => {
        setFormData({
            title: '',
            content: '',
            tanggal: new Date().toISOString().split('T')[0],
        });
        setEditingInfo(null);
    };

    const handleEdit = (info: InfoPublik) => {
        setEditingInfo(info);
        setFormData({
            title: info.title,
            content: info.content,
            tanggal: info.tanggal,
        });
        setShowForm(true);
        setSelectedInfo(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentCategory =
        editingInfo && 'category' in editingInfo && typeof editingInfo.category === 'string'
            ? editingInfo.category
            : DEFAULT_CATEGORY;

    const payload: InfoPublik & { category?: string } = {
        id: editingInfo ? editingInfo.id : 0,
        title: formData.title,
        content: formData.content,
        tanggal: formData.tanggal,
        category: currentCategory,
    };

    try {
        if (editingInfo) {
            await apiService.updateInfoPublik(editingInfo.id, payload);
            showToast('Informasi berhasil diperbarui', 'success');
        } else {
            await apiService.createInfoPublik(payload);
            showToast('Informasi berhasil ditambahkan', 'success');
        }
        resetForm();
        setShowForm(false);
        fetchInfo();
    } catch (error) {
        console.error('Failed to save info:', error);
        showToast('Gagal menyimpan informasi', 'error');
    }
};

    const handleDeleteClick = (id: number, title: string) => {
        setConfirmDialog({
            isOpen: true,
            title: 'Hapus Informasi',
            message: `Apakah Anda yakin ingin menghapus "${title}"? Tindakan ini tidak dapat dibatalkan.`,
            isLoading: false,
            onConfirm: async () => {
                setConfirmDialog(prev => ({ ...prev, isLoading: true }));
                try {
                    await apiService.deleteInfoPublik(id);
                    showToast('Informasi berhasil dihapus', 'success');
                    fetchInfo();
                } catch (error) {
                    console.error('Failed to delete info:', error);
                    showToast('Gagal menghapus informasi', 'error');
                } finally {
                    setConfirmDialog(prev => ({ ...prev, isOpen: false, isLoading: false }));
                }
            }
        });
    };

    const handleCloseForm = () => {
        setShowForm(false);
        resetForm();
    };

    return (
        <DashboardLayout>
            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    title={toast.title}
                    onClose={() => setToast(null)}
                />
            )}
            <ConfirmDialog
                isOpen={confirmDialog.isOpen}
                title={confirmDialog.title}
                message={confirmDialog.message}
                onConfirm={confirmDialog.onConfirm}
                onCancel={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
                isLoading={confirmDialog.isLoading}
                type="danger"
            />
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900">Informasi & Kegiatan</h2>
                        <p className="text-gray-600 mt-1">Informasi kegiatan dan pengumuman seputar masjid</p>
                    </div>
                    {isAdmin && (
                        <Button onClick={() => { resetForm(); setShowForm(!showForm); }} icon={showForm ? X : Plus}>
                            {showForm ? 'Tutup' : 'Tambah Informasi'}
                        </Button>
                    )}
                </div>

                {/* Add/Edit Info Form */}
                {showForm && isAdmin && (
                    <Card className="border-emerald-200 ring-4 ring-emerald-50">
                        <h3 className="font-bold text-lg mb-4">
                            {editingInfo ? 'Edit Informasi' : 'Tambah Informasi Baru'}
                        </h3>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Judul</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={formData.title}
                                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                        placeholder="Contoh: Pengajian Rutin Ahad Pagi"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Tanggal</label>
                                    <input
                                        type="date"
                                        className="input"
                                        value={formData.tanggal}
                                        onChange={(e) => setFormData({ ...formData, tanggal: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Isi</label>
                                <textarea
                                    className="input h-32 resize-none"
                                    value={formData.content}
                                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                                    placeholder="Tuliskan rincian kegiatan atau pengumuman masjid..."
                                    required
                                />
                            </div>

                            <div className="flex gap-3">
                                <Button type="submit" className="flex-1">
                                    {editingInfo ? 'Update' : 'Simpan'}
                                </Button>
                                <Button type="button" variant="secondary" onClick={handleCloseForm}>Batal</Button>
                            </div>
                        </form>
                    </Card>
                )}

                {/* Loading State */}
                {isLoading ? (
                    <div className="text-center py-12">
                        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-500"></div>
                        <p className="mt-4 text-gray-600">Memuat informasi...</p>
                    </div>
                ) : infoList.length === 0 ? (
                    <div className="text-center py-12 bg-gray-50 rounded-3xl">
                        <Megaphone className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">Belum ada informasi atau pengumuman masjid</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {infoList.map((info) => (
    <div
        key={info.id}
        onClick={() => setSelectedInfo(info)}
        className="bg-gradient-to-b from-emerald-50/40 to-white rounded-2xl border border-emerald-100 border-t-4 border-t-emerald-500 overflow-hidden shadow-sm hover:shadow-md hover:border-emerald-300 transition-all duration-200 cursor-pointer flex flex-col justify-between"
    >
        <div className="p-5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-100/80 px-2.5 py-1 rounded-full">
                    <Megaphone className="w-3.5 h-3.5" />
                    Info Masjid
                </span>
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2">
                {info.title}
            </h3>

            <p className="text-gray-600 text-sm mb-4 line-clamp-3">
                {info.content}
            </p>

            <div className="flex items-center gap-2 text-sm text-gray-500">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>
                    {new Date(info.tanggal).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                    })}
                </span>
            </div>
        </div>

        {isAdmin && (
            <div className="px-5 py-3 bg-emerald-50/40 border-t border-emerald-100 flex gap-2">
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        handleEdit(info);
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-emerald-100/80 hover:bg-emerald-200/80 text-emerald-700 rounded-lg transition-colors text-sm font-medium"
                >
                    <Edit2 className="w-4 h-4" />
                    <span>Edit</span>
                </button>
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteClick(info.id, info.title);
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg transition-colors text-sm font-medium"
                >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus</span>
                </button>
            </div>
        )}
    </div>
))}
                    </div>
                )}

                {/* Detail Modal */}
                {selectedInfo && (
                    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedInfo(null)}>
                        <div
                            className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                                <span className="font-bold text-gray-900">Detail Informasi Masjid</span>
                                <div className="flex items-center gap-2">
                                    {isAdmin && (
                                        <button
                                            onClick={() => handleEdit(selectedInfo)}
                                            className="p-2 hover:bg-gray-100 rounded-lg transition"
                                            title="Edit"
                                        >
                                            <Edit2 className="w-5 h-5 text-gray-600" />
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setSelectedInfo(null)}
                                        className="p-2 hover:bg-gray-100 rounded-lg transition"
                                    >
                                        <X className="w-5 h-5 text-gray-600" />
                                    </button>
                                </div>
                            </div>

                            <div className="p-6">
                                <h2 className="text-2xl font-bold text-gray-900 mb-3">
                                    {selectedInfo.title}
                                </h2>

                                <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
                                    <Calendar className="w-4 h-4 text-emerald-600" />
                                    <span>
                                        {new Date(selectedInfo.tanggal).toLocaleDateString('id-ID', {
                                            weekday: 'long',
                                            day: 'numeric',
                                            month: 'long',
                                            year: 'numeric'
                                        })}
                                    </span>
                                </div>

                                <div className="prose prose-gray max-w-none">
                                    <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                                        {selectedInfo.content}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}