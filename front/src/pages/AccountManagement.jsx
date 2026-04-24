import React, { useState, useEffect } from 'react';
import authService from '../services/authService';

const AccountManagement = () => {
    const [lockedAccounts, setLockedAccounts] = useState([]);
    const [loginHistory, setLoginHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('locked');

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [locked, history] = await Promise.all([
                authService.getLockedAccounts(),
                authService.getLoginHistory()
            ]);
            setLockedAccounts(locked);
            setLoginHistory(history);
        } catch (err) {
            console.error('Fetch admin data failed:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleUnlock = async (roleId, roleType) => {
        try {
            await authService.unlockAccount(roleId, roleType);
            fetchData(); // Refresh
        } catch (err) {
            alert('Unlock failed');
        }
    };

    if (loading) return <div className="p-10 text-white">Loading...</div>;

    return (
        <div className="p-8 bg-slate-900 min-h-screen">
            <h1 className="text-3xl font-bold text-white mb-8">Security & Account Management</h1>

            <div className="flex gap-4 mb-8">
                <button
                    onClick={() => setActiveTab('locked')}
                    className={`px-6 py-2 rounded-xl font-medium transition-all ${activeTab === 'locked' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                >
                    Locked Accounts ({lockedAccounts.length})
                </button>
                <button
                    onClick={() => setActiveTab('history')}
                    className={`px-6 py-2 rounded-xl font-medium transition-all ${activeTab === 'history' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                >
                    Recent Login Activity
                </button>
            </div>

            {activeTab === 'locked' ? (
                <div className="bg-slate-800 rounded-3xl overflow-hidden border border-slate-700">
                    <table className="w-full text-left">
                        <thead className="bg-slate-900/50">
                            <tr>
                                <th className="p-4 text-slate-400 font-medium">User</th>
                                <th className="p-4 text-slate-400 font-medium">Type</th>
                                <th className="p-4 text-slate-400 font-medium">Status</th>
                                <th className="p-4 text-slate-400 font-medium">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-700">
                            {lockedAccounts.length === 0 ? (
                                <tr><td colSpan="4" className="p-8 text-center text-slate-500">No locked accounts found</td></tr>
                            ) : lockedAccounts.map((acc) => (
                                <tr key={`${acc.role_type}-${acc.role_id}`}>
                                    <td className="p-4">
                                        <div className="text-white font-medium">{acc.first_name} {acc.last_name}</div>
                                        <div className="text-slate-400 text-sm">{acc.email}</div>
                                    </td>
                                    <td className="p-4 text-slate-300 capitalize">{acc.role_type.replace('_', ' ')}</td>
                                    <td className="p-4">
                                        {acc.locked_until && new Date() < new Date(acc.locked_until) ? (
                                            <span className="px-3 py-1 bg-red-500/10 text-red-400 rounded-full text-xs">Locked (Time)</span>
                                        ) : (
                                            <span className="px-3 py-1 bg-amber-500/10 text-amber-400 rounded-full text-xs">Failed Attempts ({acc.failed_attempts})</span>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        <button
                                            onClick={() => handleUnlock(acc.role_id, acc.role_type)}
                                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm rounded-xl transition-all"
                                        >
                                            Unlock Account
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="bg-slate-800 rounded-3xl overflow-hidden border border-slate-700">
                    <table className="w-full text-left">
                        <thead className="bg-slate-900/50">
                            <tr>
                                <th className="p-4 text-slate-400 font-medium">Timestamp</th>
                                <th className="p-4 text-slate-400 font-medium">User</th>
                                <th className="p-4 text-slate-400 font-medium">IP Address</th>
                                <th className="p-4 text-slate-400 font-medium">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-700">
                            {loginHistory.map((h) => (
                                <tr key={h.id}>
                                    <td className="p-4 text-slate-400 text-sm">
                                        {new Date(h.attempted_at).toLocaleString()}
                                    </td>
                                    <td className="p-4">
                                        <div className="text-white font-medium">{h.first_name} {h.last_name}</div>
                                        <div className="text-slate-400 text-xs">{h.email} ({h.role_type})</div>
                                    </td>
                                    <td className="p-4 text-slate-300 text-sm">{h.ip_address}</td>
                                    <td className="p-4">
                                        <span className={`px-3 py-1 rounded-full text-xs ${
                                            h.status === 'success' ? 'bg-emerald-500/10 text-emerald-400' :
                                            h.status === 'locked' ? 'bg-red-500/10 text-red-400' :
                                            'bg-amber-500/10 text-amber-400'
                                        }`}>
                                            {h.status.toUpperCase()}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default AccountManagement;
