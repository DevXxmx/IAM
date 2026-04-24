const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { sendOTP, sendResetToken, sendConfirmationEmail, sendAccountLocked } = require('../utils/mailjet');
const { validatePassword } = require('../utils/passwordPolicy');

const getLevel = (type, user) => {
    if (type === 'students' || type === 'external_members') return 'L1';
    if (type === 'faculty_members') return 'L2';
    if (type === 'staff_members') { 
        return user.is_it_admin ? 'L4' : 'L2';
    }
    return 'L1';
};

const generateToken = (user, type) => {
    return jwt.sign(
        { person_id: user.person_id, role_id: user.role_id, role: type, token_version: user.token_version },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN }
    );
};

const logLoginAttempt = async (user, type, status, req) => {
    const ip = req.ip || req.connection.remoteAddress;
    const ua = req.headers['user-agent'];
    await pool.query(
        `INSERT INTO login_history (person_id, role_type, role_id, ip_address, user_agent, status)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [user.person_id, type, user.role_id, ip, ua, status]
    );
};

const AuthController = {
    /**
     * Step 1: Initiate Login
     */
    initiateLogin: async (req, res) => {
        const { email, type } = req.body;

        try {
            const query = `
                SELECT p.id as person_id, t.id as role_id, t.is_first_login, t.failed_attempts, t.locked_until,
                       ${type === 'staff_members' ? 't.is_it_admin,' : ''} t.password
                FROM person p
                JOIN ${type} t ON t.person_id = p.id
                WHERE p.email = $1
            `;
            const result = await pool.query(query, [email]);

            if (result.rows.length === 0) {
                return res.status(404).json({ message: 'User not found.' });
            }

            const user = result.rows[0];

            // Check if locked
            if (user.locked_until && new Date() < new Date(user.locked_until)) {
                return res.status(403).json({ 
                    message: `Account is locked. Try again after ${new Date(user.locked_until).toLocaleTimeString()}.` 
                });
            }

            const level = getLevel(type, user);

            if (user.is_first_login) {
                const otp = Math.floor(100000 + Math.random() * 900000).toString();
                const expiry = new Date(Date.now() + 10 * 60 * 1000);

                await pool.query(
                    `UPDATE ${type} SET otp_code = $1, otp_expiry = $2 WHERE id = $3`,
                    [otp, expiry, user.role_id]
                );

                await sendOTP(email, otp);
                return res.json({ isFirstLogin: true, level, message: 'OTP sent.' });
            }

            return res.json({ isFirstLogin: false, level, message: 'Please enter password.' });

        } catch (err) {
            console.error('Init login error:', err);
            res.status(500).json({ message: 'Server erro.' });
        }
    },

    /**
     * Step 2: Password Check
     */
    loginWithPassword: async (req, res) => {
        const { email, type, password } = req.body;

        try {
            const query = `
                SELECT p.id as person_id, p.email, t.id as role_id, t.password, t.failed_attempts, t.locked_until, t.token_version,
                       ${type === 'staff_members' ? 't.is_it_admin,' : ''} t.is_first_login
                FROM person p
                JOIN ${type} t ON t.person_id = p.id
                WHERE p.email = $1
            `;
            const result = await pool.query(query, [email]);

            if (result.rows.length === 0) return res.status(401).json({ message: 'Invalid credentials.' });

            const user = result.rows[0];

            // Check if locked
            if (user.locked_until && new Date() < new Date(user.locked_until)) {
                await logLoginAttempt(user, type, 'locked', req);
                return res.status(403).json({ message: 'Account is locked.' });
            }

            const isMatch = await bcrypt.compare(password, user.password);
            
            if (!isMatch) {
                const attempts = user.failed_attempts + 1;
                let locked_until = null;
                if (attempts >= 5) {
                    locked_until = new Date(Date.now() + 30 * 60 * 1000);
                }
                await pool.query(
                    `UPDATE ${type} SET failed_attempts = $1, locked_until = $2 WHERE id = $3`,
                    [attempts, locked_until, user.role_id]
                );
                await logLoginAttempt(user, type, 'failed', req);

                if (attempts >= 5) {
                    // Fire and forget — don't block the response
                    sendAccountLocked(email).catch(() => {});
                    return res.status(401).json({ message: 'Account locked for 30 mins due to too many failed attempts.' });
                }
                return res.status(401).json({ message: `Invalid password. ${5 - attempts} attempt(s) remaining.` });
            }

            // Success: Reset failed attempts
            await pool.query(
                `UPDATE ${type} SET failed_attempts = 0, locked_until = NULL WHERE id = $1`,
                [user.role_id]
            );
            await logLoginAttempt(user, type, 'success', req);

            const level = getLevel(type, user);

            if (level === 'L1') {
                const token = generateToken(user, type);
                return res.json({ token, user: { email: user.email, role: type, level } });
            }

            const otp = Math.floor(100000 + Math.random() * 900000).toString();
            const expiry = new Date(Date.now() + 10 * 60 * 1000);
            await pool.query(
                `UPDATE ${type} SET otp_code = $1, otp_expiry = $2 WHERE id = $3`,
                [otp, expiry, user.role_id]
            );
            await sendOTP(email, otp);

            res.json({ requiresOTP: true, level, message: 'OTP sent for second factor.' });

        } catch (err) {
            console.error('Password login error:', err);
            res.status(500).json({ message: 'Server error.' });
        }
    },

    /**
     * Forgot Password
     */
    forgotPassword: async (req, res) => {
        const { email, type } = req.body;
        try {
            const query = `SELECT t.id FROM person p JOIN ${type} t ON t.person_id = p.id WHERE p.email = $1`;
            const result = await pool.query(query, [email]);

            if (result.rows.length === 0) return res.status(404).json({ message: 'User not found.' });

            const token = crypto.randomBytes(32).toString('hex');
            const expiry = new Date(Date.now() + 3600000); // 1 hour

            await pool.query(
                `UPDATE ${type} SET reset_token = $1, reset_token_expiry = $2 WHERE id = $3`,
                [token, expiry, result.rows[0].id]
            );

            await sendResetToken(email, token);
            res.json({ message: 'Reset link sent to your email.' });
        } catch (err) {
            console.error('Forgot password error:', err);
            res.status(500).json({ message: 'Server error.' });
        }
    },

    /**
     * Reset Password
     */
    resetPassword: async (req, res) => {
        const { email, type, token, newPassword } = req.body;
        try {
            const query = `
                SELECT t.id, t.reset_token, t.reset_token_expiry, t.token_version,
                       p.first_name, p.last_name, p.email as person_email, p.date_of_birth
                FROM person p JOIN ${type} t ON t.person_id = p.id WHERE p.email = $1
            `;
            const result = await pool.query(query, [email]);

            if (result.rows.length === 0) return res.status(404).json({ message: 'User not found.' });

            const user = result.rows[0];

            if (user.reset_token !== token || new Date() > new Date(user.reset_token_expiry)) {
                return res.status(400).json({ message: 'Invalid or expired reset token.' });
            }

            // Password policy
            const { valid, errors } = validatePassword(newPassword, {
                firstName: user.first_name,
                lastName: user.last_name,
                email: user.person_email,
                dateOfBirth: user.date_of_birth,
            });
            if (!valid) return res.status(400).json({ message: errors[0], errors });

            // Check Password History (last 5)
            const historyQuery = `
                SELECT password_hash FROM password_history 
                WHERE person_id = (SELECT person_id FROM ${type} WHERE id = $1)
                ORDER BY created_at DESC LIMIT 5
            `;
            const history = await pool.query(historyQuery, [user.id]);
            
            for (const row of history.rows) {
                if (await bcrypt.compare(newPassword, row.password_hash)) {
                    return res.status(400).json({ message: 'You cannot reuse any of your last 5 passwords.' });
                }
            }

            // Update Password & Session Version
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(newPassword, salt);
            const newTokenVersion = (user.token_version || 1) + 1;

            await pool.query(
                `UPDATE ${type} SET password = $1, reset_token = NULL, reset_token_expiry = NULL, 
                        token_version = $2, failed_attempts = 0, locked_until = NULL WHERE id = $3`,
                [hashedPassword, newTokenVersion, user.id]
            );

            // Add to history
            await pool.query(
                `INSERT INTO password_history (person_id, password_hash) 
                 VALUES ((SELECT person_id FROM ${type} WHERE id = $1), $2)`,
                [user.id, hashedPassword]
            );

            await sendConfirmationEmail(email);
            res.json({ message: 'Password reset successful. All active sessions invalidated.' });
        } catch (err) {
            console.error('Reset password error:', err);
            res.status(500).json({ message: 'Server error.' });
        }
    },

    verifyOTP: async (req, res) => {
        const { email, type, otp } = req.body;
        try {
            const query = `
                SELECT p.id as person_id, p.email, t.id as role_id, t.otp_code, t.otp_expiry, t.token_version,
                       ${type === 'staff_members' ? 't.is_it_admin, t.security_question,' : ''} t.is_first_login
                FROM person p JOIN ${type} t ON t.person_id = p.id WHERE p.email = $1
            `;
            const result = await pool.query(query, [email]);
            if (result.rows.length === 0) return res.status(404).json({ message: 'User not found.' });
            const user = result.rows[0];

            if (user.otp_code !== otp || new Date() > new Date(user.otp_expiry)) {
                return res.status(400).json({ message: 'Invalid/expired OTP.' });
            }

            if (user.is_first_login) return res.json({ success: true });

            const level = getLevel(type, user);
            if (level === 'L2') {
                const token = generateToken(user, type);
                return res.json({ token, user: { email: user.email, role: type, level } });
            }
            if (level === 'L4') {
                return res.json({ requiresSecurityQuestion: true, level, question: user.security_question });
            }
        } catch (err) { res.status(500).json({ message: 'Server error.' }); }
    },

    verifySecurityQuestion: async (req, res) => {
        const { email, type, answer } = req.body;
        try {
            const query = `
                SELECT p.id as person_id, p.email, t.id as role_id, t.security_answer, t.token_version
                FROM person p JOIN ${type} t ON t.person_id = p.id WHERE p.email = $1
            `;
            const result = await pool.query(query, [email]);
            if (result.rows.length === 0) return res.status(404).json({ message: 'User not found.' });
            const user = result.rows[0];
            if (!(await bcrypt.compare(answer, user.security_answer))) return res.status(401).json({ message: 'Incorrect answer.' });

            const token = generateToken(user, type);
            res.json({ token, user: { email: user.email, role: type, level: 'L4' } });
        } catch (err) { res.status(500).json({ message: 'Server error.' }); }
    },

    setPassword: async (req, res) => {
        const { email, type, otp, password, security_question, security_answer } = req.body;
        try {
            // Fetch personal info for policy check
            const personQuery = `
                SELECT p.first_name, p.last_name, p.email as person_email, p.date_of_birth
                FROM person p JOIN ${type} t ON t.person_id = p.id WHERE p.email = $1
            `;
            const personResult = await pool.query(personQuery, [email]);
            if (personResult.rows.length > 0) {
                const pi = personResult.rows[0];
                const { valid, errors } = validatePassword(password, {
                    firstName: pi.first_name,
                    lastName: pi.last_name,
                    email: pi.person_email,
                    dateOfBirth: pi.date_of_birth,
                });
                if (!valid) return res.status(400).json({ message: errors[0], errors });
            }

            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            let updateQuery, params;

            if (type === 'staff_members' && security_question && security_answer) {
                const hashedAnswer = await bcrypt.hash(security_answer, salt);
                updateQuery = `
                    UPDATE staff_members t
                    SET password = $1, is_first_login = false, otp_code = NULL, otp_expiry = NULL,
                        security_question = $2, security_answer = $3, token_version = 1
                    FROM person p WHERE t.person_id = p.id AND p.email = $4 AND t.otp_code = $5 RETURNING t.id
                `;
                params = [hashedPassword, security_question, hashedAnswer, email, otp];
            } else {
                updateQuery = `
                    UPDATE ${type} t
                    SET password = $1, is_first_login = false, otp_code = NULL, otp_expiry = NULL, token_version = 1
                    FROM person p WHERE t.person_id = p.id AND p.email = $2 AND t.otp_code = $3 RETURNING t.id
                `;
                params = [hashedPassword, email, otp];
            }

            const result = await pool.query(updateQuery, params);
            if (result.rowCount === 0) return res.status(400).json({ message: 'Invalid request.' });

            // Add initial password to history
            const roleId = result.rows[0].id;
            await pool.query(
                `INSERT INTO password_history (person_id, password_hash)
                 VALUES ((SELECT person_id FROM ${type} WHERE id = $1), $2)`,
                [roleId, hashedPassword]
            );

            res.json({ success: true });
        } catch (err) { res.status(500).json({ message: 'Server error.' }); }
    }
};

module.exports = AuthController;
