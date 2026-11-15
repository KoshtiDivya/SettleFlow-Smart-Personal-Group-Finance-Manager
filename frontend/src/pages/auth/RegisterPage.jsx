import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User as UserIcon, Mail, Lock, Eye, EyeOff, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import useAuth from '../../hooks/useAuth';
import AuthLayout from '../../components/auth/AuthLayout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import PasswordStrengthIndicator from '../../components/auth/PasswordStrengthIndicator';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const validate = () => {
    const errs = {};
    if (!name.trim() || name.trim().length < 2) {
      errs.name = 'Full name must be at least 2 characters';
    }
    if (!email.trim()) {
      errs.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email = 'Please provide a valid email address';
    }
    if (!password) {
      errs.password = 'Password is required';
    } else if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters';
    }
    if (!confirmPassword) {
      errs.confirmPassword = 'Confirm your password';
    } else if (password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    setErrors({});

    try {
      await register({
        name,
        email,
        password,
        confirmPassword,
      });
      toast.success('Account created successfully! Welcome aboard.');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      const status = error.response?.status;
      const message =
        error.response?.data?.message ||
        'Registration could not be completed. Please try again.';

      if (status === 409) {
        setErrors({ email: 'An account with this email address already exists.' });
        toast.error('Email already in use. Please log in or use another email.');
      } else {
        setErrors({ form: message });
        toast.error(message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start tracking personal expenses and settling group ledgers with precision."
      footer={
        <p className="text-center text-xs text-[#94A3B8]">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-[#10B981] hover:text-[#2DD4BF] font-semibold transition-colors"
          >
            Log in instead
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errors.form && (
          <div className="p-3 bg-[#FB7185]/10 border border-[#FB7185]/20 rounded-xl text-xs text-[#FB7185] flex items-center gap-2">
            <span>⚠️</span>
            <span>{errors.form}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#F1F5F9] mb-1.5">
            Full name
          </label>
          <Input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: null }));
            }}
            placeholder="Jane Doe"
            icon={UserIcon}
            error={errors.name}
            disabled={isLoading}
            autoComplete="name"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#F1F5F9] mb-1.5">
            Email address
          </label>
          <Input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
            }}
            placeholder="jane@example.com"
            icon={Mail}
            error={errors.email}
            disabled={isLoading}
            autoComplete="email"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#F1F5F9] mb-1.5">
            Password
          </label>
          <Input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: null }));
            }}
            placeholder="At least 6 characters"
            icon={Lock}
            error={errors.password}
            disabled={isLoading}
            autoComplete="new-password"
            rightIcon={
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-[#64748B] hover:text-[#F1F5F9] transition-colors focus:outline-none"
                tabIndex="-1"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            }
          />
          <PasswordStrengthIndicator password={password} />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#F1F5F9] mb-1.5">
            Confirm password
          </label>
          <Input
            type={showConfirmPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (errors.confirmPassword)
                setErrors((prev) => ({ ...prev, confirmPassword: null }));
            }}
            placeholder="Re-enter your password"
            icon={Lock}
            error={errors.confirmPassword}
            disabled={isLoading}
            autoComplete="new-password"
            rightIcon={
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="text-[#64748B] hover:text-[#F1F5F9] transition-colors focus:outline-none"
                tabIndex="-1"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            }
          />
        </div>

        <Button
          type="submit"
          className="w-full mt-2"
          isLoading={isLoading}
        >
          <UserPlus className="h-4 w-4" />
          Create Free Account
        </Button>
      </form>
    </AuthLayout>
  );
}

