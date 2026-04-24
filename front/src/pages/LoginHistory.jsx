import React, { useState, useEffect } from 'react';
import authService from '../services/authService';

const STATUS_CONFIG = {
    success: { label: 'SUCCESS', bg: 'bg-emerald-500/10', text: 'text-emerald-400', dot: 'bg-emerald-400' },
    failed:  { label: 'FAILED',  bg: 'bg-amber-500/10',   text: 'text-amber-400',   dot: 'bg-amber-400' },
    locked:  { label: 'LOCKED',  bg: 'bg-red-500/10',     text: 'text-red-400',     dot: 'bg-red-400' },
};

const ROLE_LABELS = {
    students: 'Student',
    faculty_members: 'Faculty',
    staff_members: 'Staff',
    external_members: 'External',
};

const LoginHistory = () => {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [stats, setStats] = useState({ total: 0, success: 0, failed: 0, locked: 0 });

    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const data = await authService.getLoginHistory();
            setHistory(data);
            setStats({
                total: data.length,
                success: data.filter(r => r.status === 'success').length,
                failed: data.filter(r => r.status === 'failed').length,
                locked: data.filter(r => r.status === 'locked').length,
            });
        } catch (err) {
            setError('Failed to load login history.');
        } finally {
            setLoading(false);
        }
    };

    const filtered = history.filter(h => {
        const matchSearch = search === '' ||
            `${h.first_name} ${h.last_name} ${h.email} ${h.ip_address}`.toLowerCase().includes(search.toLowerCase());
        const matchStatus = statusFilter === 'all' || h.status === statusFilter;
        return matchSearch && matchStatus;
    });

    const statCards = [
        { label: 'Total Attempts', value: stats.total, color: 'indigo', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
        { label: 'Successful',    value: stats.success, color: 'emerald', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
        { label: 'Failed',        value: stats.failed,  color: 'amber',   icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' },
        { label: 'Locked',        value: stats.locked,  color: 'red',     icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z' },
    ];

    const colorMap = {
        indigo: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
        emerald: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
        amber: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
        red: 'bg-red-500/10 border-red-500/20 text-red-400',
    };

    return (
        <div className="p-6 bg-slate-900 min-h-screen">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                    <span className="bg-indigo-500/10 border border-indigo-500/20 p-2 rounded-xl">
                        <svg className="w-6 h-6 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                    </span>
                    Login History
                </h1>
                <p className="text-slate-400 mt-1 ml-14">Audit trail of all authentication attempts</p>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
                {statCards.map(card => (
                    <div key={card.label} className={`bg-slate-800/50 border border-slate-700 rounded-2xl p-5 flex items-center gap-4`}>
                        <div className={`p-3 rounded-xl border ${colorMap[card.color]}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={card.icon} />
                            </svg>
                        </div>
                        <div>
                            <p className="text-slate-400 text-sm">{card.label}</p>
                            <p className="text-2xl font-bold text-white">{card.value}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search by name, email or IP..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                    />
                </div>

                <div className="flex gap-2">
                    {['all', 'success', 'failed', 'locked'].map(s => (
                        <button
                            key={s}
                            onClick={() => setStatusFilter(s)}
                            className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition-all ${
                                statusFilter === s ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            }`}
                        >
                            {s}
                        </button>
                    ))}
                </div>

                <button
                    onClick={fetchHistory}
                    className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl hover:bg-slate-700 transition-all text-sm flex items-center gap-2"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Refresh
                </button>
            </div>

            {/* Table */}
            <div className="bg-slate-800/50 border border-slate-700 rounded-3xl overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center p-16 gap-3 text-slate-400">
                        <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                        </svg>
                        Loading history...
                    </div>
                ) : error ? (
                    <div className="p-8 text-center text-red-400">{error}</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-slate-700 bg-slate-900/50">
                                    <th className="p-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Timestamp</th>
                                    <th className="p-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">User</th>
                                    <th className="p-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Role</th>
                                    <th className="p-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">IP Address</th>
                                    <th className="p-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Browser</th>
                                    <th className="p-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-700/50">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="p-12 text-center text-slate-500">
                                            No entries found
                                        </td>
                                    </tr>
                                ) : filtered.map((h) => {
                                    const s = STATUS_CONFIG[h.status] || STATUS_CONFIG.failed;
                                    const ua = h.user_agent || '';
                                    const browser = ua.includes('Chrome') ? 'Chrome' : ua.includes('Firefox') ? 'Firefox' : ua.includes('Safari') ? 'Safari' : ua.includes('Edge') ? 'Edge' : 'Unknown';
                                    const d = new Date(h.attempted_at);

                                    return (
                                        <tr key={h.id} className="hover:bg-slate-700/20 transition-colors">
                                            <td className="p-4 whitespace-nowrap">
                                                <div className="text-white text-sm">{d.toLocaleDateString()}</div>
                                                <div className="text-slate-400 text-xs">{d.toLocaleTimeString()}</div>
                                            </td>
                                            <td className="p-4">
                                                <div className="text-white font-medium text-sm">{h.first_name} {h.last_name}</div>
                                                <div className="text-slate-400 text-xs">{h.email}</div>
                                            </td>
                                            <td className="p-4">
                                                <span className="px-2.5 py-1 bg-slate-700 text-slate-300 rounded-lg text-xs font-medium">
                                                    {ROLE_LABELS[h.role_type] || h.role_type}
                                                </span>
                                            </td>
                                            <td className="p-4 text-slate-300 text-sm font-mono">{h.ip_address || '—'}</td>
                                            <td className="p-4 text-slate-400 text-xs max-w-[160px] truncate" title={ua}>
                                                {browser}
                                            </td>
                                            <td className="p-4">
                                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`}/>
                                                    {s.label}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        {/* Footer */}
                        <div className="px-4 py-3 border-t border-slate-700 bg-slate-900/30 flex justify-between items-center text-xs text-slate-500">
                            <span>Showing {filtered.length} of {history.length} entries</span>
                            <span>Last 100 records · Auto-refresh manually</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default LoginHistory;
