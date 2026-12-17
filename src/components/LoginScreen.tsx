import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, Stethoscope } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api.ts';
import type { UserPublic, UserRole } from '../types/hims.ts';

interface LoginScreenProps {
  onAuthenticated: (user: UserPublic) => void;
}

const DEMO_ACCOUNTS: Array<{
  role: UserRole;
  label: string;
  email: string;
  scope: string;
}> = [
  {
    role: 'ADMIN',
    label: 'Hospital Admin',
    email: 'admin@careflow.demo',
    scope: 'Full access, staff & beds setup, audited discharge overrides',
  },
  {
    role: 'RECEPTION',
    label: 'Front Desk Reception',
    email: 'reception@careflow.demo',
    scope: 'Patient registration, OPD scheduling, IPD admission & bed assignment',
  },
  {
    role: 'DOCTOR',
    label: 'Attending Doctor',
    email: 'doctor@careflow.demo',
    scope: 'Assigned OPD queue, consultation notes, prescriptions, discharge summary',
  },
  {
    role: 'NURSE',
    label: 'Ward Nurse',
    email: 'nurse@careflow.demo',
    scope: 'Inpatient list, bed status updates (Cleaning / Maintenance / Available)',
  },
  {
    role: 'BILLING',
    label: 'Billing Officer',
    email: 'billing@careflow.demo',
    scope: 'Itemised billing, discounts/taxes, payment collection & dues tracking',
  },
  {
    role: 'LAB',
    label: 'Lab Coordinator',
    email: 'lab@careflow.demo',
    scope: 'Patient directory & adding diagnostic lab charges to active bills',
  },
];

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [email, setEmail] = useState('admin@careflow.demo');
  const [password, setPassword] = useState('CareFlow@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: UserPublic }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check credentials.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemoAccount(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('CareFlow@2026');
    setError(null);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Sign-in panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="h-10 w-10 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
                <Stethoscope className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">CareFlow HIMS</h1>
                <p className="text-xs text-slate-500">Clinical Operations & Patient Journey</p>
              </div>
            </div>

            <h2 className="text-lg font-semibold text-slate-900 mb-1">Staff Sign In</h2>
            <p className="text-sm text-slate-600 mb-6">
              Authenticate with your assigned hospital role to access patient records and workflows.
            </p>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Staff Email
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@careflow.demo"
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-10 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading ? 'Signing in...' : 'Sign In to Workspace'}
              </button>
            </form>
          </div>

          <p className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500">
            Demo environment using non-sensitive synthetic clinical records only.
          </p>
        </div>

        {/* Right: Reviewer Demo Accounts Matrix */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
              <h2 className="text-lg font-semibold text-slate-900">Reviewer Demo Credentials</h2>
              <span className="font-mono text-xs text-slate-500">
                Default Password: CareFlow@2026
              </span>
            </div>
            <p className="text-sm text-slate-600 mb-5">
              Select any role below to populate the sign-in form. Both navigation and backend API routes enforce role-based permissions.
            </p>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {DEMO_ACCOUNTS.map((acct) => {
                const isSelected = email.toLowerCase() === acct.email.toLowerCase();
                return (
                  <button
                    key={acct.role}
                    type="button"
                    onClick={() => fillDemoAccount(acct.email)}
                    className={`w-full text-left px-4 py-3 flex items-start justify-between gap-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-teal-50/70' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <span>{acct.label}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono text-xs font-medium text-teal-800">{acct.role}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{acct.scope}</p>
                    </div>
                    <span className="font-mono text-xs text-slate-500 shrink-0 pt-0.5">
                      {acct.email}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>End-to-end flow: Registration · OPD · Consultation · IPD Bed · Billing · Audited Discharge</span>
          </div>
        </div>
      </div>
    </div>
  );
}
