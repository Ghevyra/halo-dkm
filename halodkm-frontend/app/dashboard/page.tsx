'use client';

import { useEffect, useMemo, useState } from 'react';
import {
    DollarSign,
    TrendingUp,
    TrendingDown,
    Users as UsersIcon,
    BarChart3,
    PieChart,
    Sparkles,
    Layers,
    Calendar,
} from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { apiService } from '@/lib/api';
import type { DashboardStats, ChartData, KasTransaction } from '@/types';

type ActiveBiMode = 'saldo' | 'pemasukan' | 'pengeluaran';

interface CashTrendPoint {
    key: string;
    label: string;
    pemasukan: number;
    pengeluaran: number;
    txCount: number;
}

interface CategoryBreakdownItem {
    category: string;
    amount: number;
    percentage: number;
}

interface KasItemWithCategory extends KasTransaction {
    category?: string;
}

interface JamaahPersonalRecord {
    rt?: string;
}

const MONTH_NAMES_ID = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des',
];

function parseDateSafe(rawDate?: string): Date | null {
    if (!rawDate) return null;
    const direct = new Date(rawDate);
    if (!Number.isNaN(direct.getTime())) return direct;

    const parts = rawDate.split(/[-/]/);
    if (parts.length === 3) {
        if (parts[0].length === 4) {
            const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
            if (!Number.isNaN(d.getTime())) return d;
        } else if (parts[2].length === 4) {
            const d = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
            if (!Number.isNaN(d.getTime())) return d;
        }
    }
    return null;
}

function formatTanggalId(rawDate?: string): string {
    if (!rawDate) return '-';
    const dt = parseDateSafe(rawDate);
    if (!dt) return rawDate;
    return dt.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

function getMonthKey(rawDate?: string): string | null {
    const dt = parseDateSafe(rawDate);
    if (!dt) return null;
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export default function DashboardPage() {
    const [stats, setStats] = useState<DashboardStats>({
        total_jamaah: 0,
        saldo_kas: 0,
        pemasukan_bulan_ini: 0,
        pengeluaran_bulan_ini: 0,
    });
    const [, setChartData] = useState<ChartData[]>([]);
    const [transactions, setTransactions] = useState<KasItemWithCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeBi, setActiveBi] = useState<ActiveBiMode>('saldo');

    const [hoveredPointKey, setHoveredPointKey] = useState<string | null>(null);
    const [selectedPointKey, setSelectedPointKey] = useState<string | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [statsRes, kasRes, jamaahRes] = await Promise.allSettled([
                    apiService.getDashboardStats(),
                    apiService.getKasTransactions(),
                    apiService.getJamaahList(),
                ]);

                let kasList: KasItemWithCategory[] = [];
                let summaryMasuk = 0;
                let summaryKeluar = 0;
                let summarySaldo: number | null = null;

                if (kasRes.status === 'fulfilled' && kasRes.value?.success && kasRes.value.data) {
                    const kasPayload = kasRes.value.data;
                    kasList = Array.isArray(kasPayload.data) ? kasPayload.data : [];
                    setTransactions(kasList);

                    let calcMasuk = 0;
                    let calcKeluar = 0;
                    kasList.forEach((trx) => {
                        const amt = Number(trx.amount) || 0;
                        if (trx.type === 'masuk') calcMasuk += amt;
                        if (trx.type === 'keluar') calcKeluar += amt;
                    });

                    summaryMasuk = Number(kasPayload.summary?.total_masuk) || calcMasuk;
                    summaryKeluar = Number(kasPayload.summary?.total_keluar) || calcKeluar;
                    summarySaldo =
                        typeof kasPayload.summary?.saldo === 'number'
                            ? kasPayload.summary.saldo
                            : summaryMasuk - summaryKeluar;
                }

                let realJamaahChart: ChartData[] = [];
                let realJamaahCount: number | null = null;

                if (jamaahRes.status === 'fulfilled' && jamaahRes.value?.success) {
                    const rawJamaah = jamaahRes.value.data as unknown;
                    const jamaahArray: JamaahPersonalRecord[] = Array.isArray(rawJamaah)
                        ? (rawJamaah as JamaahPersonalRecord[])
                        : Array.isArray((rawJamaah as { data?: unknown })?.data)
                        ? ((rawJamaah as { data: JamaahPersonalRecord[] }).data)
                        : [];

                    realJamaahCount = jamaahArray.length;

                    const groupedByRt = new Map<string, number>();
                    jamaahArray.forEach((person) => {
                        const rtLabel =
                            typeof person?.rt === 'string' && person.rt.trim().length > 0
                                ? person.rt.trim()
                                : 'Tanpa RT';
                        groupedByRt.set(rtLabel, (groupedByRt.get(rtLabel) || 0) + 1);
                    });

                    realJamaahChart = Array.from(groupedByRt.entries())
                        .map(([label, value]) => ({ label, value }))
                        .sort((a, b) => a.label.localeCompare(b.label, 'id'));
                }

                const rawStats =
                    statsRes.status === 'fulfilled' && statsRes.value?.success && statsRes.value.data
                        ? statsRes.value.data.stats
                        : undefined;

                setStats({
                    total_jamaah:
                        realJamaahCount !== null
                            ? realJamaahCount
                            : Number(rawStats?.total_jamaah) || 0,
                    saldo_kas:
                        typeof rawStats?.saldo_kas === 'number'
                            ? rawStats.saldo_kas
                            : summarySaldo ?? 0,
                    pemasukan_bulan_ini: summaryMasuk,
                    pengeluaran_bulan_ini: summaryKeluar,
                });

                setChartData(realJamaahChart);
            } catch (error) {
                console.error('Failed to load dashboard:', error);
                setChartData([]);
            } finally {
                setLoading(false);
            }
        };
        void fetchData();
    }, []);

    const pemasukan = stats.pemasukan_bulan_ini || 0;
    const pengeluaran = stats.pengeluaran_bulan_ini || 0;
    const saldoKas = stats.saldo_kas || 0;

    const trendData: CashTrendPoint[] = useMemo(() => {
        const grouped = new Map<string, CashTrendPoint>();

        transactions.forEach((trx) => {
            const dt = parseDateSafe(trx.tanggal);
            if (!dt) return;
            const year = dt.getFullYear();
            const monthIdx = dt.getMonth();
            const key = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
            const label = `${MONTH_NAMES_ID[monthIdx]} ${String(year).slice(-2)}`;

            if (!grouped.has(key)) {
                grouped.set(key, {
                    key,
                    label,
                    pemasukan: 0,
                    pengeluaran: 0,
                    txCount: 0,
                });
            }

            const entry = grouped.get(key);
            if (!entry) return;

            const amt = Number(trx.amount) || 0;
            entry.txCount += 1;
            if (trx.type === 'masuk') {
                entry.pemasukan += amt;
            } else if (trx.type === 'keluar') {
                entry.pengeluaran += amt;
            }
        });

        return Array.from(grouped.values()).sort((a, b) => a.key.localeCompare(b.key));
    }, [transactions]);

    const activePoint: CashTrendPoint | null = useMemo(() => {
        if (trendData.length === 0) return null;
        const targetKey = selectedPointKey || hoveredPointKey;
        if (targetKey) {
            const found = trendData.find((p) => p.key === targetKey);
            if (found) return found;
        }
        return trendData[trendData.length - 1];
    }, [trendData, selectedPointKey, hoveredPointKey]);

    const activePeriodTransactions = useMemo(() => {
        if (!activePoint) return transactions;
        return transactions.filter((trx) => getMonthKey(trx.tanggal) === activePoint.key);
    }, [transactions, activePoint]);

    const categoryBreakdown: CategoryBreakdownItem[] = useMemo(() => {
        const filtered = activePeriodTransactions.filter((trx) => {
            if (activeBi === 'pemasukan') return trx.type === 'masuk';
            if (activeBi === 'pengeluaran') return trx.type === 'keluar';
            return true;
        });

        const map = new Map<string, number>();
        let total = 0;

        filtered.forEach((trx) => {
            const amt = Number(trx.amount) || 0;
            const catName =
                (trx.category && trx.category.trim()) ||
                (trx.description && trx.description.trim()) ||
                (trx.type === 'masuk' ? 'Pemasukan Kas' : 'Pengeluaran Kas');
            map.set(catName, (map.get(catName) || 0) + amt);
            total += amt;
        });

        return Array.from(map.entries())
            .map(([category, amount]) => ({
                category,
                amount,
                percentage: total > 0 ? Math.round((amount / total) * 100) : 0,
            }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 4);
    }, [activePeriodTransactions, activeBi]);

    const fokusPemasukan = activePoint ? activePoint.pemasukan : pemasukan;
    const fokusPengeluaran = activePoint ? activePoint.pengeluaran : pengeluaran;
    const fokusSelisih = fokusPemasukan - fokusPengeluaran;

    const svgWidth = 560;
    const svgHeight = 205;
    const padLeft = 26;
    const padRight = 26;
    const padTop = 22;
    const padBottom = 30;
    const plotWidth = svgWidth - padLeft - padRight;
    const plotHeight = svgHeight - padTop - padBottom;

    const maxTrendValue = Math.max(
        ...trendData.flatMap((d) => [d.pemasukan, d.pengeluaran]),
        1
    );

    const getX = (index: number): number => {
        if (trendData.length <= 1) return padLeft + plotWidth / 2;
        return padLeft + (index / (trendData.length - 1)) * plotWidth;
    };

    const getY = (val: number): number => {
        const ratio = Math.max(0, Math.min(1, val / maxTrendValue));
        return padTop + (1 - ratio) * plotHeight;
    };

    const buildLinePath = (selector: (d: CashTrendPoint) => number): string =>
        trendData
            .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(selector(pt)).toFixed(1)}`)
            .join(' ');

    const pemasukanPath = buildLinePath((d) => d.pemasukan);
    const pengeluaranPath = buildLinePath((d) => d.pengeluaran);

    const showPemasukanLine = activeBi === 'saldo' || activeBi === 'pemasukan';
    const showPengeluaranLine = activeBi === 'saldo' || activeBi === 'pengeluaran';

    const hoveredOrSelectedPoint = useMemo(() => {
        const key = hoveredPointKey || selectedPointKey;
        if (!key) return null;
        return trendData.find((p) => p.key === key) || null;
    }, [trendData, hoveredPointKey, selectedPointKey]);

    return (
        <DashboardLayout>
            <div className="space-y-8">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-800 tracking-tight">
                            Dashboard
                        </h2>
                        <p className="text-gray-400 text-xs sm:text-sm mt-1">
                            Sistem Transparansi Kas & Data Jamaah Dusun
                        </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full w-fit">
                        <Sparkles className="w-3.5 h-3.5" />
                        BI Kas Interaktif & Real-Time
                    </span>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                    <div
                        onClick={() => setActiveBi('saldo')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') setActiveBi('saldo');
                        }}
                        className={`rounded-2xl sm:rounded-3xl cursor-pointer transition-all ${
                            activeBi === 'saldo'
                                ? 'ring-2 ring-emerald-500 ring-offset-2'
                                : 'opacity-95 hover:opacity-100'
                        }`}
                    >
                        <StatCard
                            title="Saldo Kas Masjid"
                            value={`Rp ${saldoKas.toLocaleString('id-ID')}`}
                            icon={DollarSign}
                            color="bg-emerald-600"
                            highlight={activeBi === 'saldo'}
                        />
                    </div>

                    <div
                        onClick={() => setActiveBi('pemasukan')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') setActiveBi('pemasukan');
                        }}
                        className={`rounded-2xl sm:rounded-3xl cursor-pointer transition-all ${
                            activeBi === 'pemasukan'
                                ? 'ring-2 ring-green-500 ring-offset-2'
                                : 'opacity-95 hover:opacity-100'
                        }`}
                    >
                        <StatCard
                            title="Pemasukan"
                            value={`Rp ${pemasukan.toLocaleString('id-ID')}`}
                            icon={TrendingUp}
                            color="bg-green-500"
                            highlight={activeBi === 'pemasukan'}
                        />
                    </div>

                    <div
                        onClick={() => setActiveBi('pengeluaran')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') setActiveBi('pengeluaran');
                        }}
                        className={`rounded-2xl sm:rounded-3xl cursor-pointer transition-all ${
                            activeBi === 'pengeluaran'
                                ? 'ring-2 ring-orange-500 ring-offset-2'
                                : 'opacity-95 hover:opacity-100'
                        }`}
                    >
                        <StatCard
                            title="Pengeluaran"
                            value={`Rp ${pengeluaran.toLocaleString('id-ID')}`}
                            icon={TrendingDown}
                            color="bg-orange-500"
                            highlight={activeBi === 'pengeluaran'}
                        />
                    </div>

                    <StatCard
                        title="Total Jamaah"
                        value={stats.total_jamaah}
                        icon={UsersIcon}
                        color="bg-blue-500"
                    />
                </div>

                {/* Main Analytics & Info Grid */}
                <div className="grid lg:grid-cols-3 gap-4 sm:gap-8">
                    <div className="lg:col-span-2 space-y-6">
                        {/* Detailed Interactive BI Cash Panel */}
                        <div className="bg-white p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-gray-100 shadow-sm">
                            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <BarChart3 className="w-5 h-5 text-emerald-600" />
                                        <h3 className="font-bold text-lg sm:text-xl text-gray-900">
                                            {activeBi === 'saldo' && 'BI Pengelolaan Kas: Tren & Selisih'}
                                            {activeBi === 'pemasukan' && 'BI Pengelolaan Kas: Detail Pemasukan'}
                                            {activeBi === 'pengeluaran' && 'BI Pengelolaan Kas: Detail Pengeluaran'}
                                        </h3>
                                    </div>
                                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                                        Arahkan atau klik titik bulan pada grafik untuk melihat detail kas periode tersebut
                                    </p>
                                </div>

                                <div className="inline-flex bg-gray-100 p-1 rounded-xl text-xs font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => setActiveBi('saldo')}
                                        className={`px-3 py-1.5 rounded-lg transition ${
                                            activeBi === 'saldo'
                                                ? 'bg-white text-emerald-700 shadow-xs'
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        Selisih Kas
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveBi('pemasukan')}
                                        className={`px-3 py-1.5 rounded-lg transition ${
                                            activeBi === 'pemasukan'
                                                ? 'bg-white text-green-700 shadow-xs'
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        Pemasukan
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveBi('pengeluaran')}
                                        className={`px-3 py-1.5 rounded-lg transition ${
                                            activeBi === 'pengeluaran'
                                                ? 'bg-white text-orange-700 shadow-xs'
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        Pengeluaran
                                    </button>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold mb-4">
                                <div className="flex flex-wrap items-center gap-5">
                                    <div className="flex items-center gap-2 text-emerald-700">
                                        <span className="w-3.5 h-1 rounded-full bg-emerald-500 inline-block" />
                                        <span>Pemasukan (Hijau)</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-orange-600">
                                        <span className="w-3.5 h-1 rounded-full bg-orange-500 inline-block" />
                                        <span>Pengeluaran (Oranye)</span>
                                    </div>
                                </div>

                                {activePoint && (
                                    <div className="inline-flex items-center gap-1.5 text-gray-700 bg-gray-100 px-3 py-1 rounded-full">
                                        <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>
                                            Periode: {activePoint.label} ({activePoint.txCount} transaksi)
                                        </span>
                                        {selectedPointKey && (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedPointKey(null)}
                                                className="ml-1 text-emerald-700 underline"
                                            >
                                                Reset
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {loading ? (
                                <div className="h-48 flex items-center justify-center text-gray-400">
                                    Memuat BI pengelolaan kas...
                                </div>
                            ) : trendData.length === 0 ? (
                                <div className="h-48 flex items-center justify-center text-center text-xs sm:text-sm text-gray-400 bg-gray-50 rounded-2xl p-4">
                                    Belum ada transaksi kas bertanggal untuk membentuk grafik BI kas.
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    <div className="w-full overflow-x-auto relative">
                                        {hoveredOrSelectedPoint && (
                                            <div className="mb-2 p-3 rounded-2xl bg-gray-900 text-white text-xs flex flex-wrap items-center justify-between gap-3 shadow-sm">
                                                <span className="font-bold">
                                                    {hoveredOrSelectedPoint.label}
                                                </span>
                                                <span className="text-emerald-300 font-semibold">
                                                    Masuk: Rp {hoveredOrSelectedPoint.pemasukan.toLocaleString('id-ID')}
                                                </span>
                                                <span className="text-orange-300 font-semibold">
                                                    Keluar: Rp {hoveredOrSelectedPoint.pengeluaran.toLocaleString('id-ID')}
                                                </span>
                                                <span className="font-semibold">
                                                    Selisih:{' '}
                                                    {(hoveredOrSelectedPoint.pemasukan -
                                                        hoveredOrSelectedPoint.pengeluaran) >=
                                                    0
                                                        ? '+'
                                                        : '-'}
                                                    Rp{' '}
                                                    {Math.abs(
                                                        hoveredOrSelectedPoint.pemasukan -
                                                            hoveredOrSelectedPoint.pengeluaran
                                                    ).toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        )}

                                        <svg
                                            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                                            className="w-full h-52 min-w-[360px]"
                                            role="img"
                                            aria-label="Grafik garis pemasukan dan pengeluaran kas"
                                        >
                                            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                                                const y = padTop + ratio * plotHeight;
                                                return (
                                                    <line
                                                        key={idx}
                                                        x1={padLeft}
                                                        y1={y}
                                                        x2={svgWidth - padRight}
                                                        y2={y}
                                                        stroke="#f1f5f9"
                                                        strokeWidth="1.5"
                                                    />
                                                );
                                            })}

                                            {showPemasukanLine && trendData.length > 1 && (
                                                <path
                                                    d={pemasukanPath}
                                                    fill="none"
                                                    stroke="#10b981"
                                                    strokeWidth="3"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            )}

                                            {showPengeluaranLine && trendData.length > 1 && (
                                                <path
                                                    d={pengeluaranPath}
                                                    fill="none"
                                                    stroke="#f97316"
                                                    strokeWidth="3"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            )}

                                            {trendData.map((pt, idx) => {
                                                const cx = getX(idx);
                                                const cyIn = getY(pt.pemasukan);
                                                const cyOut = getY(pt.pengeluaran);
                                                const isFocused =
                                                    hoveredPointKey === pt.key || selectedPointKey === pt.key;

                                                return (
                                                    <g
                                                        key={pt.key}
                                                        className="cursor-pointer"
                                                        onMouseEnter={() => setHoveredPointKey(pt.key)}
                                                        onMouseLeave={() => setHoveredPointKey(null)}
                                                        onClick={() =>
                                                            setSelectedPointKey((prev) =>
                                                                prev === pt.key ? null : pt.key
                                                            )
                                                        }
                                                    >
                                                        <rect
                                                            x={cx - 22}
                                                            y={padTop - 8}
                                                            width={44}
                                                            height={plotHeight + 14}
                                                            fill="transparent"
                                                        />

                                                        {isFocused && (
                                                            <line
                                                                x1={cx}
                                                                y1={padTop}
                                                                x2={cx}
                                                                y2={padTop + plotHeight}
                                                                stroke="#cbd5e1"
                                                                strokeDasharray="3 3"
                                                                strokeWidth="1.5"
                                                            />
                                                        )}

                                                        {showPemasukanLine && (
                                                            <circle
                                                                cx={cx}
                                                                cy={cyIn}
                                                                r={isFocused ? '6.5' : '4.5'}
                                                                fill="#10b981"
                                                                stroke="#ffffff"
                                                                strokeWidth="2"
                                                            />
                                                        )}

                                                        {showPengeluaranLine && (
                                                            <circle
                                                                cx={cx}
                                                                cy={cyOut}
                                                                r={isFocused ? '6.5' : '4.5'}
                                                                fill="#f97316"
                                                                stroke="#ffffff"
                                                                strokeWidth="2"
                                                            />
                                                        )}

                                                        <text
                                                            x={cx}
                                                            y={svgHeight - 6}
                                                            textAnchor="middle"
                                                            className={`text-[11px] font-semibold ${
                                                                isFocused ? 'fill-emerald-700 font-bold' : 'fill-gray-500'
                                                            }`}
                                                        >
                                                            {pt.label}
                                                        </text>
                                                    </g>
                                                );
                                            })}
                                        </svg>
                                    </div>

                                    <div className="grid sm:grid-cols-3 gap-3">
                                        <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                                            <p className="text-xs text-emerald-700 font-medium">
                                                Pemasukan ({activePoint?.label || 'Total'})
                                            </p>
                                            <p className="text-sm sm:text-base font-extrabold text-gray-900 mt-0.5">
                                                Rp {fokusPemasukan.toLocaleString('id-ID')}
                                            </p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-orange-50/70 border border-orange-100">
                                            <p className="text-xs text-orange-700 font-medium">
                                                Pengeluaran ({activePoint?.label || 'Total'})
                                            </p>
                                            <p className="text-sm sm:text-base font-extrabold text-gray-900 mt-0.5">
                                                Rp {fokusPengeluaran.toLocaleString('id-ID')}
                                            </p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200">
                                            <p className="text-xs text-gray-600 font-medium">Selisih Periode</p>
                                            <p
                                                className={`text-sm sm:text-base font-extrabold mt-0.5 ${
                                                    fokusSelisih >= 0 ? 'text-emerald-700' : 'text-orange-700'
                                                }`}
                                            >
                                                {fokusSelisih >= 0 ? '+' : '-'}Rp{' '}
                                                {Math.abs(fokusSelisih).toLocaleString('id-ID')}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-100 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                                                <Layers className="w-4 h-4 text-emerald-600" />
                                                Komposisi Kategori Kas ({activePoint?.label || 'Semua'})
                                            </span>
                                            <span className="text-[11px] text-gray-500">
                                                {activeBi === 'pemasukan'
                                                    ? 'Fokus Pemasukan'
                                                    : activeBi === 'pengeluaran'
                                                    ? 'Fokus Pengeluaran'
                                                    : 'Seluruh Transaksi'}
                                            </span>
                                        </div>

                                        {categoryBreakdown.length === 0 ? (
                                            <p className="text-xs text-gray-500">
                                                Belum ada rincian kategori transaksi pada periode ini.
                                            </p>
                                        ) : (
                                            <div className="space-y-2.5">
                                                {categoryBreakdown.map((item) => (
                                                    <div key={item.category} className="space-y-1">
                                                        <div className="flex justify-between text-xs font-semibold text-gray-700">
                                                            <span>{item.category}</span>
                                                            <span>
                                                                Rp {item.amount.toLocaleString('id-ID')} ({item.percentage}%)
                                                            </span>
                                                        </div>
                                                        <div className="w-full h-2 bg-gray-200/70 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full ${
                                                                    activeBi === 'pengeluaran'
                                                                        ? 'bg-orange-500'
                                                                        : 'bg-emerald-500'
                                                                }`}
                                                                style={{ width: `${item.percentage}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Riwayat Transaksi Kas Terbaru */}
                        <div className="bg-white p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-gray-100 shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <PieChart className="w-5 h-5 text-emerald-600" />
                                        <h3 className="font-bold text-lg sm:text-xl text-gray-900">
                                            Riwayat Transaksi Kas Terbaru
                                        </h3>
                                    </div>
                                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                                        Aktivitas kas masuk dan keluar terbaru yang menopang analitik BI di atas
                                    </p>
                                </div>
                                <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                                    {transactions.length} total transaksi
                                </span>
                            </div>

                            {loading ? (
                                <div className="h-44 flex items-center justify-center text-gray-400">
                                    Memuat transaksi terbaru...
                                </div>
                            ) : transactions.length === 0 ? (
                                <div className="h-44 flex items-center justify-center text-center text-xs sm:text-sm text-gray-400 bg-gray-50 rounded-2xl p-4">
                                    Belum ada transaksi kas yang tercatat.
                                </div>
                            ) : (
                                <div className="divide-y divide-gray-100">
                                    {transactions.slice(0, 5).map((trx, idx) => {
                                        const isMasuk = trx.type === 'masuk';
                                        const amt = Number(trx.amount) || 0;
                                        const labelJudul =
                                            (trx.description && trx.description.trim()) ||
                                            (trx.category && trx.category.trim()) ||
                                            (isMasuk ? 'Pemasukan Kas' : 'Pengeluaran Kas');

                                        return (
                                            <div
                                                key={trx.id ?? `${trx.tanggal}-${idx}`}
                                                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-sm font-bold text-gray-800 truncate">
                                                        {labelJudul}
                                                    </p>
                                                    <p className="text-xs text-gray-400 mt-0.5">
                                                        {formatTanggalId(trx.tanggal)}
                                                        {trx.category ? ` • ${trx.category}` : ''}
                                                    </p>
                                                </div>
                                                <span
                                                    className={`text-sm font-extrabold whitespace-nowrap ${
                                                        isMasuk ? 'text-emerald-600' : 'text-orange-600'
                                                    }`}
                                                >
                                                    {isMasuk ? '+' : '-'}Rp {amt.toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Info Panel */}
                    <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm h-fit">
                        <h3 className="font-bold text-lg text-gray-900 mb-6">Informasi</h3>
                        <div className="space-y-6">
                            <div className="flex gap-4 items-start">
                                <div className="w-10 h-10 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-600 shrink-0">
                                    <UsersIcon size={20} />
                                </div>
                                <div>
                                    <h4 className="font-bold text-sm text-gray-800">Transparansi Kas</h4>
                                    <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                                        Semua data kas masjid dikelola oleh DKM dan dapat diakses secara real-time
                                        untuk transparansi penuh.
                                    </p>
                                </div>
                            </div>
                            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 text-xs text-emerald-700">
                                <strong>HaloDKM:</strong> Sistem transparansi kas & data jamaah dusun untuk
                                meningkatkan kepercayaan dan keterbukaan.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}