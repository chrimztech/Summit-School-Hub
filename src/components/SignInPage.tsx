import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { DEFAULT_SCHOOL_NAME, SchoolMark, useSchoolBrand } from "@/components/SchoolBrand";
import "@/sign-in.css";
import MaterialButton from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import OutlinedInput from "@mui/material/OutlinedInput";

const features = [
  {
    kicker: "EVERY DAY, A LITTLE CLOSER",
    title: (
      <>
        Great futures.
        <br />
        <em>Stronger connections.</em>
      </>
    ),
    body: "The moments that matter in your child’s school life, brought together in one thoughtful space.",
    icon: HeartHandshake,
    label: "School and home, connected.",
    detail: "Stay close to school updates, learning progress and the conversations that matter.",
  },
  {
    kicker: "FOLLOW EVERY STEP FORWARD",
    title: (
      <>
        Small milestones.
        <br />
        <em>Big possibilities.</em>
      </>
    ),
    body: "Keep learning in focus with access to academic progress, report cards and school information.",
    icon: GraduationCap,
    label: "A clearer view of learning.",
    detail: "Find the school information you need, with access tailored to your account.",
  },
  {
    kicker: "MAKE ROOM FOR WHAT MATTERS",
    title: (
      <>
        Less searching.
        <br />
        <em>More school life.</em>
      </>
    ),
    body: "From attendance to school updates, a connected workspace makes the everyday a little simpler.",
    icon: CalendarDays,
    label: "The school day, organised.",
    detail: "One place for parents and staff to stay informed and ready for what’s next.",
  },
];

export default function SignInPage() {
  const { user, loading, login } = useAuth();
  const { data: brand } = useSchoolBrand();
  const name = brand?.name?.trim() || DEFAULT_SCHOOL_NAME;
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [featureIndex, setFeatureIndex] = useState(0);
  const feature = features[featureIndex];
  useEffect(() => {
    document.title = "Sign in — " + name;
  }, [name]);
  useEffect(() => {
    if (!loading && user)
      navigate({ to: user.mustChangePassword ? "/change-password" : "/dashboard", replace: true });
  }, [loading, user, navigate]);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await login(identifier.trim(), password);
      navigate({
        to: result.mustChangePassword ? "/change-password" : "/dashboard",
        replace: true,
      });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "We couldn’t sign you in. Please check your details and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="school-login">
      <div className="school-login-orbit school-login-orbit-one" aria-hidden="true" />
      <div className="school-login-orbit school-login-orbit-two" aria-hidden="true" />
      <div className="school-login-container">
        <div className="school-login-top">
          <Link to="/" className="school-login-brand">
            <SchoolMark src={brand?.logoUrl} />
            <span>
              {name}
              <small>THE SCHOOL WORKSPACE</small>
            </span>
          </Link>
          <Link to="/" className="school-login-back">
            <ArrowLeft size={14} /> Back to school website
          </Link>
        </div>
        <div className="school-login-layout">
          <section className="school-login-form-section" aria-labelledby="sign-in-heading">
            <p className="school-login-eyebrow">
              <span /> YOUR NEXT CHAPTER STARTS HERE
            </p>
            <h1 id="sign-in-heading">
              Welcome back<span>.</span>
            </h1>
            <p className="school-login-subtitle">
              A little closer to everything that matters.
              <br />
              Sign in with your school account.
            </p>
            <form onSubmit={signIn} aria-busy={busy}>
              <div>
                <label htmlFor="school-login-identifier">Email or phone number</label>
                <OutlinedInput
                  fullWidth
                  suppressHydrationWarning
                  id="school-login-identifier"
                  name="identifier"
                  autoComplete="username"
                  required
                  value={identifier}
                  placeholder="Your school account"
                  onChange={(event) => setIdentifier(event.target.value)}
                  aria-describedby={error ? "school-login-error" : undefined}
                />
              </div>
              <div>
                <label htmlFor="school-login-password">Password</label>
                <div className="school-login-password">
                  <OutlinedInput
                    fullWidth
                    suppressHydrationWarning
                    id="school-login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    placeholder="Enter your password"
                    onChange={(event) => setPassword(event.target.value)}
                    aria-describedby={error ? "school-login-error" : undefined}
                  />
                  <IconButton
                    suppressHydrationWarning
                    type="button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </IconButton>
                </div>
              </div>
              <div className="school-login-form-meta">
                <span>
                  <ShieldCheck size={13} /> School-managed access
                </span>
                <Link to="/forgot-password">Forgot password?</Link>
              </div>
              {error && (
                <p role="alert" id="school-login-error" className="school-login-error">
                  {error}
                </p>
              )}
              <MaterialButton
                variant="contained"
                suppressHydrationWarning
                className="school-login-submit"
                type="submit"
                disabled={busy}
              >
                {busy ? (
                  <>
                    <span className="school-login-spinner" /> Signing you in…
                  </>
                ) : (
                  <>
                    Sign in to your workspace <ArrowRight size={17} />
                  </>
                )}
              </MaterialButton>
            </form>
            {brand?.loginButtonLabel && brand.loginButtonUrl && (
              <a
                href={brand.loginButtonUrl}
                target="_blank"
                rel="noreferrer"
                className="school-login-custom-link"
              >
                {brand.loginButtonLabel}
                <ArrowUpRight size={14} />
              </a>
            )}
            <div className="school-login-help">
              <span className="school-login-help-icon">
                <BookOpen size={18} strokeWidth={1.4} />
              </span>
              <p>
                New to the school workspace?
                <br />
                <strong>Your school administrator can help you get started.</strong>
              </p>
            </div>
          </section>
          <aside className="school-login-feature" aria-label="A connected school experience">
            <div className="school-login-campus" aria-hidden="true">
              <img src="/academy-campus-v2.jpg" alt="" />
            </div>
            <div className="school-login-feature-content" aria-live="polite" aria-atomic="true">
              <p className="school-login-eyebrow">{feature.kicker}</p>
              <h2>{feature.title}</h2>
              <p className="school-login-feature-body">{feature.body}</p>
              <div className="school-login-feature-signature">
                <span className="school-login-feature-line" />
                <span>
                  {name}
                  <small>{brand?.motto || "Learn. Belong. Become."}</small>
                </span>
              </div>
            </div>
            <div className="school-login-belonging" aria-hidden="true">
              <BookOpen size={15} /> Learn. <span /> Belong. <span /> Become.
            </div>
            <div className="school-login-feature-controls">
              <IconButton
                suppressHydrationWarning
                aria-label="Previous school feature"
                onClick={() =>
                  setFeatureIndex((previous) => (previous + features.length - 1) % features.length)
                }
              >
                <ArrowLeft size={18} />
              </IconButton>
              <IconButton
                suppressHydrationWarning
                aria-label="Next school feature"
                onClick={() => setFeatureIndex((previous) => (previous + 1) % features.length)}
              >
                <ArrowRight size={18} />
              </IconButton>
              <span aria-label={"Feature " + (featureIndex + 1) + " of " + features.length}>
                {String(featureIndex + 1).padStart(2, "0")}
                <i />
                03
              </span>
            </div>
            <svg className="school-login-star" viewBox="0 0 300 300" fill="none" aria-hidden="true">
              <path
                d="m150 8 12 107 63-87-43 101 101-43-87 63 107 12-107 12 87 63-101-43 43 101-63-87-12 107-12-107-63 87 43-101-101 43 87-63L-3 161l107-12-87-63 101 43L75 28l63 87L150 8Z"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
            <div className="school-login-floating-card" aria-live="polite">
              <feature.icon size={25} strokeWidth={1.4} />
              <h3>{feature.label}</h3>
              <p>{feature.detail}</p>
              <span className="school-login-card-detail">
                <span>
                  <ShieldCheck size={12} /> Connected. Considered. Secure.
                </span>
                <ArrowUpRight size={19} />
              </span>
            </div>
          </aside>
        </div>
        <footer className="school-login-footer">
          <span>
            © {new Date().getFullYear()} {name}
          </span>
          <span>
            <ShieldCheck size={12} /> A secure space for your school community
          </span>
        </footer>
      </div>
    </main>
  );
}
