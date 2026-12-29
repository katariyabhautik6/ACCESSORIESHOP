import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Sparkles,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { useTheme } from '../../context/ThemeContext';
import { ROLE_DEFINITIONS, ROLE_ORDER, UserRole } from '../../types/erp';
import { Button, Input, ThemeToggle } from '../ui';
import { BrandHeroArtwork, RoleIllustration } from './LoginArtwork';

export function LoginPage() {
  const { loginWithRole, loginWithCredentials } = useERP();
  const { theme } = useTheme();
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [email, setEmail] = useState(ROLE_DEFINITIONS.admin.demoEmail);
  const [password, setPassword] = useState(ROLE_DEFINITIONS.admin.demoPassword);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeRoleDef = ROLE_DEFINITIONS[selectedRole];
  const isLight = theme === 'light';

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setEmail(ROLE_DEFINITIONS[role].demoEmail);
    setPassword(ROLE_DEFINITIONS[role].demoPassword);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    window.setTimeout(() => {
      const result = loginWithCredentials(email, password, selectedRole);
      if (!result.ok) {
        setError(result.error ?? 'Unable to sign in.');
      }
      setIsSubmitting(false);
    }, 240);
  };

  const handleDemoLogin = (role: UserRole) => {
    setSelectedRole(role);
    setEmail(ROLE_DEFINITIONS[role].demoEmail);
    setPassword(ROLE_DEFINITIONS[role].demoPassword);
    setError('');
    loginWithRole(role);
  };

  return (
    <div className="min-h-screen industrial-grid text-[#F2F4F6] relative overflow-x-clip flex items-center justify-center p-3 sm:p-8">
      {/* Top-right Light / Dark Mode Switch */}
      <div className="fixed top-3 right-3 sm:top-6 sm:right-6 z-40">
        <ThemeToggle showLabel />
      </div>

      {/* Subtle ambient glow */}
      {!isLight && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none fixed -top-40 -left-40 h-[420px] w-[420px] rounded-full bg-[#2FB463]/[0.09] blur-[120px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed -bottom-48 -right-32 h-[340px] w-[340px] rounded-full bg-[#E0181B]/[0.05] blur-[120px]"
          />
        </>
      )}

      <main className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-stretch pt-12 sm:pt-0">
        {/* Left Panel — Artwork & Wordmark stacked cleanly on mobile (zero overlap!) */}
        <section className="lg:col-span-5 relative rounded-2xl bg-[#17191B] border border-[#272C32] shadow-panel overflow-hidden flex flex-col justify-end lg:min-h-[520px] select-none">
          <div className="relative h-[160px] sm:h-[240px] lg:absolute lg:inset-0 lg:h-auto overflow-hidden">
            <BrandHeroArtwork isLight={isLight} />
          </div>

          {/* Clean minimal bottom wordmark */}
          <div className="relative z-10 px-4 py-4 sm:p-7 lg:p-8 text-center bg-[#17191B] lg:bg-transparent">
            <h1 className="font-display text-2xl sm:text-[32px] lg:text-[36px] font-bold tracking-[0.06em] leading-none text-[#F2F4F6]">
              A-SHOP <span className="text-[#2FB463]">INDIA</span>
            </h1>
            <p className="mt-2 font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.22em] text-[#86909C] leading-relaxed">
              Labels · Tags · Buttons · Metal ID · Threads · Zippers
            </p>
          </div>
        </section>

        {/* Right Panel — 4 Role Cards + Login Form */}
        <section className="lg:col-span-7 rounded-2xl bg-[#17191B] border border-[#272C32] p-4 sm:p-8 shadow-panel flex flex-col justify-center">
          {/* 4 Role Selection Cards — crisp horizontal cards on mobile, 2x2 grid on tablet+ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ROLE_ORDER.map((roleKey) => {
              const def = ROLE_DEFINITIONS[roleKey];
              const isSelected = selectedRole === roleKey;
              return (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => handleSelectRole(roleKey)}
                  className={`group relative text-left rounded-xl p-3 sm:p-3.5 border transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2FB463] flex sm:block items-center gap-3 ${
                    isSelected
                      ? 'bg-[#2FB463]/12 border-[#2FB463] shadow-[0_0_0_1px_rgba(47,180,99,0.28)]'
                      : 'bg-[#121314] border-[#272C32] hover:border-[#39414B] hover:bg-[#1A1D21]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 shrink-0 sm:w-full">
                    <RoleIllustration role={roleKey} selected={isSelected} />
                    <span className="hidden sm:inline-flex">
                      {isSelected ? (
                        <CheckCircle2 className="h-4 w-4 text-[#2FB463] shrink-0 mt-0.5" />
                      ) : (
                        <span className="text-[10px] font-mono text-[#5B646F] mt-0.5">
                          {def.employeeCode}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 sm:mt-3">
                    <p className="font-display font-semibold text-[13px] text-[#F2F4F6] leading-snug break-words">
                      {def.label}
                    </p>
                    <p className="text-[11px] text-[#86909C] mt-0.5 truncate">{def.department}</p>
                  </div>
                  <span className="sm:hidden shrink-0">
                    {isSelected ? (
                      <CheckCircle2 className="h-4 w-4 text-[#2FB463]" />
                    ) : (
                      <span className="text-[10px] font-mono text-[#5B646F]">
                        {def.employeeCode}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sign In Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Corporate Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@ashopindia.in"
                leftIcon={<Mail className="h-4 w-4" />}
                autoComplete="username"
              />
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                leftIcon={<Lock className="h-4 w-4" />}
                autoComplete="current-password"
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-[#6E7781] hover:text-[#F2F4F6] transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
            </div>

            {error && (
              <div className="rounded-lg bg-[#E0181B]/12 border border-[#E0181B]/40 px-3.5 py-2.5 text-xs text-[#FF6B6D]">
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={isSubmitting}
                className="flex-1"
              >
                Sign in as {activeRoleDef.label}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                icon={<Sparkles className="h-4 w-4 text-[#2FB463]" />}
                onClick={() => handleDemoLogin(selectedRole)}
              >
                Instant Sign In
              </Button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
