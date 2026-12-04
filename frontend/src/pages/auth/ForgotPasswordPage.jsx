import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, Send, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import authApi from '../../api/authApi';
import AuthLayout from '../../components/auth/AuthLayout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please provide a valid email address');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await authApi.forgotPassword({ email });
      setIsSubmitted(true);
      toast.success('Password reset instructions dispatched.');
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        'Unable to dispatch password reset email right now. Please try again.';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle={
        isSubmitted
          ? 'Check your inbox for password reset instructions.'
          : "Enter the email associated with your account and we'll send a secure reset link."
      }
      footer={
        <div className="text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs text-[#2DD4BF] hover:text-[#10B981] font-semibold transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to login
          </Link>
        </div>
      }
    >
      {isSubmitted ? (
        <div className="space-y-5 text-center py-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#10B981]/15 border border-[#10B981]/30 flex items-center justify-center text-[#10B981]">
            <CheckCircle2 className="h-6 w-6" />
          </div>

          <div className="space-y-1.5">
            <p className="text-sm text-[#F1F5F9] font-medium">
              Reset link dispatched
            </p>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              If an account with <span className="text-[#10B981]">{email}</span> exists,
              we have sent a 15-minute secure reset link. Check your inbox and spam folder.
            </p>
          </div>

          <Button
            variant="secondary"
            onClick={() => setIsSubmitted(false)}
            className="w-full text-xs"
          >
            Try another email address
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#F1F5F9] mb-1.5">
              Account email address
            </label>
            <Input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="you@example.com"
              icon={Mail}
              error={error}
              disabled={isLoading}
              autoComplete="email"
              autoFocus
            />
          </div>

          <Button type="submit" className="w-full mt-2" isLoading={isLoading}>
            <Send className="h-4 w-4" />
            Send Password Reset Link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
