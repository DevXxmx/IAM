import { useState, useEffect, useCallback, useRef } from 'react'
import { getFaculty, createFaculty, updateFaculty, updateFacultyStatus, getStatusHistory, addFacultyRole } from '../services/api'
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
    // Faculty specific
    category: 'tenured', entry_year: new Date().getFullYear(),
    faculty: '', department: '', secondary_departments: '',
    appointment_start_date: '',
    // Professional info
    rank: '', specialization: '', research_areas: '',
    phd_institution: '', habilitation: false,
    office_building: '', office_floor: '', office_room: '',
    teaching_hours: '',
    // Contract
    contract_type: 'permanent',
    contract_start_date: '', contract_end_date: '',
}

const STATUS_TRANSITIONS = {
    pending: ['active'], active: ['suspended', 'inactive'],
    suspended: ['active'], inactive: ['archived'], archived: [],
}

const SectionTitle = ({ children }) => (
    <p className="text-xs text-slate-400 uppercase font-bold tracking-widest pt-3 pb-1 border-t border-slate-100">{children}</p>
)

export default function Faculty() {
    const [members, setMembers] = useState([])
    const [loading, setLoading] = useState(true)
    const [filters, setFilters] = useState({ status: '', category: '', rank: '', department: '', search: '' })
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

    const fetchFaculty = useCallback(() => {
        setLoading(true)
        const params = {}
        if (filters.search) params.search = filters.search
        if (filters.status) params.status = filters.status
        if (filters.category) params.category = filters.category
        if (filters.rank) params.rank = filters.rank
        if (filters.department) params.department = filters.department
        getFaculty(params)
            .then(r => setMembers(r.data.data))
            .catch(console.error)
            .finally(() => setLoading(false))
    }, [filters])

    useEffect(() => { fetchFaculty() }, [fetchFaculty])

    // Person live search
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
            category: m.category || 'tenured',
            entry_year: m.entry_year || new Date().getFullYear(),
            faculty: m.faculty || '', department: m.department || '',
            secondary_departments: m.secondary_departments || '',
            appointment_start_date: m.appointment_start_date?.slice(0, 10) || '',
            rank: m.rank || '', specialization: m.specialization || '',
            research_areas: m.research_areas || '', phd_institution: m.phd_institution || '',
            habilitation: m.habilitation || false,
            office_building: '', office_floor: '', office_room: '',
            office_location: m.office_location || '',
            teaching_hours: m.teaching_hours || '',
            contract_type: m.contract_type || 'permanent',
            contract_start_date: m.contract_start_date?.slice(0, 10) || '',
            contract_end_date: m.contract_end_date?.slice(0, 10) || '',
        })
        setErrors({})
        setApiError(null)
        setModal('add')
    }

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target
        const val = type === 'checkbox' ? checked : value
        const next = { ...form, [name]: val }
        setForm(next)
        const errs = validatePersonBase(next)
        setErrors(prev => ({ ...prev, [name]: errs[name] }))
    }

    const buildOfficeLocation = (f) =>
        f.office_location ||
        [f.office_building, f.office_floor && `Floor ${f.office_floor}`, f.office_room]
            .filter(Boolean).join(', ') || null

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
                await updateFaculty(editRecord.identifier, {
                    faculty: form.faculty, department: form.department,
                    secondary_departments: form.secondary_departments || null,
                    appointment_start_date: form.appointment_start_date || null,
                    rank: form.rank || null,
                    specialization: form.specialization,
                    research_areas: form.research_areas,
                    phd_institution: form.phd_institution,
                    habilitation: form.habilitation,
                    teaching_hours: form.teaching_hours || null,
                    contract_type: form.contract_type,
                    office_location: buildOfficeLocation(form),
                    contract_start_date: form.contract_start_date || null,
                    contract_end_date: form.contract_end_date || null,
                })
            } else if (enrollMode === 'existing' && selectedPerson) {
                await addFacultyRole(selectedPerson.id, {
                    category: form.category,
                    entry_year: form.entry_year,
                    faculty: form.faculty, department: form.department,
                    secondary_departments: form.secondary_departments || null,
                    appointment_start_date: form.appointment_start_date || null,
                    rank: form.rank || null,
                    specialization: form.specialization || null,
                    research_areas: form.research_areas || null,
                    phd_institution: form.phd_institution || null,
                    habilitation: form.habilitation,
                    teaching_hours: form.teaching_hours || null,
                    contract_type: form.contract_type,
                    office_location: buildOfficeLocation(form),
                    contract_start_date: form.contract_start_date || null,
                    contract_end_date: form.contract_end_date || null,
                })
            } else {
                const payload = {
                    ...form,
                    rank: form.rank || null,
                    teaching_hours: form.teaching_hours || null,
                    secondary_departments: form.secondary_departments || null,
                    appointment_start_date: form.appointment_start_date || null,
                    office_location: buildOfficeLocation(form),
                }
                await createFaculty(payload)
            }
            setModal(null)
            setEditRecord(null)
            fetchFaculty()
        } catch (err) {
            setApiError(err.response?.data?.message || (editRecord ? 'Failed to update' : 'Failed to enroll faculty member'))
        } finally {
            setSaving(false)
        }
    }

    const handleStatusChange = async (e) => {
        e.preventDefault()
        setSaving(true)
        try {
            await updateFacultyStatus(modal.member.identifier, statusForm)
            setModal(null)
            fetchFaculty()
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
            const r = await getStatusHistory('faculty', m.identifier)
            setHistory(r.data.data)
        } catch { setHistory([]) }
    }

    return (
        <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800">Faculty</h1>
                    <p className="text-slate-500 mt-0.5">Teaching and research staff management</p>
                </div>
                <button onClick={openEnroll}
                    className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-semibold shadow-md transition text-sm">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    Enroll Faculty
                </button>
            </div>

            <div className="flex flex-wrap gap-3 mb-4">
                <div className="relative">
                    <svg className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    <input value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
                        placeholder="Search name or email…"
                        className="text-sm pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white w-56" />
                </div>
                <select value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
                    className="text-sm px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white">
                    <option value="">All Statuses</option>
                    {['pending', 'active', 'suspended', 'inactive', 'archived'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={filters.category} onChange={e => setFilters(f => ({ ...f, category: e.target.value }))}
                    className="text-sm px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white">
                    <option value="">All Categories</option>
                    <option value="tenured">Tenured</option>
                    <option value="adjunct_part_time">Adjunct / Part-time</option>
                    <option value="visiting_researcher">Visiting Researcher</option>
                </select>
                <select value={filters.rank} onChange={e => setFilters(f => ({ ...f, rank: e.target.value }))}
                    className="text-sm px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white">
                    <option value="">All Ranks</option>
                    <option value="professor">Professor</option>
                    <option value="associate_professor">Associate Professor</option>
                    <option value="assistant_professor">Assistant Professor</option>
                    <option value="lecturer">Lecturer</option>
                    <option value="researcher">Researcher</option>
                </select>
                <input value={filters.department} onChange={e => setFilters(f => ({ ...f, department: e.target.value }))}
                    placeholder="Filter by department…"
                    className="text-sm px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white w-52" />
                {(filters.search || filters.status || filters.category || filters.rank || filters.department) && (
                    <button onClick={() => setFilters({ search: '', status: '', category: '', rank: '', department: '' })}
                        className="text-sm px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-500 transition">
                        Clear filters
                    </button>
                )}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-slate-50 border-b border-slate-100">
                            <tr>
                                {['ID', 'Name', 'Rank', 'Dept.', 'Category', 'Contract', 'Contract End', 'HAB', 'Status', 'Actions'].map(h => (
                                    <th key={h} className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr><td colSpan={10} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
                            ) : members.length === 0 ? (
                                <tr><td colSpan={10} className="px-5 py-10 text-center text-slate-400">No faculty members found.</td></tr>
                            ) : members.map(m => (
                                <tr key={m.identifier} className="hover:bg-slate-50 transition">
                                    <td className="px-4 py-4 font-mono text-xs text-emerald-700 font-semibold whitespace-nowrap">{m.identifier}</td>
                                    <td className="px-4 py-4 font-medium text-slate-800 whitespace-nowrap">{m.first_name} {m.last_name}</td>
                                    <td className="px-4 py-4 text-slate-600 capitalize whitespace-nowrap">{m.rank?.replace(/_/g, ' ') || '—'}</td>
                                    <td className="px-4 py-4 text-slate-600">{m.department || '—'}</td>
                                    <td className="px-4 py-4 text-slate-600 capitalize whitespace-nowrap">{m.category?.replace(/_/g, ' ') || '—'}</td>
                                    <td className="px-4 py-4 text-slate-600 capitalize whitespace-nowrap">{m.contract_type?.replace(/_/g, ' ') || '—'}</td>
                                    <td className="px-4 py-4 text-slate-600">{m.contract_end_date ? m.contract_end_date.slice(0, 10) : '—'}</td>
                                    <td className="px-4 py-4">
                                        {m.habilitation ? <span className="bg-emerald-100 text-emerald-700 text-xs px-2 py-0.5 rounded-full font-medium">Yes</span> : <span className="text-slate-400 text-xs">No</span>}
                                    </td>
                                    <td className="px-4 py-4"><StatusBadge status={m.status} /></td>
                                    <td className="px-4 py-4">
                                        <div className="flex gap-1.5 flex-wrap">
                                            <button onClick={() => setDetailRecord(m)}
                                                className="text-xs px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition font-medium">View</button>
                                            <button onClick={() => openEdit(m)}
                                                className="text-xs px-2.5 py-1.5 rounded-lg border border-emerald-300 hover:bg-emerald-50 text-emerald-700 transition font-medium">Edit</button>
                                            {STATUS_TRANSITIONS[m.status]?.length > 0 && (
                                                <button onClick={() => { setStatusForm({ status: '', reason: '' }); setModal({ type: 'status', member: m }) }}
                                                    className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition font-medium">Status</button>
                                            )}
                                            <button onClick={() => openHistory(m)}
                                                className="text-xs px-2.5 py-1.5 rounded-lg border border-emerald-200 hover:bg-emerald-50 text-emerald-600 transition font-medium">History</button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {!loading && <div className="px-5 py-3 border-t border-slate-100 text-xs text-slate-400">{members.length} record(s)</div>}
            </div>

            {/* Detail Slide-over */}
            {detailRecord && (
                <DetailModal type="faculty" data={detailRecord} onClose={() => setDetailRecord(null)} />
            )}

            {/* Enroll / Edit Modal */}
            {modal === 'add' && (
                <Modal title={editRecord ? `Edit Faculty — ${editRecord.identifier}` : 'Enroll Faculty Member'} onClose={() => { setModal(null); setEditRecord(null) }}>
                    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                        {apiError && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">⚠️ {apiError}</div>}

                        {/* Mode toggle — only shown when creating */}
                        {!editRecord && (
                            <div className="flex rounded-xl overflow-hidden border border-slate-200 mb-1">
                                <button type="button"
                                    onClick={() => { setEnrollMode('new'); setSelectedPerson(null); setPersonSearch(''); setPersonResults([]) }}
                                    className={`flex-1 py-2 text-sm font-semibold transition ${enrollMode === 'new' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'}`}>
                                    + New Person
                                </button>
                                <button type="button"
                                    onClick={() => setEnrollMode('existing')}
                                    className={`flex-1 py-2 text-sm font-semibold transition ${enrollMode === 'existing' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'}`}>
                                    🔍 Existing Person
                                </button>
                            </div>
                        )}

                        {/* Existing-person search */}
                        {enrollMode === 'existing' && !editRecord && (
                            <div className="space-y-2">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest pb-1 border-b border-slate-100">Find Person</p>
                                <div className="relative">
                                    <input
                                        value={personSearch}
                                        onChange={e => handlePersonSearch(e.target.value)}
                                        placeholder="Search by name or email…"
                                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                                    />
                                    {personSearching && (
                                        <svg className="absolute right-3 top-2.5 w-4 h-4 animate-spin text-emerald-400" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                        </svg>
                                    )}
                                </div>
                                {personResults.length > 0 && !selectedPerson && (
                                    <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 max-h-48 overflow-y-auto shadow-sm">
                                        {personResults.map(p => (
                                            <button key={p.id} type="button"
                                                onClick={() => { setSelectedPerson(p); setPersonSearch(`${p.first_name} ${p.last_name}`); setPersonResults([]) }}
                                                className="w-full text-left px-3 py-2.5 hover:bg-emerald-50 transition flex items-center justify-between gap-2 text-sm">
                                                <span>
                                                    <span className="font-medium text-slate-800">{p.first_name} {p.last_name}</span>
                                                    <span className="ml-2 text-slate-400 text-xs">{p.email}</span>
                                                </span>
                                                <span className="text-xs text-emerald-500 font-mono">#{p.id}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {selectedPerson && (
                                    <div className="flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                                        <div className="w-9 h-9 bg-emerald-600 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                                            {selectedPerson.first_name?.[0]}{selectedPerson.last_name?.[0]}
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-sm font-semibold text-slate-800">{selectedPerson.first_name} {selectedPerson.last_name}</p>
                                            <p className="text-xs text-slate-500">{selectedPerson.email} · ID #{selectedPerson.id}</p>
                                        </div>
                                        <button type="button" onClick={() => { setSelectedPerson(null); setPersonSearch('') }}
                                            className="text-slate-400 hover:text-red-500 transition text-lg leading-none">✕</button>
                                    </div>
                                )}
                                {personSearch && personResults.length === 0 && !personSearching && !selectedPerson && (
                                    <p className="text-xs text-slate-400 text-center py-1">No persons found</p>
                                )}
                            </div>
                        )}

                        {/* Personal Information — hidden in existing-person mode */}
                        {(enrollMode === 'new' || editRecord) && (
                            <>
                                <SectionTitle>Personal Information</SectionTitle>
                                <div className="grid grid-cols-2 gap-3">
                                    <FormField label="First Name" error={errors.first_name} required>
                                        <input name="first_name" value={form.first_name} onChange={handleChange} className={inputCls(errors.first_name)} placeholder="Ahmed" />
                                    </FormField>
                                    <FormField label="Last Name" error={errors.last_name} required>
                                        <input name="last_name" value={form.last_name} onChange={handleChange} className={inputCls(errors.last_name)} placeholder="Benali" />
                                    </FormField>
                                    <FormField label="Date of Birth" error={errors.date_of_birth} required>
                                        <input type="date" name="date_of_birth" value={form.date_of_birth} onChange={handleChange} max="2005-12-31" className={inputCls(errors.date_of_birth)} />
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
                                        <input name="nationality" value={form.nationality} onChange={handleChange} className={inputCls()} placeholder="Algerian" />
                                    </FormField>
                                    <FormField label="Place of Birth">
                                        <input name="place_of_birth" value={form.place_of_birth} onChange={handleChange} className={inputCls()} placeholder="Batna" />
                                    </FormField>
                                </div>
                            </>
                        )}

                        {/* Professional fields — shown for both modes once person is selected */}
                        {(enrollMode === 'new' || editRecord || selectedPerson) && (
                            <>
                                <SectionTitle>Professional Information</SectionTitle>
                                <div className="grid grid-cols-2 gap-3">
                                    <FormField label="Rank">
                                        <select name="rank" value={form.rank} onChange={handleChange} className={inputCls()}>
                                            <option value="">Select…</option>
                                            <option value="professor">Professor</option>
                                            <option value="associate_professor">Associate Professor</option>
                                            <option value="assistant_professor">Assistant Professor</option>
                                            <option value="lecturer">Lecturer</option>
                                            <option value="researcher">Researcher</option>
                                        </select>
                                    </FormField>
                                    <FormField label="Employment Category">
                                        <select name="category" value={form.category} onChange={handleChange} className={inputCls()}>
                                            <option value="tenured">Tenured</option>
                                            <option value="adjunct_part_time">Adjunct / Part-time</option>
                                            <option value="visiting_researcher">Visiting Researcher</option>
                                        </select>
                                    </FormField>
                                    <FormField label="Appointment Start Date">
                                        <input type="date" name="appointment_start_date" value={form.appointment_start_date} onChange={handleChange} className={inputCls()} />
                                    </FormField>
                                    <FormField label="Entry Year">
                                        <input type="number" name="entry_year" value={form.entry_year} onChange={handleChange} className={inputCls()} min="1950" max="2100" />
                                    </FormField>
                                    <FormField label="Primary Department">
                                        <input name="department" value={form.department} onChange={handleChange} className={inputCls()} placeholder="Computer Science" />
                                    </FormField>
                                    <FormField label="Faculty / School">
                                        <input name="faculty" value={form.faculty} onChange={handleChange} className={inputCls()} placeholder="Faculty of Science" />
                                    </FormField>
                                    <FormField label="Secondary Departments">
                                        <input name="secondary_departments" value={form.secondary_departments} onChange={handleChange} className={inputCls()} placeholder="e.g. Mathematics, Physics" />
                                    </FormField>
                                    <FormField label="Specialization">
                                        <input name="specialization" value={form.specialization} onChange={handleChange} className={inputCls()} placeholder="Artificial Intelligence" />
                                    </FormField>
                                    <FormField label="Research Areas">
                                        <input name="research_areas" value={form.research_areas} onChange={handleChange} className={inputCls()} placeholder="ML, NLP…" />
                                    </FormField>
                                    <FormField label="PhD Institution">
                                        <input name="phd_institution" value={form.phd_institution} onChange={handleChange} className={inputCls()} placeholder="University of…" />
                                    </FormField>
                                    <FormField label="Teaching Hours / Week">
                                        <input type="number" name="teaching_hours" value={form.teaching_hours} onChange={handleChange} className={inputCls()} min="0" max="40" placeholder="12" />
                                    </FormField>
                                </div>

                                <label className="flex items-center gap-2 text-sm text-slate-700 mt-1">
                                    <input type="checkbox" name="habilitation" checked={form.habilitation} onChange={handleChange} className="rounded accent-emerald-600" />
                                    Habilitation to Supervise Research (HDR)
                                </label>

                                <SectionTitle>Office Location</SectionTitle>
                                <div className="grid grid-cols-3 gap-3">
                                    <FormField label="Building">
                                        <input name="office_building" value={form.office_building} onChange={handleChange} className={inputCls()} placeholder="Block A" />
                                    </FormField>
                                    <FormField label="Floor">
                                        <input name="office_floor" value={form.office_floor} onChange={handleChange} className={inputCls()} placeholder="2" />
                                    </FormField>
                                    <FormField label="Room">
                                        <input name="office_room" value={form.office_room} onChange={handleChange} className={inputCls()} placeholder="204" />
                                    </FormField>
                                </div>

                                <SectionTitle>Contract Details</SectionTitle>
                                <div className="grid grid-cols-2 gap-3">
                                    <FormField label="Contract Type">
                                        <select name="contract_type" value={form.contract_type} onChange={handleChange} className={inputCls()}>
                                            <option value="permanent">Permanent</option>
                                            <option value="fixed_term">Fixed-term</option>
                                            <option value="hourly">Hourly</option>
                                            <option value="visiting">Visiting</option>
                                        </select>
                                    </FormField>
                                    <FormField label="Contract Start Date">
                                        <input type="date" name="contract_start_date" value={form.contract_start_date} onChange={handleChange} className={inputCls()} />
                                    </FormField>
                                    <FormField label="Contract End Date">
                                        <input type="date" name="contract_end_date" value={form.contract_end_date} onChange={handleChange} className={inputCls()} />
                                    </FormField>
                                </div>
                            </>
                        )}

                        <div className="flex gap-3 pt-3">
                            <button type="submit" disabled={saving} className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white py-2.5 rounded-xl font-semibold transition text-sm">
                                {saving ? 'Saving…' : editRecord ? 'Save Changes' : enrollMode === 'existing' ? 'Enroll Existing Person' : 'Enroll Faculty Member'}
                            </button>
                            <button type="button" onClick={() => { setModal(null); setEditRecord(null); setEnrollMode('new'); setSelectedPerson(null); setPersonSearch(''); setPersonResults([]) }} className="px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-semibold transition text-sm">Cancel</button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Status Change Modal */}
            {modal?.type === 'status' && (
                <Modal title={`Change Status — ${modal.member.identifier}`} onClose={() => setModal(null)}>
                    <form onSubmit={handleStatusChange} className="space-y-4">
                        <p className="text-sm text-slate-600">Current: <StatusBadge status={modal.member.status} /></p>
                        <FormField label="New Status" required>
                            <select value={statusForm.status} onChange={e => setStatusForm({ ...statusForm, status: e.target.value })} className={inputCls()} required>
                                <option value="">Select…</option>
                                {STATUS_TRANSITIONS[modal.member.status]?.map(s => <option key={s} value={s} className="capitalize">{s}</option>)}
                            </select>
                        </FormField>
                        <FormField label="Reason">
                            <input value={statusForm.reason} onChange={e => setStatusForm({ ...statusForm, reason: e.target.value })} className={inputCls()} placeholder="Optional reason…" />
                        </FormField>
                        <div className="flex gap-3 pt-2">
                            <button type="submit" disabled={saving || !statusForm.status} className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white py-2.5 rounded-xl font-semibold transition text-sm">
                                {saving ? 'Saving…' : 'Update Status'}
                            </button>
                            <button type="button" onClick={() => setModal(null)} className="px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-semibold transition text-sm">Cancel</button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Status History Modal */}
            {modal === 'history' && (
                <Modal title={`Status History — ${selectedMember?.identifier}`} onClose={() => setModal(null)}>
                    {history.length === 0 ? (
                        <p className="text-center text-slate-400 py-6">No history yet.</p>
                    ) : (
                        <div className="space-y-3">
                            {history.map((h, i) => (
                                <div key={i} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2">
                                            <StatusBadge status={h.old_status} />
                                            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
                                            <StatusBadge status={h.new_status} />
                                        </div>
                                        {h.reason && <p className="text-xs text-slate-500 mt-1">Reason: {h.reason}</p>}
                                        <p className="text-xs text-slate-400 mt-0.5">By {h.changed_by} · {new Date(h.changed_at).toLocaleString()}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Modal>
            )}
        </div>
    )
}
