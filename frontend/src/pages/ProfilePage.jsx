import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User as UserIcon,
  Mail,
  Camera,
  QrCode,
  Coins,
  Lock,
  Save,
  KeyRound,
  ShieldCheck,
  LogOut,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import useAuth from '../hooks/useAuth';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import Badge from '../components/ui/Badge';

const CURRENCY_OPTIONS = [
  { value: 'INR', label: 'INR (₹) - Indian Rupee' },
  { value: 'USD', label: 'USD ($) - US Dollar' },
  { value: 'EUR', label: 'EUR (€) - Euro' },
  { value: 'GBP', label: 'GBP (£) - British Pound' },
  { value: 'AED', label: 'AED (د.إ) - UAE Dirham' },
];

export default function ProfilePage() {
  const { user, updateProfile, changePassword, logout } = useAuth();
  const navigate = useNavigate();

  // Profile details state
  const [name, setName] = useState(user?.name || '');
  const [upiId, setUpiId] = useState(user?.upiId || '');
  const [defaultCurrency, setDefaultCurrency] = useState(user?.defaultCurrency || 'INR');
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const fileInputRef = useRef(null);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState({});
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (JPEG, PNG, WEBP)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }

    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleUploadAvatarDirectly = async () => {
    if (!avatarFile) return;
    setIsUpdatingProfile(true);
    try {
      const formData = new FormData();
      formData.append('avatar', avatarFile);
      const res = await updateProfile(formData);
      toast.success('Profile photo updated successfully!');
      setAvatarFile(null);
      if (res?.data?.user?.avatarUrl) {
        setAvatarPreview(res.data.user.avatarUrl);
      }
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to upload photo';
      toast.error(msg);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setIsUpdatingProfile(true);

    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('upiId', upiId);
      formData.append('defaultCurrency', defaultCurrency);
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }

      const res = await updateProfile(formData);
      toast.success('Profile details saved successfully!');
      setAvatarFile(null);
      if (res?.data?.user?.avatarUrl) {
        setAvatarPreview(res.data.user.avatarUrl);
      }
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to update profile';
      toast.error(msg);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!currentPassword) errs.currentPassword = 'Enter your current password';
    if (!newPassword || newPassword.length < 6)
      errs.newPassword = 'New password must be at least 6 characters';
    if (newPassword !== confirmPassword)
      errs.confirmPassword = 'Passwords do not match';

    if (Object.keys(errs).length > 0) {
      setPasswordErrors(errs);
      return;
    }

    setIsChangingPassword(true);
    setPasswordErrors({});

    try {
      await changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      toast.success('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to change password';
      toast.error(msg);
      setPasswordErrors({ form: msg });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out successfully');
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header aligned like finance sections */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-[#F1F5F9] tracking-tight">
            Account & Security Settings
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Manage your personal profile, payment details, and security preferences.
          </p>
        </div>

        <Button
          variant="danger"
          size="sm"
          onClick={handleLogout}
          className="text-xs"
        >
          <LogOut className="h-3.5 w-3.5 mr-1" />
          Sign Out
        </Button>
      </div>

      {/* Profile Overview Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 sm:p-6 bg-[#151F32] border border-[#1E293B] rounded-2xl shadow-xl">
        <div className="flex items-center gap-4">
          <div className="relative group">
            <div className="w-16 h-16 rounded-2xl bg-[#0F172A] border-2 border-[#10B981]/40 flex items-center justify-center overflow-hidden shadow-md">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt={user?.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl font-bold text-[#10B981]">
                  {user?.name?.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 bg-black/60 rounded-2xl opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity cursor-pointer"
              title="Change Profile Photo"
            >
              <Camera className="h-5 w-5" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleAvatarChange}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
            />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[#F1F5F9]">{user?.name}</h1>
              <Badge variant="emerald">Verified User</Badge>
            </div>
            <p className="text-xs text-[#94A3B8] flex items-center gap-1.5 mt-0.5">
              <Mail className="h-3.5 w-3.5 text-[#10B981]" />
              {user?.email}
            </p>

            {avatarFile && (
              <div className="flex items-center gap-2 mt-2.5">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={handleUploadAvatarDirectly}
                  isLoading={isUpdatingProfile}
                  className="text-xs h-7 px-2.5"
                >
                  <Upload className="h-3 w-3 mr-1" />
                  Save Photo
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setAvatarFile(null);
                    setAvatarPreview(user?.avatarUrl || '');
                  }}
                  className="text-xs text-[#94A3B8] hover:text-[#FB7185] transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="teal" className="py-1 px-3">
            <ShieldCheck className="h-3.5 w-3.5 mr-1" />
            Bank-Grade Security Active
          </Badge>
        </div>
      </div>

      {/* Main Grid: Account Details & Security */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* General Information Card */}
        <Card>
          <CardHeader>
            <CardTitle>Personal Details</CardTitle>
            <CardDescription>
              Update your name, preferred currency, and UPI ID for settling group expenses.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <Input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  icon={UserIcon}
                  placeholder="Your full name"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                  Email Address
                </label>
                <Input
                  type="email"
                  value={user?.email || ''}
                  icon={Mail}
                  disabled
                  className="opacity-60 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                  UPI ID (For Receiving Group Payments)
                </label>
                <Input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  icon={QrCode}
                  placeholder="e.g. yourname@upi or 9876543210@paytm"
                />
              </div>

              <div>
                <Select
                  label="Default Currency"
                  icon={Coins}
                  value={defaultCurrency}
                  onChange={setDefaultCurrency}
                  options={CURRENCY_OPTIONS}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                isLoading={isUpdatingProfile}
                className="w-full mt-3"
              >
                <Save className="h-4 w-4 mr-1.5" />
                Save Changes
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Security & Password Card */}
        <Card>
          <CardHeader>
            <CardTitle>Security & Password</CardTitle>
            <CardDescription>
              Update your password periodically to keep your account and financial data safe.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              {passwordErrors.form && (
                <div className="p-3 bg-[#FB7185]/10 border border-[#FB7185]/20 rounded-xl text-xs text-[#FB7185]">
                  {passwordErrors.form}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                  Current Password
                </label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordErrors.currentPassword)
                      setPasswordErrors((p) => ({ ...p, currentPassword: null }));
                  }}
                  placeholder="••••••••••••"
                  icon={Lock}
                  error={passwordErrors.currentPassword}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                  New Password
                </label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordErrors.newPassword)
                      setPasswordErrors((p) => ({ ...p, newPassword: null }));
                  }}
                  placeholder="Minimum 6 characters"
                  icon={Lock}
                  error={passwordErrors.newPassword}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                  Confirm New Password
                </label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (passwordErrors.confirmPassword)
                      setPasswordErrors((p) => ({ ...p, confirmPassword: null }));
                  }}
                  placeholder="Re-enter new password"
                  icon={Lock}
                  error={passwordErrors.confirmPassword}
                  required
                />
              </div>

              <div className="p-3 rounded-xl bg-[#0B1120] border border-[#1E293B] text-[11px] text-[#94A3B8] leading-relaxed">
                <span className="text-[#10B981] font-semibold">Security Note:</span> Changing your
                password will securely sign out any other connected devices.
              </div>

              <Button
                type="submit"
                variant="secondary"
                isLoading={isChangingPassword}
                className="w-full mt-1"
              >
                <KeyRound className="h-4 w-4 mr-1.5" />
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
