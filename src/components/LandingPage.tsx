import { Link, getRouteApi } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  HeartHandshake,
  Mail,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  Sparkles,
  Palette,
  Trophy,
  CalendarDays,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DEFAULT_SCHOOL_NAME, SchoolMark } from "@/components/SchoolBrand";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import "@/landing.css";
import MaterialButton from "@mui/material/Button";

const values = [
  {
    icon: BookOpen,
    title: "A curious mind.",
    body: "Learning that encourages questions, builds understanding and inspires the next discovery.",
  },
  {
    icon: HeartHandshake,
    title: "A strong character.",
    body: "Respect, kindness and responsibility. Values that matter in the classroom and beyond.",
  },
  {
    icon: Sparkles,
    title: "A world of possibility.",
    body: "Space to explore interests, discover strengths and grow in confidence, every day.",
  },
];
const experiences = [
  {
    number: "01",
    icon: GraduationCap,
    title: "Learning with purpose",
    body: "A thoughtful approach to education that puts understanding, progress and the individual learner first.",
  },
  {
    number: "02",
    icon: Trophy,
    title: "Room to discover",
    body: "The confidence to take part, try something new and find a passion beyond the classroom.",
  },
  {
    number: "03",
    icon: Palette,
    title: "Space to create",
    body: "Fresh ideas and individual expression, celebrated as part of a well-rounded school experience.",
  },
  {
    number: "04",
    icon: HeartHandshake,
    title: "A community that cares",
    body: "Meaningful connections between school and home, with each child at the heart of the conversation.",
  },
];
function parseImages(value?: string): string[] {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed)
      ? parsed.filter((url): url is string => typeof url === "string" && !!url.trim())
      : [];
  } catch {
    return [];
  }
}
function webLink(value?: string) {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

const indexRoute = getRouteApi("/");

export default function LandingPage() {
  const { user } = useAuth();
  // Seeded from the route loader (fetched during SSR) so the hero renders the real content on the
  // first paint — no flash of the built-in defaults on reload.
  const loaderData = indexRoute.useLoaderData() as
    | { landing?: Awaited<ReturnType<typeof api.public.landing>> | null }
    | undefined;
  const { data: school } = useQuery({
    queryKey: ["public-landing"],
    queryFn: () => api.public.landing(),
    initialData: loaderData?.landing ?? undefined,
    staleTime: 60_000,
  });
  const name = school?.name?.trim() || DEFAULT_SCHOOL_NAME;
  const images = parseImages(school?.heroImages);
  const [slide, setSlide] = useState(0);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const availableImages = images.filter((src) => !failedImages.includes(src));
  const currentImage = availableImages[slide % (availableImages.length || 1)];
  // Rotate the hero photos on their own (every 6s), pausing while the visitor hovers or
  // focuses the photo, and not at all for visitors who ask for reduced motion.
  const [photoPaused, setPhotoPaused] = useState(false);
  useEffect(() => {
    if (availableImages.length < 2 || photoPaused) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setSlide((p) => p + 1), 6000);
    return () => window.clearInterval(id);
  }, [availableImages.length, photoPaused]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", message: "" });
  const submit = useMutation({
    mutationFn: () =>
      api.public.submitInquiry({
        ...form,
        fullName: form.fullName.trim(),
        message: form.message.trim(),
      }),
    onSuccess: () => {
      setSent(true);
      setForm({ fullName: "", email: "", phone: "", message: "" });
    },
  });
  const address = [school?.address, school?.city, school?.province, school?.country]
    .filter((part) => part?.trim())
    .join(", ");
  const phone = school?.phone?.trim();
  const email = school?.email?.trim();
  const website = webLink(school?.website);
  const facebook = webLink(school?.facebookUrl);
  const map = webLink(school?.mapUrl);
  const workspace = user ? "/dashboard" : "/auth";
  useEffect(() => {
    document.title = name + " — A place to grow";
  }, [name]);
  const navigation = (
    <>
      <a href="#about" onClick={() => setMenuOpen(false)}>
        Our school
      </a>
      <a href="#experience" onClick={() => setMenuOpen(false)}>
        The experience
      </a>
      <a href="#admissions" onClick={() => setMenuOpen(false)}>
        Admissions
      </a>
      <a href="#inquiries" onClick={() => setMenuOpen(false)}>
        Get in touch
      </a>
    </>
  );

  return (
    <div className="academy-site">
      <a className="skip-link" href="#academy-main">
        Skip to main content
      </a>
      <div className="academy-utility">
        <div className="academy-wrap">
          <span>{school?.motto || "Rooted in values. Reaching for possibility."}</span>
          <Link to={workspace}>
            Parent & staff portal <ArrowUpRight size={13} />
          </Link>
        </div>
      </div>
      <header className="academy-header">
        <div className="academy-wrap academy-nav">
          <a className="academy-brand" href="#" aria-label={name + " home"}>
            <SchoolMark src={school?.logoUrl} />
            <span>
              {name}
              <small>{school?.motto || "Learn. Belong. Become."}</small>
            </span>
          </a>
          <nav aria-label="School website" className="academy-desktop-nav">
            {navigation}
          </nav>
          <MaterialButton
            component="a"
            href="#inquiries"
            className="academy-button academy-button-small academy-nav-enquire"
          >
            Enquire now <ArrowUpRight size={15} />
          </MaterialButton>
          <button
            className="academy-menu-button"
            aria-label="Open school navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={22} />
          </button>
        </div>
      </header>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent className="academy-mobile-menu" side="right">
          <SheetTitle>Explore {name}</SheetTitle>
          <SheetDescription>Discover the school or contact our team.</SheetDescription>
          <nav aria-label="Mobile school website">
            {navigation}
            <Link to={workspace}>
              Parent & staff portal <ArrowUpRight size={18} />
            </Link>
          </nav>
        </SheetContent>
      </Sheet>
      <main id="academy-main" tabIndex={-1}>
        <section className="academy-hero academy-wrap" aria-labelledby="academy-hero-heading">
          <div className="academy-hero-copy">
            <p className="academy-eyebrow">
              <span /> A brighter beginning
            </p>
            <h1 id="academy-hero-heading">
              {school?.heroHeading || (
                <>
                  Great futures
                  <br />
                  begin with
                  <br />
                  <em>room to grow.</em>
                </>
              )}
            </h1>
            <p className="academy-hero-description">
              {school?.heroSubtext ||
                "Welcome to " +
                  name +
                  ". A place for curious minds, strong values and the confidence to become everything you can be."}
            </p>
            <div className="academy-hero-actions">
              <MaterialButton component="a" href="#inquiries" className="academy-button">
                Discover your next chapter <ArrowUpRight size={18} />
              </MaterialButton>
              <a href="#about" className="academy-text-link">
                Meet our school <ArrowRight size={17} />
              </a>
            </div>
            <div className="academy-hero-note">
              <span className="academy-note-icon">
                <BookOpen size={20} strokeWidth={1.4} />
              </span>
              <p>
                More than an education.
                <br />
                <strong>A foundation for life.</strong>
              </p>
            </div>
          </div>
          <div className="academy-hero-art">
            <div
              className="academy-art-frame"
              onMouseEnter={() => setPhotoPaused(true)}
              onMouseLeave={() => setPhotoPaused(false)}
              onFocus={() => setPhotoPaused(true)}
              onBlur={() => setPhotoPaused(false)}
            >
              <img
                key={currentImage || "illustration"}
                src={currentImage || "/academy-campus-v2.jpg"}
                alt={
                  currentImage
                    ? name + " school community"
                    : "An imagined school campus, illustrated for the academy"
                }
                fetchPriority="high"
                className="animate-fade-in"
                onError={() => {
                  if (currentImage) setFailedImages((previous) => [...previous, currentImage]);
                }}
              />
              <div className="academy-image-caption">
                <span>
                  {currentImage ? "A glimpse of school life" : "Where possibility takes root"}
                </span>
                <ArrowUpRight size={18} />
              </div>
              {availableImages.length > 1 && (
                <div className="academy-photo-controls" aria-label="School photos">
                  <button
                    aria-label="Previous school photo"
                    onClick={() =>
                      setSlide(
                        (previous) =>
                          (previous + availableImages.length - 1) % availableImages.length,
                      )
                    }
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <span aria-live={photoPaused ? "polite" : "off"}>
                    {(slide % availableImages.length) + 1} / {availableImages.length}
                  </span>
                  <button
                    aria-label="Next school photo"
                    onClick={() => setSlide((previous) => previous + 1)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>
            <div className="academy-seal">
              <span>ROOTED IN VALUES</span>
              <BookOpen size={30} strokeWidth={1.2} />
              <span>GROWING TOGETHER</span>
            </div>
            <div className="academy-growth-card">
              <span>
                <Sparkles size={20} strokeWidth={1.5} />
              </span>
              <div>
                <small>A WORLD OF POSSIBILITY</small>
                <strong>Space to become.</strong>
              </div>
            </div>
            <div className="academy-art-foot">
              <span>
                {currentImage ? "Every learner. Every possibility." : "Campus concept illustration"}
              </span>
              <span>01 — THE BEGINNING</span>
            </div>
          </div>
        </section>
        <section className="academy-values" aria-label="Our guiding values">
          <div className="academy-wrap">
            {values.map((value) => (
              <article key={value.title}>
                <value.icon size={25} strokeWidth={1.4} />
                <div>
                  <h2>{value.title}</h2>
                  <p>{value.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section id="about" className="academy-about academy-wrap">
          <div>
            <p className="academy-eyebrow">Welcome to our community</p>
            <h2 className="academy-heading">
              {school?.aboutTitle || (
                <>
                  Small moments.
                  <br />
                  <em>Lasting foundations.</em>
                </>
              )}
            </h2>
            <a className="academy-text-link" href="#experience">
              Explore the school experience <ArrowRight size={17} />
            </a>
          </div>
          <div className="academy-about-copy">
            <p>
              {school?.aboutBody ||
                "The right school is a place where your child is known, encouraged and inspired. Where learning opens doors, friendships create belonging, and each new day brings an opportunity to grow."}
            </p>
            <p>
              We believe in working together with families to build a thoughtful, connected school
              community, with every learner at its heart.
            </p>
            <div className="academy-signature">
              <span className="academy-signature-rule" />
              <div>
                <strong>{school?.headTeacher || name}</strong>
                <span>
                  {school?.headTeacher
                    ? "A welcome from our Head Teacher"
                    : "A place to learn. A place to belong."}
                </span>
              </div>
            </div>
          </div>
        </section>
        <section id="experience" className="academy-experience">
          <div className="academy-wrap">
            <div className="academy-section-top">
              <div>
                <p className="academy-eyebrow">The school experience</p>
                <h2 className="academy-heading">
                  An education for
                  <br />
                  <em>the whole person.</em>
                </h2>
              </div>
              <p>
                Beyond what a child learns,
                <br />
                there is who they become.
              </p>
            </div>
            <div className="academy-experience-grid">
              {experiences.map((experience) => (
                <article key={experience.number}>
                  <div className="academy-experience-icon">
                    <experience.icon size={30} strokeWidth={1.25} />
                    <span>{experience.number}</span>
                  </div>
                  <h3>{experience.title}</h3>
                  <p>{experience.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="academy-connected academy-wrap">
          <div className="academy-connected-art" aria-hidden="true">
            <span className="academy-eyebrow">SCHOOL & HOME, TOGETHER</span>
            <div className="academy-preview-card">
              <span className="academy-preview-icon">
                <BookOpen size={23} />
              </span>
              <div>
                <strong>Your school, connected.</strong>
                <span>The parent & staff workspace</span>
              </div>
              <ShieldCheck size={19} />
            </div>
            {[
              { icon: CalendarDays, title: "Attendance & school updates", label: "Stay informed" },
              { icon: GraduationCap, title: "Learning & report cards", label: "Follow progress" },
              {
                icon: HeartHandshake,
                title: "School & family communication",
                label: "Stay connected",
              },
            ].map((row) => (
              <div className="academy-preview-row" key={row.title}>
                <row.icon size={19} strokeWidth={1.5} />
                <div>
                  <strong>{row.title}</strong>
                  <span>{row.label}</span>
                </div>
                <Check size={16} />
              </div>
            ))}
          </div>
          <div>
            <p className="academy-eyebrow">A closer connection</p>
            <h2 className="academy-heading">
              School life.
              <br />
              <em>Within easy reach.</em>
            </h2>
            <p className="academy-body">
              From attendance and progress to school updates and fees, our secure portal keeps
              parents and staff connected to the details that matter.
            </p>
            <Link to={workspace} className="academy-text-link">
              {user ? "Open your workspace" : "Access the school portal"} <ArrowUpRight size={17} />
            </Link>
          </div>
        </section>
        <section id="admissions" className="academy-admissions">
          <div className="academy-wrap">
            <div>
              <p className="academy-eyebrow">Your next chapter starts here</p>
              <h2>
                Let’s talk about
                <br />
                <em>your child’s future.</em>
              </h2>
            </div>
            <div>
              <p>
                Choosing a school is a personal decision.
                <br />
                We’re here to help you take the next step.
              </p>
              <MaterialButton
                component="a"
                className="academy-button academy-button-gold"
                href="#inquiries"
              >
                Make an admissions enquiry <ArrowUpRight size={18} />
              </MaterialButton>
            </div>
          </div>
        </section>
        <section id="inquiries" className="academy-contact academy-wrap">
          <div className="academy-contact-copy">
            <p className="academy-eyebrow">Start a conversation</p>
            <h2 className="academy-heading">
              Good things begin
              <br />
              <em>with a hello.</em>
            </h2>
            <p className="academy-body">
              Ask about admissions, school life or arranging a visit. Share a little about what
              you’re looking for and our team will be in touch.
            </p>
            <div className="academy-contact-details">
              {phone && (
                <a href={"tel:" + phone.split(/[/,]/)[0].replace(/[^+\d]/g, "")}>
                  <Phone size={18} />
                  <span>
                    <small>Call our team</small>
                    {phone}
                  </span>
                  <ArrowUpRight size={16} />
                </a>
              )}
              {email && (
                <a href={"mailto:" + email}>
                  <Mail size={18} />
                  <span>
                    <small>Send an email</small>
                    {email}
                  </span>
                  <ArrowUpRight size={16} />
                </a>
              )}
              {address &&
                (map ? (
                  <a href={map} target="_blank" rel="noreferrer">
                    <MapPin size={18} />
                    <span>
                      <small>Find our school</small>
                      {address}
                    </span>
                    <ArrowUpRight size={16} />
                  </a>
                ) : (
                  <div>
                    <MapPin size={18} />
                    <span>
                      <small>Find our school</small>
                      {address}
                    </span>
                  </div>
                ))}
            </div>
          </div>
          <div className="academy-form-card">
            {sent ? (
              <div className="academy-form-success" role="status">
                <CheckCircle2 size={42} strokeWidth={1.4} />
                <h3>Thank you for saying hello.</h3>
                <p>Your enquiry has reached our team. We look forward to speaking with you.</p>
                <button
                  className="academy-text-link"
                  onClick={() => {
                    setSent(false);
                    submit.reset();
                  }}
                >
                  Send another enquiry <ArrowRight size={17} />
                </button>
              </div>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!submit.isPending) submit.mutate();
                }}
              >
                <h3>How can we help?</h3>
                <p className="academy-form-intro">Fields marked * are required.</p>
                <div className="academy-form-grid">
                  <div>
                    <label htmlFor="enquiry-name">Your full name *</label>
                    <Input
                      id="enquiry-name"
                      autoComplete="name"
                      required
                      maxLength={150}
                      placeholder="Full name"
                      value={form.fullName}
                      onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="enquiry-phone">Phone number</label>
                    <Input
                      id="enquiry-phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={60}
                      placeholder="Include country code"
                      value={form.phone}
                      onChange={(event) => setForm({ ...form, phone: event.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="enquiry-email">Email address</label>
                  <Input
                    id="enquiry-email"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="enquiry-message">What would you like to know? *</label>
                  <Textarea
                    id="enquiry-message"
                    required
                    maxLength={5000}
                    rows={4}
                    placeholder="Tell us a little about your enquiry…"
                    value={form.message}
                    onChange={(event) => setForm({ ...form, message: event.target.value })}
                  />
                </div>
                {submit.isError && (
                  <p role="alert" className="academy-form-error">
                    {submit.error instanceof Error
                      ? submit.error.message
                      : "Your message could not be sent. Please try again."}
                  </p>
                )}
                <MaterialButton
                  className="academy-button"
                  type="submit"
                  disabled={submit.isPending || !form.fullName.trim() || !form.message.trim()}
                >
                  {submit.isPending ? "Sending your enquiry…" : "Send your enquiry"}
                  <ArrowUpRight size={18} />
                </MaterialButton>
                <p className="academy-form-privacy">
                  <ShieldCheck size={14} />
                  Your details are shared with the school to respond to your enquiry.
                </p>
              </form>
            )}
          </div>
        </section>
      </main>
      <footer className="academy-footer">
        <div className="academy-wrap">
          <div className="academy-footer-top">
            <div>
              <a className="academy-brand" href="#">
                <SchoolMark src={school?.logoUrl} />
                <span>
                  {name}
                  <small>{school?.motto || "Learn. Belong. Become."}</small>
                </span>
              </a>
              <p>{school?.motto || "Rooted in values. Reaching for possibility."}</p>
            </div>
            <div className="academy-footer-links">
              <a href="#about">Our school</a>
              <a href="#admissions">Admissions</a>
              <a href="#inquiries">Get in touch</a>
              <Link to={workspace}>
                School portal <ArrowUpRight size={14} />
              </Link>
              {website && (
                <a href={website} target="_blank" rel="noreferrer">
                  School website <ArrowUpRight size={14} />
                </a>
              )}
              {facebook && (
                <a href={facebook} target="_blank" rel="noreferrer">
                  Facebook <ArrowUpRight size={14} />
                </a>
              )}
            </div>
          </div>
          <div className="academy-footer-bottom">
            <span>
              © {new Date().getFullYear()} {name}. All rights reserved.
            </span>
            <a href="#">
              Back to top <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
