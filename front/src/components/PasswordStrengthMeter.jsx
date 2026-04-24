import React, { useEffect, useState } from 'react';
import { checkPasswordStrength } from '../utils/passwordPolicy';

const colorStyles = {
    red:     { bar: 'bg-red-500',     text: 'text-red-400',     icon: 'text-red-400' },
    orange:  { bar: 'bg-orange-500',  text: 'text-orange-400',  icon: 'text-orange-400' },
    amber:   { bar: 'bg-amber-400',   text: 'text-amber-400',   icon: 'text-amber-400' },
    emerald: { bar: 'bg-emerald-500', text: 'text-emerald-400', icon: 'text-emerald-400' },
};

const PasswordStrengthMeter = ({ password, personalInfo = {} }) => {
    const [result, setResult] = useState(null);

    useEffect(() => {
        if (!password) { setResult(null); return; }
        setResult(checkPasswordStrength(password, personalInfo));
    }, [password, personalInfo]);

    if (!result) return null;

    const styles = colorStyles[result.color];

    return (
        <div className="mt-3 space-y-3">
            {/* Strength Bar */}
            <div>
                <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs text-slate-400">Password strength</span>
                    <span className={`text-xs font-semibold ${styles.text}`}>{result.strength}</span>
                </div>
                <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                    <div
                        className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
                        style={{ width: `${result.score}%` }}
                    />
                </div>
            </div>

            {/* Policy Checklist */}
            <div className="space-y-1.5">
                {result.checks.map(check => (
                    <div key={check.id} className="flex items-center gap-2">
                        {check.pass ? (
                            <svg className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                            </svg>
                        ) : (
                            <svg className="w-3.5 h-3.5 text-slate-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        )}
                        <span className={`text-xs ${check.pass ? 'text-slate-400' : 'text-slate-500'}`}>
                            {check.label}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default PasswordStrengthMeter;
