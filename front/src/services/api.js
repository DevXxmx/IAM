import axios from 'axios'

const api = axios.create({
    baseURL: 'http://localhost:3000/api',
    headers: { 'Content-Type': 'application/json' },
})

// ── Persons ────────────────────────────────────────
export const getPersons = (params) => api.get('/persons', { params })
export const getPersonById = (id) => api.get(`/persons/${id}`)
export const createPerson = (data) => api.post('/persons', data)
export const updatePerson = (id, data) => api.put(`/persons/${id}`, data)
export const deletePerson = (id) => api.delete(`/persons/${id}`)

// ── Students ───────────────────────────────────────
export const getStudents = (params) => api.get('/students', { params })
export const getStudentByIdentifier = (id) => api.get(`/students/${id}`)
export const createStudent = (data) => api.post('/students', data)
export const updateStudent = (id, data) => api.put(`/students/${id}`, data)
export const updateStudentStatus = (id, data) => api.patch(`/students/${id}/status`, data)
export const addStudentRole = (person_id, data) => api.post(`/students/add-role/${person_id}`, data)

// ── Faculty ────────────────────────────────────────
export const getFaculty = (params) => api.get('/faculty', { params })
export const getFacultyByIdentifier = (id) => api.get(`/faculty/${id}`)
export const createFaculty = (data) => api.post('/faculty', data)
export const updateFaculty = (id, data) => api.put(`/faculty/${id}`, data)
export const updateFacultyStatus = (id, data) => api.patch(`/faculty/${id}/status`, data)
export const addFacultyRole = (person_id, data) => api.post(`/faculty/add-role/${person_id}`, data)

// ── Staff ──────────────────────────────────────────
export const getStaff = (params) => api.get('/staff', { params })
export const getStaffByIdentifier = (id) => api.get(`/staff/${id}`)
export const createStaff = (data) => api.post('/staff', data)
export const updateStaff = (id, data) => api.put(`/staff/${id}`, data)
export const updateStaffStatus = (id, data) => api.patch(`/staff/${id}/status`, data)
export const addStaffRole = (person_id, data) => api.post(`/staff/add-role/${person_id}`, data)

// ── External ───────────────────────────────────────
export const getExternal = (params) => api.get('/external', { params })
export const getExternalByIdentifier = (id) => api.get(`/external/${id}`)
export const createExternal = (data) => api.post('/external', data)
export const updateExternal = (id, data) => api.put(`/external/${id}`, data)
export const updateExternalStatus = (id, data) => api.patch(`/external/${id}/status`, data)
export const addExternalRole = (person_id, data) => api.post(`/external/add-role/${person_id}`, data)

// ── Search & Stats ────────────────────────────────
export const globalSearch = (params) => api.get('/search', { params })
export const getStats = () => api.get('/stats')
export const getExpiringContracts = (days) => api.get('/stats/expiring-contracts', { params: { days } })
export const getDualRoles = () => api.get('/stats/dual-roles')
export const getStatusHistory = (role, identifier) => api.get(`/history/${role}/${identifier}`)

export default api
