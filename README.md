# SettleFlow — Personal Finance & Group Ledger Platform

SettleFlow is a modern, high-precision personal finance tracking and group expense management application built using a unified React + Vite frontend and Node.js + Express + MongoDB Atlas backend. Styled with the **Midnight Emerald** design system, it provides dual-mode financial control: personal budgeting and income/expense tracking, combined with group expense splitting, peer settlements, and mathematical debt simplification.

---

## 🌟 Key Features

### 1. Personal Finance Management
- **Income & Expense Tracking**: Chronological financial ledger with categories, payment methods, notes, and receipt uploads.
- **Monthly Budgeting**: Category-wise monthly limits with dynamic percentage utilization tracking and alerts.
- **Financial Analytics**: Month-over-month comparisons, net savings calculation, savings rates, and category distribution charts powered by Recharts.
- **Receipt & Invoice Storage**: Secure image and PDF uploads integrated via Cloudinary.

### 2. Group Management & Invitations
- **Group Ledgers**: Manage trips, flatmates, office projects, events, or couples.
- **Invite Codes**: 8-character unique alphanumeric invite codes with instant link sharing and administrative regeneration.
- **Role-Based Permissions**: Group Administrators and Members with role management and sole-admin safeguards.
- **Data Isolation**: Strict multi-tenant security preventing cross-group and cross-user data leakage.

### 3. Group Expenses & Splitting Engine
- **Equal Split**: Evenly divides expenses with deterministic remainder-paise distribution (zero penny leakage).
- **Exact Split**: Custom rupee amounts per member validated in real-time with integer paise comparisons.
- **Percentage Split**: Percentage allocations totaling 100% with exact fractional residual allocation.
- **Expense CRUD**: Search by title, filter by category, payer, split type, and date range, with full pagination.

### 4. Group Balances & Debt Simplification
- **Authoritative Balances**: Strictly integer-paise calculations guaranteeing that the sum of all net balances across a group always equals zero (Zero-Sum Invariant).
- **Greedy Min-Cash-Flow Algorithm**: Computes the minimum number of direct peer repayment transactions required to settle all debts.
- **Advisory Transparency**: Clearly labels simplified debts as mathematical recommendations rather than automated transfers.

### 5. Settlements & Reversals
- **Peer Repayments**: Record cash, UPI, or bank transfer settlements between members with optional proof screenshots.
- **Audit-Safe Reversals**: Allows payer, payee, or admin to reverse erroneous settlements with mandatory reason logging, restoring previous balances.
- **No False Verification**: Explicitly informs users that entries are self-reported ledger records rather than automated banking rails.

### 6. Activity Feed & Audit Trail
- **Immutable Log**: Captures member joins, role changes, expense creations/updates/deletions, and settlement records/reversals.

---

## 🛠️ Technology Stack

### Frontend
- **Framework**: React 19 + Vite 6
- **Styling**: Tailwind CSS v4 (Midnight Emerald Theme)
- **State & Server Cache**: TanStack Query v5 (React Query)
- **HTTP Client**: Axios with interceptors for Bearer tokens and silent token refresh
- **Icons**: Lucide React
- **Notifications**: Sonner (toasts)
- **Data Visualization**: Recharts

### Backend
- **Runtime**: Node.js (ES Modules)
- **Framework**: Express.js
- **Database**: MongoDB Atlas with Mongoose ORM
- **Validation**: Zod schema validation
- **Authentication**: Dual-token JWT (15-min Access Token + 7-day HttpOnly Refresh Token with SHA-256 rotation)
- **Security**: Helmet, CORS with whitelist, Express Rate Limit, Bcrypt (12 salt rounds)
- **Media Uploads**: Multer + Cloudinary SDK

---

## 📁 Project Structure

```
SettleFlow/
├── backend/
│   ├── src/
│   │   ├── config/          # Database, CORS, Cloudinary configuration
│   │   ├── controllers/     # Auth, Personal, Group, Expense, Settlement controllers
│   │   ├── middleware/      # Auth, Error, Group permission, Upload, Validation
│   │   ├── models/          # User, PersonalTransaction, Budget, Group, Expense, Settlement, ActivityLog
│   │   ├── routes/          # RESTful route definitions
│   │   ├── services/        # Split engine, Balance service, Token, Cloudinary, Activity logger
│   │   ├── utils/           # ApiError, ApiResponse, asyncHandler
│   │   └── validators/      # Zod request body schemas
│   ├── server.js            # Express application entrypoint
│   ├── .env.example         # Example environment variables
│   └── test-*.js            # Automated backend test suites
│
├── frontend/
│   ├── public/              # Static assets and SPA _redirects
│   ├── src/
│   │   ├── api/             # Axios client, authApi, personalApi, groupApi, groupExpenseApi
│   │   ├── components/      # UI, layout, auth, personal, group modals & widgets
│   │   ├── context/         # AuthContext
│   │   ├── hooks/           # useAuth
│   │   ├── lib/             # formatCurrency, queryClient, utils
│   │   ├── pages/           # Auth, Personal, and Group pages (route-split)
│   │   ├── App.jsx          # Lazy-loaded route architecture
│   │   └── main.jsx         # React DOM mount
│   ├── vite.config.js       # Vite configuration with chunk splitting
│   ├── package.json
│   └── .env.example
│
├── .gitignore
└── README.md
```

---

## ⚙️ Prerequisites

- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **MongoDB**: MongoDB Atlas Cluster connection URI (or local MongoDB v6.0+)
- **Cloudinary Account**: Free tier cloud name, API key, and API secret (for receipt/avatar uploads)

---

## 🚀 Installation & Local Development

### 1. Clone the repository
```bash
git clone <repository-url>
cd SettleFlow
```

### 2. Configure Backend Environment
Navigate to `backend/` and copy the example environment file:
```bash
cd backend
cp .env.example .env
```
Edit `backend/.env` with your values:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxxxx.mongodb.net/settleflow?retryWrites=true&w=majority
FRONTEND_URL=http://localhost:5173

JWT_ACCESS_SECRET=your_jwt_access_secret_min_32_characters_long
JWT_REFRESH_SECRET=your_jwt_refresh_secret_min_32_characters_long
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

COOKIE_NAME=refreshToken
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Install dependencies:
```bash
npm install
```

### 3. Configure Frontend Environment
In a new terminal, navigate to `frontend/`:
```bash
cd frontend
cp .env.example .env
```
Ensure `frontend/.env` contains:
```env
VITE_API_URL=http://localhost:5000/api
```

Install dependencies:
```bash
npm install
```

### 4. Running Locally

Start the backend server (runs on `http://localhost:5000`):
```bash
# In backend directory
npm run dev
# or
node server.js
```

Start the frontend development server (runs on `http://localhost:5173`):
```bash
# In frontend directory
npm run dev
```

Open your browser at `http://localhost:5173`.

---

## 🧪 Testing

SettleFlow includes comprehensive test suites covering unit logic, financial precision, and end-to-end multi-user integration:

### Run Backend Unit & Integration Tests:
```bash
# Auth Test Suite (14 tests)
node backend/test-auth.js

# Personal Finance Suite (20 tests)
node backend/test-personal.js

# Group Management Suite (36 tests)
node backend/test-group.js

# Group Expenses & Splitting Suite (34 tests)
node backend/test-expenses.js

# Step 10 End-to-End Financial & Security Suite (30 tests)
node backend/test-step10-e2e.js
```

### Run Frontend Integrity & Financial Precision Tests:
```bash
# Currency, integer paise & component verification (28 tests)
node frontend/test-step9b.js
```

### Verify JavaScript Syntax:
```bash
node --check backend/server.js backend/src/controllers/*.js backend/src/services/*.js backend/src/validators/*.js frontend/src/lib/*.js frontend/src/api/*.js
```

---

## 📦 Production Build

To build the optimized frontend for production:
```bash
cd frontend
npm run build
```
The output will be generated in `frontend/dist/` with code-split route chunks:
- `index.html` (SPA entry point with `_redirects` fallback)
- Vendor chunks: `vendor-react`, `vendor-query`, `vendor-icons`, `vendor-charts`
- On-demand route chunks for Auth, Dashboard, Transactions, Budgets, Analytics, Groups, and Expenses.

---

## 🌐 Production Deployment Guide

### Backend Deployment (Render / Railway / DigitalOcean)
1. **Create Web Service**:
   - Runtime: `Node`
   - Build Command: `npm install`
   - Start Command: `node server.js`
   - Root Directory: `backend`
2. **Environment Variables**:
   - Set `NODE_ENV=production`
   - Set `PORT=10000` (or host provided port)
   - Set `MONGODB_URI=<your-production-atlas-uri>`
   - Set `FRONTEND_URL=https://your-frontend-app.netlify.app`
   - Set `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (generate strong 64-char secrets)
   - Set `COOKIE_SECURE=true`
   - Set `COOKIE_SAME_SITE=none` (for cross-domain cookie transmission between Render and Netlify)
   - Set `CLOUDINARY_*` credentials.
3. **Health Check Path**: `/api/health`

### Frontend Deployment (Netlify / Vercel)
1. **Create Site**:
   - Base Directory: `frontend`
   - Build Command: `npm run build`
   - Publish Directory: `frontend/dist`
2. **Environment Variables**:
   - Set `VITE_API_URL=https://your-backend-api.onrender.com/api`
3. **SPA Redirects**:
   - SettleFlow includes `frontend/public/_redirects` which automatically publishes `/* /index.html 200` to prevent 404s on browser reloads.

---

## 🔒 Security Best Practices Implemented

- **Password Security**: Bcrypt with 12 salt rounds; passwords never returned in query results.
- **JWT Protection**: Short-lived 15-minute access tokens; 7-day refresh tokens stored as SHA-256 hashes in MongoDB with rotation and multi-session reuse detection.
- **Cookie Security**: `HttpOnly`, `SameSite=none/lax`, and `Secure` flags configured for HTTPS.
- **Zero Penny Leakage**: All financial amounts are integer paise. Zero float multiplication/division in balance calculations.
- **Access Control**: Group membership verified via `requireGroupMember` middleware before granting access to expenses, settlements, or activity feeds.
- **Input Sanitization**: Strict Zod schema validation on all incoming request bodies and query parameters.
- **Denial of Service Mitigation**: Helmet security headers and IP rate limiting (200 requests/15 mins).

---

## 📄 License
This project is proprietary and intended for the SettleFlow expense sharing platform.

