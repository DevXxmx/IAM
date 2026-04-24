const Mailjet = require('node-mailjet');

const mailjet = Mailjet.apiConnect(
    process.env.MAILJET_API_KEY,
    process.env.MAILJET_API_SECRET
);

const sendOTP = async (email, otp) => {
    try {
        await mailjet
            .post("send", { 'version': 'v3.1' })
            .request({
                "Messages": [
                    {
                        "From": { "Email": process.env.MAIL_FROM, "Name": "IAM System" },
                        "To": [{ "Email": email }],
                        "Subject": "Your Login Verification Code",
                        "HTMLPart": `<h2>Verification Code</h2><p>Your code is: <b>${otp}</b></p>`
                    }
                ]
            });
    } catch (err) { console.error('Mailjet OTP error:', err); throw err; }
};

const sendResetToken = async (email, token) => {
    const resetLink = `http://localhost:5173/reset-password?token=${token}&email=${email}`;
    try {
        await mailjet
            .post("send", { 'version': 'v3.1' })
            .request({
                "Messages": [
                    {
                        "From": { "Email": process.env.MAIL_FROM, "Name": "IAM System" },
                        "To": [{ "Email": email }],
                        "Subject": "Password Reset Request",
                        "HTMLPart": `
                            <h2>Password Reset</h2>
                            <p>You requested to reset your password. Click the link below to continue:</p>
                            <a href="${resetLink}">Reset Password</a>
                            <p>This link will expire in 1 hour.</p>
                        `
                    }
                ]
            });
    } catch (err) { console.error('Mailjet Reset error:', err); throw err; }
};

const sendConfirmationEmail = async (email) => {
    try {
        await mailjet
            .post("send", { 'version': 'v3.1' })
            .request({
                "Messages": [
                    {
                        "From": { "Email": process.env.MAIL_FROM, "Name": "IAM System" },
                        "To": [{ "Email": email }],
                        "Subject": "Password Changed Successfully",
                        "HTMLPart": `<p>Your password has been changed successfully. If you did not do this, please contact support immediately.</p>`
                    }
                ]
            });
    } catch (err) { console.error('Mailjet Confirm error:', err); throw err; }
};

const sendAccountLocked = async (email) => {
    const unlockTime = new Date(Date.now() + 30 * 60 * 1000).toLocaleTimeString();
    try {
        await mailjet
            .post("send", { 'version': 'v3.1' })
            .request({
                "Messages": [
                    {
                        "From": { "Email": process.env.MAIL_FROM, "Name": "IAM System" },
                        "To": [{ "Email": email }],
                        "Subject": "⚠️ Your Account Has Been Locked",
                        "HTMLPart": `
                            <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;background:#0f172a;color:#e2e8f0;border-radius:12px;">
                                <h2 style="color:#f87171;margin-top:0;">🔒 Account Locked</h2>
                                <p>Your account has been <strong>temporarily locked</strong> due to <strong>5 consecutive failed login attempts</strong>.</p>
                                <div style="background:#1e293b;padding:16px;border-radius:8px;margin:16px 0;border-left:4px solid #f87171;">
                                    <p style="margin:0;font-size:14px;">The lock will automatically expire at approximately <strong>${unlockTime}</strong> (30 minutes from now).</p>
                                </div>
                                <p>If this was not you, your account may be under attack. You can reset your password immediately using the link below to regain access and invalidate all sessions:</p>
                                <a href="http://localhost:5173/forgot-password" 
                                   style="display:inline-block;padding:12px 24px;background:#6366f1;color:white;border-radius:8px;text-decoration:none;font-weight:bold;margin-top:8px;">
                                    Reset My Password
                                </a>
                                <p style="color:#64748b;font-size:12px;margin-top:24px;">If you believe this is a mistake, please contact your system administrator.</p>
                            </div>
                        `
                    }
                ]
            });
    } catch (err) { console.error('Mailjet Lock email error:', err); }
};

module.exports = { sendOTP, sendResetToken, sendConfirmationEmail, sendAccountLocked };
