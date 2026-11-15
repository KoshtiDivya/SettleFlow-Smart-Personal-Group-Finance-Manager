import { Link } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';
import Button from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F1F5F9] flex flex-col items-center justify-center p-4 text-center">
      <div className="w-20 h-20 rounded-3xl bg-[#151F32] border border-[#1E293B] flex items-center justify-center text-4xl mb-6 shadow-xl">
        🧭
      </div>
      <h1 className="text-3xl font-extrabold tracking-tight text-[#F1F5F9] mb-2">
        Page Not Found
      </h1>
      <p className="text-sm text-[#94A3B8] max-w-sm mb-6">
        The route you are trying to access does not exist or has been moved.
      </p>
      <Link to="/dashboard">
        <Button variant="primary" size="default">
          <Home className="h-4 w-4" />
          Back to Dashboard
        </Button>
      </Link>
    </div>
  );
}

