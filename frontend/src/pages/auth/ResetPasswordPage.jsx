import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle2, AlertTriangle, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import authApi from '../../api/authApi';
import AuthLayout from '../../components/auth/AuthLayout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import PasswordStrengthIndicator from '../../components/auth/PasswordStrengthIndicator';

export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const validate = () => {
    const errs = {};
    if (!password) {
      errs.password = 'New password is required';
    } else if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters';
    }
    if (!confirmPassword) {
      errs.confirmPassword = 'Confirm your new password';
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
      await authApi.resetPassword(token, { password, confirmPassword });
      setIsSuccess(true);
      toast.success('Password updated successfully!');
    } catch (error) {
      const message =
        error.response?.data?.message ||
        'Password reset link is invalid or has expired. Please request a new one.';
      setErrors({ form: message });
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title={isSuccess ? 'Password Reset Complete' : 'Set a new password'}
      subtitle={
        isSuccess
          ? 'Your credentials have been securely updated.'
          : 'Choose a strong password to protect your account and financial data.'
      }
      footer={
        <div className="text-center">
          <Link
            to="/login"
            className="text-xs text-[#2DD4BF] hover:text-[#10B981] font-semibold transition-colors"
          >
            Return to login
          </Link>
        </div>
      }
    >
      {isSuccess ? (
        <div className="space-y-5 text-center py-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#10B981]/15 border border-[#10B981]/30 flex items-center justify-center text-[#10B981]">
            <CheckCircle2 className="h-6 w-6" />
          </div>

          <p className="text-xs text-[#94A3B8] leading-relaxed">
            All other active sessions have been terminated for security. You can now log
            in with your new password.
          </p>

          <Button
            onClick={() => navigate('/login', { replace: true })}
            className="w-full"
          >
            Log In Now
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {errors.form && (
            <div className="p-3 bg-[#FB7185]/10 border border-[#FB7185]/20 rounded-xl text-xs text-[#FB7185] flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{errors.form}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#F1F5F9] mb-1.5">
              New password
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
              Confirm new password
            </label>
            <Input
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword)
                  setErrors((prev) => ({ ...prev, confirmPassword: null }));
              }}
              placeholder="Re-enter your new password"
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

          <Button type="submit" className="w-full mt-2" isLoading={isLoading}>
            <KeyRound className="h-4 w-4" />
            Reset Password
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

