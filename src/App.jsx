import './App.css';
import {
  Route,
  Routes,
  Link,
  useNavigate,
  useLocation,
  useParams
} from 'react-router-dom';
import { useEffect, useState } from 'react';

import VolunteerDashboard from './volunteer/VolunteerDashboard.jsx';
import MemberFeatures from './MemberFeatures.jsx';

import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminUsers from './pages/admin/UserManagement.jsx';
import AdminVolunteers from './pages/admin/Volunteers.jsx';
import AdminRequests from './pages/admin/Requests.jsx';
import AdminIssues from './pages/admin/ReportedIssues.jsx';
import AdminStatistics from './pages/admin/Statistics.jsx';
import AdminSettings from './pages/admin/Settings.jsx';

import ProtectedRoute from './components/ProtectedRoute.jsx';
import ReportConcernForm from './components/ReportConcernForm.jsx';
import NotFound from './pages/NotFound.jsx';
import Activate from './pages/Activate.jsx';
import ConfirmEmail from './pages/ConfirmEmail.jsx';
import Services from './pages/Services.jsx';
import { apiFetch, saveSession, clearSession, getUser } from './lib/api.js';


// =====================================================
// NAVBAR
// =====================================================

function Navbar() {
  return (
    <nav className="navbar">
      <Link to="/" className="logo">
        SilverNest
      </Link>

      <div className="nav-links">
        <Link to="/">Home</Link>
        <Link to="/#how-it-works">How It Works</Link>
        <Link to="/services">Services</Link>
        <Link to="/signup?role=Volunteer">Volunteer</Link>
      </div>

      <div className="nav-buttons">
        <Link to="/login" className="login-btn">
          Log In
        </Link>

        <Link to="/signup" className="signup-btn">
          Sign Up
        </Link>

        <Link to="/admin">Admin Demo</Link>
      </div>
    </nav>
  );
}


// =====================================================
// HOME PAGE SECTIONS
// =====================================================

function IntroSection() {
  return (
    <section className="intro-section" id="home">
      <h1>
        Help for everyday tasks,
        <br />
        from neighbors you can trust
      </h1>

      <p>
        Find vetted local volunteers for non-medical help,
        errands, and companionship.
      </p>

      <div className="intro-buttons">
        <Link to="/signup" className="primary-btn">
          Get Started
        </Link>

        <Link
          to="/signup?role=Volunteer"
          className="secondary-btn"
        >
          Become a Volunteer
        </Link>
      </div>
    </section>
  );
}


function HowItWorks() {
  return (
    <section className="how-it-works" id="how-it-works">
      <h2>How it works</h2>

      <div className="steps-container">
        <div className="step-card">
          <h3>Request help</h3>
          <p>Tell us what you need, where, and when.</p>
        </div>

        <div className="step-card">
          <h3>Vetted volunteer accepts</h3>
          <p>An approved neighbor accepts your request.</p>
        </div>

        <div className="step-card">
          <h3>Task completed and family notified</h3>
          <p>Help is provided and your family gets an update.</p>
        </div>
      </div>
    </section>
  );
}


function ScrollToSection() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const sectionId = location.hash.substring(1);

      requestAnimationFrame(() => {
        document.getElementById(sectionId)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      });
    }
  }, [location.pathname, location.hash]);

  return null;
}
function switchRole(role) {
  const user = getUser();
  if (user && user.role !== role) {
    clearSession();
    localStorage.removeItem('token');
  }
}


function PlaceForEveryone() {
  return (
    <section className="place-for-everyone">
      <h2>A place for everyone</h2>

      <div className="roles-container">

        <div className="role-card">
          <h3>Senior</h3>

          <p>
            Get a helping hand with errands, light
            household tasks, or a friendly visit.
          </p>

          <Link
            to="/senior"
            className="role-dashboard-link"
            onClick={() => switchRole('senior')}
          >
            Open senior dashboard →
          </Link>
        </div>

        <div className="role-card">
          <h3>Family Caregiver</h3>

          <p>
            Arrange non-medical support for a loved
            one and stay informed along the way.
          </p>

          <Link
            to="/caregiver"
            className="role-dashboard-link"
            onClick={() => switchRole('caregiver')}
          >
            Open caregiver dashboard →
          </Link>
        </div>

        <div className="role-card">
          <h3>Volunteer</h3>

          <p>
            Offer your time for non-medical help and
            companionship in your neighborhood.
          </p>

          <Link
            to="/volunteer"
            className="role-dashboard-link"
            onClick={() => switchRole('volunteer')}
          >
            Open volunteer dashboard →
          </Link>
        </div>

      </div>
    </section>
  );
}


function Message() {
  return (
    <div className="message">
      <p>All volunteers are vetted and approved</p>
    </div>
  );
}


function Footer() {
  return (
    <footer className="footer">

      <div className="footer-brand">
        <Link to="/" className="footer-home">
          <h2>SilverNest</h2>
        </Link>

        <p>
          &copy; 2026 SilverNest. Neighbors helping neighbors.
        </p>
      </div>

      <div className="footer-links">
        <Link to="/about">About</Link>
        <Link to="/contact">Contact</Link>
        <Link to="/safety">Safety</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/terms">Terms of Service</Link>
      </div>

    </footer>
  );
}


// =====================================================
// LOGIN
// =====================================================

function Login() {
  const [loginError, setLoginError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [needsActivation, setNeedsActivation] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  async function handleLogin(event) {
    event.preventDefault();

    setLoginError('');
    setNeedsActivation(false);
    setSubmitting(true);

    const email =
      event.currentTarget.elements.email.value.trim();

    const password =
      event.currentTarget.elements.password.value;

    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: { email, password }
      });

      if (!data.token || !data.user?.role) {
        throw new Error('Invalid login response.');
      }

      saveSession(data.token, data.user);

      // Compatibility with existing admin pages
      localStorage.setItem('token', data.token);

      const user = data.user;

      let target = {
        senior: '/senior',
        caregiver: '/caregiver',
        admin: '/admin'
      }[user.role];

      if (user.role === 'volunteer') {
        target =
          user.volunteerApprovalStatus === 'approved'
            ? '/volunteer'
            : '/volunteer-pending';
      }

      const from = location.state?.from;
      const roleHome = { senior: '/senior', caregiver: '/caregiver', volunteer: '/volunteer', admin: '/admin' }[user.role];
      const goBack = from && roleHome && from.startsWith(roleHome);
      navigate(goBack ? from : (target || '/'), { replace: true });

    } catch (err) {
      setLoginError(err.message || 'Login failed.');

      if (
        err.status === 403 &&
        /verify/i.test(err.message)
      ) {
        sessionStorage.setItem(
          'silvernestSignup',
          JSON.stringify({ email })
        );

        setNeedsActivation(true);
      }

    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">

      <div className="login-card">

        <h2>SilverNest</h2>
        <h3>Welcome back</h3>

        {loginError && (
          <div className="login-error">

            <strong>{loginError}</strong>

            {needsActivation ? (
              <p>
                <Link to="/check-email">
                  Request a new activation link
                </Link>
              </p>
            ) : (
              <p>Check your details and try again.</p>
            )}

          </div>
        )}

        <form onSubmit={handleLogin}>

          <label htmlFor="email">
            Email address
          </label>

          <input
            type="email"
            id="email"
            name="email"
            placeholder="Enter your email"
            disabled={submitting}
            required
          />

          <label htmlFor="password">
            Password
          </label>

          <input
            type={showPassword ? 'text' : 'password'}
            id="password"
            name="password"
            placeholder="Enter your password"
            disabled={submitting}
            required
          />

          <button
            type="button"
            className="show-password"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword
              ? 'Hide password'
              : 'Show password'}
          </button>

          <a href="#forgot-password">
            Forgot password?
          </a>

          <button
            type="submit"
            className="login-submit"
            disabled={submitting}
          >
            {submitting ? 'Logging in...' : 'Log In'}
          </button>

        </form>
        
        <div className="login-demo-note" style={{ fontSize: '0.85rem', marginTop: '1rem', opacity: 0.85 }}>
          <strong>Demo accounts</strong> (password <code>DemoPass123</code>):
          <br />senior.demo@silvernest.test
          <br />caregiver.demo@silvernest.test
          <br />volunteer.approved.demo@silvernest.test
        </div>

        <p>
          Don't have an account?{' '}
          <Link to="/signup">
            Create account.
          </Link>
        </p>

      </div>

      <p className="login-tagline">
        Trusted local help for everyday, non-medical tasks.
      </p>

    </div>
  );
}


// =====================================================
// SIGNUP
// =====================================================

const ROLE_VALUES = {
  Senior: 'senior',
  'Family Caregiver': 'caregiver',
  Volunteer: 'volunteer'
};


function Signup() {
  const [role, setRole] = useState('Senior');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [volunteerFile, setVolunteerFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const selectedRole =
      new URLSearchParams(location.search).get('role');

    if (selectedRole && ROLE_VALUES[selectedRole]) {
      setRole(selectedRole);

      sessionStorage.setItem(
        'silvernestSignup',
        JSON.stringify({ role: selectedRole })
      );
    }
  }, [location.search]);


  function handleVolunteerFile(event) {
    const file = event.target.files?.[0];

    setFileError('');
    setVolunteerFile(null);

    if (!file) return;

    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png'
    ];

    if (
      !allowedTypes.includes(file.type) ||
      !/\.(pdf|jpg|jpeg|png)$/i.test(file.name)
    ) {
      setFileError(
        'Only PDF, JPG, or PNG files are allowed.'
      );

      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFileError(
        'File size must not exceed 5 MB.'
      );

      event.target.value = '';
      return;
    }

    setVolunteerFile(file);
  }


  async function handleSignup(event) {
    event.preventDefault();

    setSignupError('');

    const form = event.currentTarget;

    if (
      password.length < 8 ||
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setSignupError(
        'Password must have at least 8 characters, with upper case, lower case and a number.'
      );
      return;
    }

    if (password !== confirmPassword) {
      setSignupError('Passwords do not match.');
      return;
    }

    if (role === 'Volunteer' && !volunteerFile) {
      setSignupError(
        fileError || 'Please upload your ID or vetting document.'
      );
      return;
    }

    if (!agreeToTerms) {
      setSignupError(
        'You must agree to the Terms and Privacy Policy.'
      );
      return;
    }

    const email =
      form.elements.signupEmail.value.trim();

    const data = new FormData();

    data.append(
      'fullName',
      form.elements.fullName.value.trim()
    );

    data.append('email', email);

    data.append(
      'phone',
      form.elements.phone.value.trim()
    );

    data.append('password', password);
    data.append('confirmPassword', confirmPassword);
    data.append('role', ROLE_VALUES[role]);
    data.append('acceptedTerms', String(agreeToTerms));

    if (role === 'Volunteer') {
      data.append('document', volunteerFile);
    }

    setSubmitting(true);

    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: data
      });

      sessionStorage.setItem(
        'silvernestSignup',
        JSON.stringify({ email, role })
      );

      navigate('/check-email', {
        state: { role, email }
      });

    } catch (err) {
      setSignupError(
        err.errors?.length
          ? err.errors.map((e) => e.message).join(' ')
          : err.message
      );

    } finally {
      setSubmitting(false);
    }
  }


  return (
    <>
      <Navbar />

      <div className="signup-page">
        <div className="signup-card">

          <h2>Create your account</h2>

          <p>
            Choose your role, then tell us a little about you.
          </p>

          <form onSubmit={handleSignup}>

            <div className="role-selector">

              {[
                'Senior',
                'Family Caregiver',
                'Volunteer'
              ].map((option) => (

                <label key={option}>

                  <input
                    type="radio"
                    name="role"
                    value={option}
                    checked={role === option}
                    onChange={() => {
                      setRole(option);
                      setSignupError('');
                      setFileError('');
                    }}
                  />

                  {option}

                </label>

              ))}

            </div>

            <div className="signup-fields">

              <div className="signup-row">

                <div className="signup-field">

                  <label htmlFor="fullName">
                    Full name
                  </label>

                  <input
                    type="text"
                    id="fullName"
                    name="fullName"
                    placeholder="Your full name"
                    minLength={2}
                    required
                  />

                </div>

                <div className="signup-field">

                  <label htmlFor="phone">
                    Phone number
                  </label>

                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    placeholder="05X XXX XXXX"
                    maxLength={10}
                    pattern="05[0-9]{8}"
                    title="Enter a 10-digit phone number starting with 05"
                    required
                  />

                </div>

              </div>

              <div className="signup-field">

                <label htmlFor="signupEmail">
                  Email
                </label>

                <input
                  type="email"
                  id="signupEmail"
                  name="signupEmail"
                  placeholder="name@example.com"
                  required
                />

              </div>

            </div>

            <div className="signup-row signup-passwords">

              <div className="signup-field">

                <label htmlFor="signupPassword">
                  Password
                </label>

                <div className="signup-password-wrapper">

                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="signupPassword"
                    placeholder="Create a password"
                    value={password}
                    onChange={(e) =>
                      setPassword(e.target.value)
                    }
                    required
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(!showPassword)
                    }
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>

                </div>

              </div>

              <div className="signup-field">

                <label htmlFor="confirmPassword">
                  Confirm password
                </label>

                <div className="signup-password-wrapper">

                  <input
                    type={
                      showConfirmPassword
                        ? 'text'
                        : 'password'
                    }
                    id="confirmPassword"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) =>
                      setConfirmPassword(e.target.value)
                    }
                    required
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(
                        !showConfirmPassword
                      )
                    }
                  >
                    {showConfirmPassword ? 'Hide' : 'Show'}
                  </button>

                </div>

              </div>

            </div>

            <p className="password-hint">
              At least 8 characters, with upper case,
              lower case and a number.
            </p>

            {role === 'Volunteer' && (

              <div className="volunteer-upload">

                <label htmlFor="volunteerFile">
                  ID / Vetting Information
                </label>

                <label
                  htmlFor="volunteerFile"
                  className="upload-box"
                >

                  <span>
                    {volunteerFile
                      ? volunteerFile.name
                      : 'Upload ID or vetting document'}
                  </span>

                  <small>
                    PDF, JPG or PNG, up to 5 MB
                  </small>

                </label>

                <input
                  id="volunteerFile"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="volunteer-file-input"
                  onChange={handleVolunteerFile}
                  aria-label="Upload ID or vetting document"
                />

                {fileError && (
                  <p className="file-error" role="alert">
                    {fileError}
                  </p>
                )}

                <p className="volunteer-note">
                  Volunteer accounts require admin approval
                  before you can accept tasks.
                </p>

              </div>

            )}

            <div className="signup-terms">

              <label>

                <input
                  type="checkbox"
                  checked={agreeToTerms}
                  onChange={(e) =>
                    setAgreeToTerms(e.target.checked)
                  }
                />

                <span>
                  I agree to the Terms and Privacy Policy
                </span>

              </label>

            </div>

            {signupError && (
              <p className="signup-error" role="alert">
                {signupError}
              </p>
            )}

            <button
              type="submit"
              className="create-account-btn"
              disabled={submitting}
            >
              {submitting
                ? 'Creating account...'
                : 'Create Account'}
            </button>

            <p className="signup-login-link">
              Already have an account?{' '}
              <Link to="/login">
                Log In
              </Link>
            </p>

          </form>

        </div>
      </div>
    </>
  );
}


// =====================================================
// ACCOUNT ACTIVATION
// =====================================================

function ActivationLayout({ icon, title, children }) {
  return (
    <>
      <Navbar />

      <main className="signup-page activation-page">

        <section className="signup-card activation-card">

          <div
            className="activation-icon"
            aria-hidden="true"
          >
            {icon}
          </div>

          <h2>{title}</h2>

          {children}

        </section>

      </main>
    </>
  );
}


function CheckEmail() {
  const signup = JSON.parse(
    sessionStorage.getItem('silvernestSignup') || '{}'
  );

  const email = signup.email;

  const [message, setMessage] = useState('');

  async function resendEmail() {
    if (!email) {
      setMessage(
        'Please sign up again so we know where to send the link.'
      );
      return;
    }

    try {
      await apiFetch('/auth/resend-activation', {
        method: 'POST',
        body: { email }
      });

      setMessage('A new activation link has been sent.');

    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <ActivationLayout
      icon="✉"
      title="Check your email to activate your account"
    >

      <p>
        We sent an activation link to{' '}
        <strong>
          {email || 'your email address'}
        </strong>.
        Click the link to finish setting up your account.
      </p>

      <button
        type="button"
        className="activation-secondary-btn"
        onClick={resendEmail}
      >
        Resend activation email
      </button>

      {message && (
        <p className="activation-message">
          {message}
        </p>
      )}

      <Link
        to="/signup"
        className="activation-back"
      >
        Back to Sign Up
      </Link>

    </ActivationLayout>
  );
}


function VolunteerPending() {
  return (
    <ActivationLayout
      icon="◷"
      title="Your application is waiting for admin approval"
    >

      <p>
        Thanks for confirming your email.
        An administrator is reviewing your verification
        document. You can accept tasks once you are approved.
      </p>

      <Link
        to="/"
        className="create-account-btn activation-primary-btn"
      >
        Back to Home
      </Link>

    </ActivationLayout>
  );
}


function ActivationExpired() {
  const [email, setEmail] = useState(
    JSON.parse(
      sessionStorage.getItem('silvernestSignup') || '{}'
    ).email || ''
  );

  const [message, setMessage] = useState('');

  async function resend() {
    try {
      await apiFetch('/auth/resend-activation', {
        method: 'POST',
        body: { email }
      });

      setMessage(
        'If that account needs activation, a new link has been sent.'
      );

    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <ActivationLayout
      icon="!"
      title="This activation link is invalid or has expired"
    >

      <p>
        For your security, activation links expire after
        24 hours. Request a new one below.
      </p>

      <input
        type="email"
        placeholder="Your email address"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <button
        type="button"
        className="create-account-btn activation-primary-btn"
        onClick={resend}
      >
        Resend activation email
      </button>

      {message && (
        <p className="activation-message">
          {message}
        </p>
      )}

      <Link
        to="/signup"
        className="activation-back"
      >
        Back to Sign Up
      </Link>

    </ActivationLayout>
  );
}


function AccountActivated() {
  return (
    <ActivationLayout
      icon="✓"
      title="Your account is active"
    >

      <p>
        Thanks for confirming your email.
        You can now log in to SilverNest.
      </p>

      <Link
        to="/login"
        className="create-account-btn activation-primary-btn"
      >
        Log In
      </Link>

    </ActivationLayout>
  );
}
const servicesData = [
  {
    id: "grocery",
    title: "Grocery Pickup",
    category: "Grocery",
    description: "Groceries picked up and delivered."
  },
  {
    id: "pharmacy",
    title: "Pharmacy Pickup",
    category: "Pharmacy",
    description: "Collect your pharmacy essentials."
  },
  {
    id: "chores",
    title: "Light Household Chores",
    category: "Chores",
    description: "A hand with light tidying at home."
  },
  {
    id: "walks",
    title: "Accompanied Walks",
    category: "Walks",
    description: "Friendly company on a local walk."
  }
];

function ServicesCatalog() {
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [category, setCategory] = useState("All");

  const filteredServices = servicesData.filter((service) => {
    const matchesCategory =
      category === "All" || service.category === category;

    const matchesSearch = service.title
      .toLowerCase()
      .includes(searchQuery.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  function handleSearch(event) {
    event.preventDefault();
    setSearchQuery(searchInput.trim().slice(0, 50));
  }

  function clearFilters() {
    setSearchInput("");
    setSearchQuery("");
    setCategory("All");
  }

  return (
    <>
      <Navbar />

      <main className="services-page">
        <h1>Our Services</h1>
        <p>
          Everyday, non-medical help from vetted volunteers
          in your neighborhood.
        </p>

        
        <form onSubmit={handleSearch} className="services-search">
          <input
            type="text"
            placeholder="Search services (e.g., pharmacy)"
            value={searchInput}
            maxLength={50}
            onChange={(event) =>
              setSearchInput(event.target.value)
            }
          />
          <button type="submit">Search</button>
        </form>

        {/* Category filters */}
        <div className="services-filters">
          {["All", "Grocery", "Pharmacy", "Chores", "Walks"].map(
            (item) => (
              <button
                key={item}
                type="button"
                className={category === item ? "active" : ""}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            )
          )}
        </div>

        {/* Service cards / No results */}
        {filteredServices.length > 0 ? (
          <div className="services-grid">
            {filteredServices.map((service) => (
              <div className="service-card" key={service.id}>
                <div className="service-icon" />

                <div className="service-info">
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                </div>

                <Link
                  to={`/services/${service.id}`}
                  className="service-learn-btn"
                >
                  Learn more
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="services-empty">
            <div className="service-icon" />
            <h3>No results found</h3>
            <p>
              No services match "{searchQuery}".
              Try another search or clear your filters.
            </p>
            <button type="button" onClick={clearFilters}>
              Clear Filters
            </button>
          </div>
        )}

        {/* Recent requests */}
        <section className="recent-requests">
          <h2>Recent requests in your community</h2>

          {[
            ["Grocery Pickup", "Northside", "Today, 2–4 PM"],
            ["Pharmacy Pickup", "Oak Park", "Tomorrow, 10 AM"],
            ["Accompanied Walks", "Riverside", "Tomorrow, 3 PM"]
          ].map(([name, area, time]) => (
            <div className="request-row" key={name}>
              <strong>{name}</strong>
              <span>{area}</span>
              <span>{time}</span>
              <Link to="/signup?role=Volunteer">
                Sign up to accept
              </Link>
            </div>
          ))}
        </section>
      </main>

      <Footer />
    </>
  );
}

const serviceDetailsData = {
  grocery: {
    title: "Grocery Pickup",
    description:
      "A vetted volunteer picks up your groceries and delivers them to your door.",
    included: [
      "Picking up your prepared grocery order",
      "Delivery to your doorstep",
      "A confirmation note when done"
    ],
    excluded: [
      "Paying for groceries",
      "Buying items without your prior approval",
      "Heavy lifting or moving furniture"
    ]
  },

  pharmacy: {
    title: "Pharmacy Pickup",
    description:
      "A vetted volunteer collects your prescription from the pharmacy and brings it to your door.",
    included: [
      "Collecting prescriptions that are already prepared",
      "Delivery to your doorstep",
      "A confirmation note and photo when done"
    ],
    excluded: [
      "Medical advice of any kind",
      "Giving or administering medication",
      "Buying anything without your prior approval"
    ]
  },

  chores: {
    title: "Light Household Chores",
    description:
      "A vetted volunteer helps with simple household tasks.",
    included: [
      "Light tidying and organizing",
      "Simple household assistance",
      "Confirmation when the task is completed"
    ],
    excluded: [
      "Heavy lifting",
      "Professional cleaning services",
      "Repairs requiring specialized skills"
    ]
  },

  walks: {
    title: "Accompanied Walks",
    description:
      "A vetted volunteer provides friendly companionship during a local walk.",
    included: [
      "Companionship during a local walk",
      "Walking at a comfortable pace",
      "Confirmation when the walk is completed"
    ],
    excluded: [
      "Medical supervision",
      "Physical therapy",
      "Emergency medical assistance"
    ]
  }
};

function ServiceDetails() {
  const { id } = useParams();

  const service = serviceDetailsData[id];

  if (!service) {
    return (
      <>
        <Navbar />
        <main className="service-details-page">
          <h1>Service not found</h1>
          <Link to="/services">Back to Services</Link>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />

      <main className="service-details-page">

        {/* Breadcrumb */}
        <div className="service-breadcrumb">
          <Link to="/services">Services</Link>
          <span> / {service.title}</span>
        </div>

        {/* Service introduction */}
        <h1>{service.title}</h1>
        <p className="service-details-description">
          {service.description}
        </p>

        {/* Included and excluded */}
        <div className="service-details-grid">

          <div className="service-details-card">
            <h3>What's included</h3>
            <ul>
              {service.included.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="service-details-card">
            <h3>What's not included</h3>
            <ul>
              {service.excluded.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

        </div>

        {/* How it works */}
        <section className="service-details-steps">
          <h2>How it works</h2>

          <div className="service-steps-grid">
            <div>
              <span>1</span>
              Create an account and post the request.
            </div>

            <div>
              <span>2</span>
              A vetted volunteer nearby accepts it.
            </div>

            <div>
              <span>3</span>
              Delivery is confirmed and family is notified.
            </div>
          </div>
        </section>

        {/* Action buttons */}
        <div className="service-details-actions">
          <Link
            to="/signup"
            className="service-request-btn"
          >
            Sign up to request this
          </Link>

          <Link
            to="/services"
            className="service-back-btn"
          >
            Back to Services
          </Link>
        </div>

        <p className="service-details-note">
          Volunteers are vetted and approved by an admin
          before they can help.
        </p>

      </main>

      <Footer />
    </>
  );
}


// =====================================================
// HOME PAGE
// =====================================================

function HomePage() {
  return (
    <>
      <Navbar />
      <IntroSection />
      <HowItWorks />
      <PlaceForEveryone />
      <Message />
    </>
  );
}


// =====================================================
// FOOTER PAGES
// =====================================================

function About() {
  return (
    <div className="footer-page">

      <h1>About SilverNest</h1>

      <p>
        SilverNest connects seniors and family caregivers
        with vetted local volunteers for everyday non-medical
        assistance and companionship.
      </p>

      <h2>Our Mission</h2>

      <p>
        To build a supportive community where seniors can
        receive trusted help while staying independent.
      </p>

    </div>
  );
}


function Contact() {
  return (
    <div className="footer-page">

      <h1>Contact Us</h1>

      <p>
        Have a question or need assistance?
      </p>

      <h2>Get in Touch</h2>

      <p>
        Contact the SilverNest support team for help with
        your account, volunteer registration, or assistance requests.
      </p>

      <p>
        Our team is here to support you.
      </p>

    </div>
  );
}


function Safety() {
  return (
    <>
      <Navbar />
      <div className="footer-page">
        <h1>Safety at SilverNest</h1>

        <p>
          Your safety and trust are our priorities.
        </p>

        <h2>Volunteer Verification</h2>

        <p>
          Volunteers must complete a verification process
          and receive administrator approval before helping seniors.
        </p>

        <h2>Non-Medical Assistance</h2>

        <p>
          SilverNest volunteers provide everyday assistance
          and companionship, not medical treatment or emergency services.
        </p>

        <h2>Report a Concern</h2>

        <p>
          Users can report safety concerns for administrator review.
        </p>

        <ReportConcernForm />
      </div>
    </>
  );
}


function PrivacyPolicy() {
  return (
    <div className="footer-page">

      <h1>Privacy Policy</h1>

      <p>
        SilverNest is designed to respect the privacy
        of seniors, caregivers, and volunteers.
      </p>

      <h2>Information We Collect</h2>

      <p>
        Account information, contact details, and assistance
        request information may be used to support the platform.
      </p>

      <h2>How Information Is Used</h2>

      <p>
        Information supports account management,
        volunteer matching, and communication between users.
      </p>

      <h2>Privacy and Security</h2>

      <p>
        Personal information should only be accessible
        to authorized users for appropriate purposes.
      </p>

    </div>
  );
}


function Terms() {
  return (
    <div className="footer-page">

      <h1>Terms of Service</h1>

      <p>
        By using SilverNest, users agree to follow
        the platform's community guidelines.
      </p>

      <h2>Acceptable Use</h2>

      <p>
        Users must provide accurate information
        and treat other community members respectfully.
      </p>

      <h2>Volunteer Responsibilities</h2>

      <p>
        Volunteers must be approved before accepting requests
        and must only perform permitted non-medical tasks.
      </p>

      <h2>Platform Responsibilities</h2>

      <p>
        SilverNest provides a platform for coordinating
        community assistance and reporting concerns.
      </p>

    </div>
  );
}


// =====================================================
// APPLICATION ROUTES
// =====================================================

function App() {
  const { pathname } = useLocation();

  return (
    <>
      <ScrollToSection />

      <Routes>

        {/* Public routes */}

        <Route
          path="/"
          element={<HomePage />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/signup"
          element={<Signup />}
        />

        <Route
          path="/services"
          element={
            <>
              <Navbar />
              <Services />
            </>
          }
        />

        {/* Account activation */}

        <Route
          path="/check-email"
          element={<CheckEmail />}
        />

        <Route
          path="/activate/:token"
          element={<Activate />}
        />

        <Route
          path="/account-activated"
          element={<AccountActivated />}
        />

        <Route
          path="/activation-expired"
          element={<ActivationExpired />}
        />

        <Route
          path="/confirm-email/:token"
          element={<ConfirmEmail />}
        />

        <Route
          path="/volunteer-pending"
          element={<VolunteerPending />}
        />

        {/* Senior */}

        <Route
          path="/senior"
          element={
            <ProtectedRoute roles={['senior']}>
              <MemberFeatures />
            </ProtectedRoute>
          }
        />

        {/* Caregiver */}

        <Route
          path="/caregiver"
          element={
            <ProtectedRoute roles={['caregiver']}>
              <MemberFeatures />
            </ProtectedRoute>
          }
        />

        {/* Volunteer */}

        <Route
          path="/volunteer"
          element={
            <ProtectedRoute roles={['volunteer']}>
              <VolunteerDashboard />
            </ProtectedRoute>
          }
        />

        {/* Footer pages */}

        <Route
          path="/about"
          element={<About />}
        />

        <Route
          path="/contact"
          element={<Contact />}
        />

        <Route
          path="/safety"
          element={<Safety />}
        />

        <Route
          path="/privacy"
          element={<PrivacyPolicy />}
        />

        <Route
          path="/terms"
          element={<Terms />}
        />

        {/* Protected admin routes */}

        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/users"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminUsers />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/volunteers"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminVolunteers />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/requests"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminRequests />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/issues"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminIssues />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/statistics"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminStatistics />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/settings"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminSettings />
            </ProtectedRoute>
          }
        />

        {/* Not found */}
        
        <Route path="/services/:id" element={<ServiceDetails />} />

        <Route
          path="*"
          element={<NotFound />}
        />

      </Routes>

      {!pathname.startsWith('/admin') && <Footer />}

    </>
  );
}

export default App;