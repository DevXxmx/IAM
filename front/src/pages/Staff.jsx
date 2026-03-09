import { useState, useEffect, useCallback, useRef } from 'react'
import { getStaff, createStaff, updateStaff, updateStaffStatus, getStatusHistory, addStaffRole } from '../services/api'
import { updatePerson, getPersons } from '../services/api'
import Modal from '../components/Modal'
import StatusBadge from '../components/StatusBadge'
import FormField, { inputCls } from '../components/FormField'
import { validatePersonBase, hasErrors } from '../utils/validation'
import DetailModal from '../components/DetailModal'

const EMPTY_FORM = {
    // Person
    first_name: '', last_name: '', date_of_birth: '',
    place_of_birth: '', nationality: '', gender: '', email: '', phone_number: '',
    // Staff specific
    category: 'administrative',
    department: '', position: '', grade: '',
    entry_date: '',
    contract_start_date: '', contract_end_date: '',
}

const STATUS_TRANSITIONS = {
    pending: ['active'], active: ['suspended', 'inactive'],
    suspended: ['active'], inactive: ['archived'], archived: [],
}

const SectionTitle = ({ children }) => (
    <p className="text-xs text-slate-400 uppercase font-bold tracking-widest pt-3 pb-1 border-t border-slate-100">{children}</p>
)

export default function Staff() {
    const [staff, setStaff] = useState([])
    const [loading, setLoading] = useState(true)
    const [filters, setFilters] = useState({ status: '', category: '', search: '' })
    const [modal, setModal] = useState(null)
    const [form, setForm] = useState(EMPTY_FORM)
    const [errors, setErrors] = useState({})
    const [saving, setSaving] = useState(false)
    const [apiError, setApiError] = useState(null)
    const [statusForm, setStatusForm] = useState({ status: '', reason: '' })
    const [history, setHistory] = useState([])
    const [selectedMember, setSelectedMember] = useState(null)
    const [detailRecord, setDetailRecord] = useState(null)
    const [editRecord, setEditRecord] = useState(null)
    // Enroll-existing-person state
    const [enrollMode, setEnrollMode] = useState('new') // 'new' | 'existing'
    const [personSearch, setPersonSearch] = useState('')
    const [personResults, setPersonResults] = useState([])
    const [personSearching, setPersonSearching] = useState(false)
    const [selectedPerson, setSelectedPerson] = useState(null)
    const searchTimer = useRef(null)

    const fetchStaff = useCallback(() => {
        setLoading(true)
        const params = {}
        if (filters.search) params.search = filters.search
        if (filters.status) params.status = filters.status
        if (filters.category) params.category = filters.category
        getStaff(params)
            .then(r => setStaff(r.data.data))
            .catch(console.error)
            .finally(() => setLoading(false))
    }, [filters])

    useEffect(() => { fetchStaff() }, [fetchStaff])

    // Live person search
    const handlePersonSearch = (val) => {
        setPersonSearch(val)
        setSelectedPerson(null)
        clearTimeout(searchTimer.current)
        if (!val.trim()) { setPersonResults([]); return }
        searchTimer.current = setTimeout(async () => {
            setPersonSearching(true)
            try {
                const r = await getPersons({ search: val })
                setPersonResults(r.data.data || [])
            } catch { setPersonResults([]) }
            finally { setPersonSearching(false) }
        }, 300)
    }

    const openEnroll = () => {
        setForm(EMPTY_FORM); setErrors({}); setApiError(null)
        setEditRecord(null); setEnrollMode('new')
        setPersonSearch(''); setPersonResults([]); setSelectedPerson(null)
        setModal('add')
    }

    const openEdit = (m) => {
        setEditRecord(m)
        setForm({
            first_name: m.first_name || '', last_name: m.last_name || '',
            date_of_birth: m.date_of_birth?.slice(0, 10) || '',
            place_of_birth: m.place_of_birth || '', nationality: m.nationality || '',
            gender: m.gender || '', email: m.email || '', phone_number: m.phone_number || '',
            category: m.category || 'administrative',
            department: m.department || '',
            position: m.position || '',
            grade: m.grade || '',
            entry_date: m.entry_date?.slice(0, 10) || '',
            contract_start_date: m.contract_start_date?.slice(0, 10) || '',
            contract_end_date: m.contract_end_date?.slice(0, 10) || '',
        })
        setErrors({})
        setApiError(null)
        setModal('add')
    }

    const handleChange = (e) => {
        const { name, value } = e.target
        const next = { ...form, [name]: value }
        setForm(next)
        const errs = validatePersonBase(next)
        setErrors(prev => ({ ...prev, [name]: errs[name] }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (enrollMode !== 'existing') {
            const errs = validatePersonBase(form)
            setErrors(errs)
            if (hasErrors(errs)) return
        } else if (!selectedPerson) {
            setApiError('Please select a person first')
            return
        }
        setSaving(true)
        setApiError(null)
        try {
            if (editRecord) {
                // Sequential updates to avoid partial data corruption
                await updatePerson(editRecord.person_id, {
                    first_name: form.first_name, last_name: form.last_name,
                    date_of_birth: form.date_of_birth, place_of_birth: form.place_of_birth,
                    nationality: form.nationality, gender: form.gender,
                    email: form.email, phone_number: form.phone_number,
                })
                await updateStaff(editRecord.identifier, {
                    department: form.department,
                    position: form.position,
                    grade: form.grade || null,
                    entry_date: form.entry_date || null,
                    contract_start_date: form.contract_start_date || null,
                    contract_end_date: form.contract_end_date || null,
                })
            } else if (enrollMode === 'existing' && selectedPerson) {
                await addStaffRole(selectedPerson.id, {
                    category: form.category,
                    department: form.department,
                    position: form.position,
                    grade: form.grade || null,
                    entry_date: form.entry_date || null,
                    contract_start_date: form.contract_start_date || null,
                    contract_end_date: form.contract_end_date || null,
                })
            } else {
                await createStaff(form)
            }
            setModal(null)
            setEditRecord(null)
            fetchStaff()
        } catch (err) {
            setApiError(err.response?.data?.message || (editRecord ? 'Failed to update' : 'Failed to enroll staff member'))
        } finally {
            setSaving(false)
        }
    }

    const handleStatusChange = async (e) => {
        e.preventDefault()
        setSaving(true)
        try {
            await updateStaffStatus(modal.member.identifier, statusForm)
            setModal(null)
            fetchStaff()
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to update status')
        } finally {
            setSaving(false)
        }
    }

    const openHistory = async (m) => {
        setSelectedMember(m)
        setModal('history')
        try {
            const r = await getStatusHistory('staff', m.identifier)
            setHistory(r.data.data)
        } catch { setHistory([]) }
    }

    return (
        <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800">Staff</h1>
                    <p className="text-slate-500 mt-0.5">Administrative and technical staff management</p>
                </div>
                <button onClick={openEnroll}
                    className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 rounded-xl font-semibold shadow-md transition text-sm">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    Enroll Staff
                </button>
            </div>

            <div className="flex flex-wrap gap-3 mb-4">
                <div className="relative">
                    <svg className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    <input value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
                        placeholder="Search name or email…"
                        className="text-sm pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white w-56" />
                </div>
                <select value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
                    className="text-sm px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white">
                    <option value="">All Statuses</option>
                    {['pending', 'active', 'suspended', 'inactive', 'archived'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={filters.category} onChange={e => setFilters(f => ({ ...f, category: e.target.value }))}
                    className="text-sm px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white">
                    <option value="">All Categories</option>
                    <option value="administrative">Administrative</option>
                    <option value="technical">Technical</option>
                    <option value="temporary">Temporary</option>
                </select>
                {(filters.search || filters.status || filters.category) && (
                    <button onClick={() => setFilters({ search: '', status: '', category: '' })}
                        className="text-sm px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-500 transition">Clear</button>
                )}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-slate-50 border-b border-slate-100">
                            <tr>
                                {['ID', 'Name', 'Category', 'Department', 'Job Title', 'Grade', 'Entry Year', 'Contract End', 'Status', 'Actions'].map(h => (
                                    <th key={h} className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr><td colSpan={10} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
                            ) : staff.length === 0 ? (
                                <tr><td colSpan={10} className="px-5 py-10 text-center text-slate-400">No staff members found.</td></tr>
                            ) : staff.map(m => (
                                <tr key={m.identifier} className="hover:bg-slate-50 transition">
                                    <td className="px-4 py-4 font-mono text-xs text-amber-700 font-semibold whitespace-nowrap">{m.identifier}</td>
                                    <td className="px-4 py-4 font-medium text-slate-800 whitespace-nowrap">{m.first_name} {m.last_name}</td>
                                    <td className="px-4 py-4 text-slate-600 capitalize">{m.category?.replace(/_/g, ' ') || '—'}</td>
                                    <td className="px-4 py-4 text-slate-600">{m.department || '—'}</td>
                                    <td className="px-4 py-4 text-slate-600">{m.position || '—'}</td>
                                    <td className="px-4 py-4 text-slate-600">{m.grade || '—'}</td>
                                    <td className="px-4 py-4 text-slate-600">{m.entry_year || '—'}</td>
                                    <td className="px-4 py-4 text-slate-600">{m.contract_end_date ? m.contract_end_date.slice(0, 10) : '—'}</td>
                                    <td className="px-4 py-4"><StatusBadge status={m.status} /></td>
                                    <td className="px-4 py-4">
                                        <div className="flex gap-1.5 flex-wrap">
                                            <button onClick={() => setDetailRecord(m)}
                                                className="text-xs px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white transition font-medium">View</button>
                                            <button onClick={() => openEdit(m)}
                                                className="text-xs px-2.5 py-1.5 rounded-lg border border-amber-300 hover:bg-amber-50 text-amber-700 transition font-medium">Edit</button>
                                            {STATUS_TRANSITIONS[m.status]?.length > 0 && (
                                                <button onClick={() => { setStatusForm({ status: '', reason: '' }); setModal({ type: 'status', member: m }) }}
                                                    className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition font-medium">Status</button>
                                            )}
                                            <button onClick={() => openHistory(m)}
                                                className="text-xs px-2.5 py-1.5 rounded-lg border border-amber-200 hover:bg-amber-50 text-amber-600 transition font-medium">History</button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {!loading && <div className="px-5 py-3 border-t border-slate-100 text-xs text-slate-400">{staff.length} record(s)</div>}
            </div>

            {/* Detail Slide-over */}
            {detailRecord && (
                <DetailModal type="staff" data={detailRecord} onClose={() => setDetailRecord(null)} />
            )}

            {/* Add Modal */}
            {modal === 'add' && (
                <Modal title={editRecord ? `Edit Staff — ${editRecord.identifier}` : 'Enroll Staff Member'} onClose={() => { setModal(null); setEditRecord(null) }}>
                    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                        {apiError && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">⚠️ {apiError}</div>}

                        {/* Enroll mode toggle — only when not editing */}
                        {!editRecord && (
                            <div className="flex rounded-xl bg-slate-100 p-1 gap-1">
                                {['new', 'existing'].map(mode => (
                                    <button key={mode} type="button"
                                        onClick={() => { setEnrollMode(mode); setPersonSearch(''); setPersonResults([]); setSelectedPerson(null) }}
                                        className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${enrollMode === mode ? 'bg-white text-amber-700 shadow' : 'text-slate-500 hover:text-slate-700'
                                            }`}>
                                        {mode === 'new' ? '+ New Person' : '🔗 Existing Person'}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Existing person search */}
                        {!editRecord && enrollMode === 'existing' && (
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Search Person</label>
                                <div className="relative">
                                    <input value={personSearch} onChange={e => handlePersonSearch(e.target.value)}
                                        placeholder="Type name or email…"
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
                                    {personSearching && <span className="absolute right-3 top-2.5 text-slate-400 text-xs">Searching…</span>}
                                </div>
                                {personResults.length > 0 && !selectedPerson && (
                                    <div className="border border-slate-200 rounded-xl overflow-hidden max-h-40 overflow-y-auto">
                                        {personResults.map(p => (
                                            <button key={p.id} type="button" onClick={() => { setSelectedPerson(p); setPersonSearch(`${p.first_name} ${p.last_name}`); setPersonResults([]) }}
                                                className="w-full text-left px-4 py-2.5 hover:bg-amber-50 flex items-center gap-3 text-sm transition border-b border-slate-100 last:border-0">
                                                <div className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center text-amber-700 font-bold text-xs flex-shrink-0">
                                                    {p.first_name?.[0]}{p.last_name?.[0]}
                                                </div>
                                                <div>
                                                    <div className="font-medium text-slate-800">{p.first_name} {p.last_name}</div>
                                                    <div className="text-slate-400 text-xs">{p.email}</div>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {selectedPerson && (
                                    <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                                        <div className="w-9 h-9 bg-amber-200 rounded-full flex items-center justify-center text-amber-800 font-bold text-sm flex-shrink-0">
                                            {selectedPerson.first_name?.[0]}{selectedPerson.last_name?.[0]}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="font-semibold text-slate-800">{selectedPerson.first_name} {selectedPerson.last_name}</div>
                                            <div className="text-xs text-slate-500">{selectedPerson.email}</div>
                                        </div>
                                        <button type="button" onClick={() => { setSelectedPerson(null); setPersonSearch('') }}
                                            className="text-slate-400 hover:text-slate-600 text-xs">✕</button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Personal info — hidden when enrolling existing person */}
                        {(editRecord || enrollMode === 'new') && (<>
                            <SectionTitle>Personal Information</SectionTitle>
                            <div className="grid grid-cols-2 gap-3">
                                <FormField label="First Name" error={errors.first_name} required>
                                    <input name="first_name" value={form.first_name} onChange={handleChange} className={inputCls(errors.first_name)} placeholder="Ahmed" />
                                </FormField>
                                <FormField label="Last Name" error={errors.last_name} required>
                                    <input name="last_name" value={form.last_name} onChange={handleChange} className={inputCls(errors.last_name)} placeholder="Benali" />
                                </FormField>
                                <FormField label="Date of Birth" error={errors.date_of_birth} required>
                                    <input type="date" name="date_of_birth" value={form.date_of_birth} onChange={handleChange} max="2010-12-31" className={inputCls(errors.date_of_birth)} />
                                </FormField>
                                <FormField label="Gender" error={errors.gender} required>
                                    <select name="gender" value={form.gender} onChange={handleChange} className={inputCls(errors.gender)}>
                                        <option value="">Select…</option><option>Male</option><option>Female</option>
                                    </select>
                                </FormField>
                                <FormField label="Email" error={errors.email} required>
                                    <input type="email" name="email" value={form.email} onChange={handleChange} className={inputCls(errors.email)} placeholder="email@example.com" />
                                </FormField>
                                <FormField label="Phone (10 digits)" error={errors.phone_number}>
                                    <input name="phone_number" value={form.phone_number} onChange={handleChange} className={inputCls(errors.phone_number)} placeholder="0700000000" maxLength={10} />
                                </FormField>
                                <FormField label="Nationality">
                                    <input name="nationality" value={form.nationality} onChange={handleChange} className={inputCls()} />
                                </FormField>
                                <FormField label="Place of Birth">
                                    <input name="place_of_birth" value={form.place_of_birth} onChange={handleChange} className={inputCls()} />
                                </FormField>
                            </div>

                            {/* end personal info conditional */}
                        </>
                        )}

                        <SectionTitle>Position Details</SectionTitle>
                        <div className="grid grid-cols-2 gap-3">
                            <FormField label="Category">
                                <select name="category" value={form.category} onChange={handleChange} className={inputCls()}>
                                    <option value="administrative">Administrative</option>
                                    <option value="technical">Technical</option>
                                    <option value="temporary">Temporary</option>
                                </select>
                            </FormField>
                            <FormField label="Department / Service">
                                <input name="department" value={form.department} onChange={handleChange} className={inputCls()} placeholder="Student Affairs" />
                            </FormField>
                            <FormField label="Job Title">
                                <input name="position" value={form.position} onChange={handleChange} className={inputCls()} placeholder="Administrative Officer" />
                            </FormField>
                            <FormField label="Grade">
                                <input name="grade" value={form.grade} onChange={handleChange} className={inputCls()} placeholder="Grade 7 / Category A" />
                            </FormField>
                            <FormField label="Date of Entry to University">
                                <input type="date" name="entry_date" value={form.entry_date} onChange={handleChange} className={inputCls()} />
                            </FormField>
                        </div>

                        <SectionTitle>Contract</SectionTitle>
                        <div className="grid grid-cols-2 gap-3">
                            <FormField label="Contract Start">
                                <input type="date" name="contract_start_date" value={form.contract_start_date} onChange={handleChange} className={inputCls()} />
                            </FormField>
                            <FormField label="Contract End">
                                <input type="date" name="contract_end_date" value={form.contract_end_date} onChange={handleChange} className={inputCls()} />
                            </FormField>
                        </div>

                        <div className="flex gap-3 pt-3">
                            <button type="submit" disabled={saving} className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white py-2.5 rounded-xl font-semibold transition text-sm">
                                {saving ? 'Saving…' : editRecord ? 'Save Changes' : 'Enroll Staff Member'}
                            </button>
                            <button type="button" onClick={() => { setModal(null); setEditRecord(null); setEnrollMode('new'); setSelectedPerson(null); setPersonSearch(''); setPersonResults([]) }} className="px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-semibold transition text-sm">Cancel</button>
                        </div>
                    </form>
                </Modal>
            )}

            {modal?.type === 'status' && (
                <Modal title={`Change Status — ${modal.member.identifier}`} onClose={() => setModal(null)}>
                    <form onSubmit={handleStatusChange} className="space-y-4">
                        <p className="text-sm text-slate-600">Current: <StatusBadge status={modal.member.status} /></p>
                        <FormField label="New Status" required>
                            <select value={statusForm.status} onChange={e => setStatusForm({ ...statusForm, status: e.target.value })} className={inputCls()} required>
                                <option value="">Select…</option>
                                {STATUS_TRANSITIONS[modal.member.status]?.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </FormField>
                        <FormField label="Reason">
                            <input value={statusForm.reason} onChange={e => setStatusForm({ ...statusForm, reason: e.target.value })} className={inputCls()} />
                        </FormField>
                        <div className="flex gap-3 pt-2">
                            <button type="submit" disabled={saving || !statusForm.status} className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white py-2.5 rounded-xl font-semibold transition text-sm">{saving ? 'Saving…' : 'Update Status'}</button>
                            <button type="button" onClick={() => setModal(null)} className="px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-semibold transition text-sm">Cancel</button>
                        </div>
                    </form>
                </Modal>
            )}

            {modal === 'history' && (
                <Modal title={`Status History — ${selectedMember?.identifier}`} onClose={() => setModal(null)}>
                    {history.length === 0 ? (
                        <p className="text-center text-slate-400 py-6">No history yet.</p>
                    ) : (
                        <div className="space-y-3">
                            {history.map((h, i) => (
                                <div key={i} className="p-3 bg-slate-50 rounded-xl">
                                    <div className="flex items-center gap-2">
                                        <StatusBadge status={h.old_status} />
                                        <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
                                        <StatusBadge status={h.new_status} />
                                    </div>
                                    {h.reason && <p className="text-xs text-slate-500 mt-1">Reason: {h.reason}</p>}
                                    <p className="text-xs text-slate-400 mt-0.5">By {h.changed_by} · {new Date(h.changed_at).toLocaleString()}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </Modal>
            )}
        </div>
    )
}
