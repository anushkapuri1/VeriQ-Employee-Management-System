import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Eye, EyeOff, Lock, Mail, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';

export default function Login() {
  const [email, setEmail] = useState('admin@veriq.demo');
  const [password, setPassword] = useState('Admin@123');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!email.trim()) newErrors.email = 'Email address is required';
    if (!password) newErrors.password = 'Password is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      await login(email.trim(), password);
      toast.success('Authentication successful. Welcome to VeriQ.');
      navigate('/');
    } catch (err) {
      toast.error(err.formattedMessage || 'Authentication failed');
      setErrors({ auth: err.formattedMessage || 'Invalid credentials' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-plum-950 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden select-none">
      {/* Editorial Geometric Background Elements */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-plum-800/30 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-lime/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

      {/* Main Container */}
      <div className="relative w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-plum-900 border-2 border-lime/40 text-lime font-display font-extrabold text-2xl shadow-lime-glow mb-2">
            V
          </div>
          <h1 className="font-display font-black text-3xl sm:text-4xl text-ivory tracking-tight">
            Veri<span className="text-lime">Q</span>
          </h1>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-light">
            The Science of Data Accuracy
          </p>
          <p className="text-xs text-lavender/80 max-w-xs mx-auto pt-1 font-medium">
            Total Quality Management &amp; Employee Information System
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-plum-900/90 border border-plum-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
          <div className="border-b border-plum-800 pb-4">
            <h2 className="font-display font-bold text-lg text-ivory">Portal Authentication</h2>
            <p className="text-xs text-muted-light mt-0.5">
              Enter your authorized credentials to access quality metrics
            </p>
          </div>

          {errors.auth && (
            <div className="p-3 rounded-xl bg-coral/15 border border-coral/30 text-coral text-xs font-semibold animate-fade-in flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-coral flex-shrink-0" />
              <span>{errors.auth}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@veriq.demo"
                  className="w-full bg-plum-950/80 border border-plum-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:border-lime focus:ring-2 focus:ring-lime/30 transition-all"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-coral font-medium mt-1">{errors.email}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-plum-950/80 border border-plum-700 rounded-xl pl-10 pr-10 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:border-lime focus:ring-2 focus:ring-lime/30 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3 text-muted-light hover:text-ivory transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-coral font-medium mt-1">{errors.password}</p>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="w-full mt-2"
            >
              Authenticate &amp; Enter VeriQ
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Development Demo Credentials Callout */}
          <div className="p-4 rounded-2xl bg-plum-950/70 border border-lime/30 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold font-display text-lime">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Development Demo Credentials</span>
            </div>
            <p className="text-2xs text-muted-light leading-relaxed">
              Default administrator account pre-configured for evaluation:
            </p>
            <div className="grid grid-cols-2 gap-2 text-2xs font-mono bg-plum-900/80 p-2.5 rounded-xl border border-plum-800">
              <div>
                <span className="text-muted block">EMAIL</span>
                <span className="text-ivory font-semibold">admin@veriq.demo</span>
              </div>
              <div>
                <span className="text-muted block">PASSWORD</span>
                <span className="text-ivory font-semibold">Admin@123</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center text-2xs font-mono text-muted-light space-y-1">
          <p>VeriQ TQM Employee Management Platform · v1.0.0</p>
          <p>Data Persistence: SQLite · CSRF Protected · SHA-256 Hashing</p>
        </div>
      </div>
    </div>
  );
}
