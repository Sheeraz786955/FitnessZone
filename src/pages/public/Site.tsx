import { Application } from "../../features/Enrollment";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ChevronDown,
  Clock,
  Mail,
  MapPin,
  Menu,
  Phone,
  ShieldUser,
  X,
  Dumbbell,
  Users,
  MessageCircle,
} from "lucide-react";
import { Brand } from "../../components/ui";
import { useApp } from "../../stores/app";
import { pkr, savings } from "../../utils/fees";
import weights from "../../assets/gym3.jpg";
import gym from "../../assets/gym1.jpg";
import alternate from "../../assets/gym2.jpg";
import lift from "../../assets/gym0.jpg";
import coach from "../../assets/gym5.jpg";
import cardio from "../../assets/gym4.jpg";
import "./site.css";
const routes = [
  ["/", "Home"],
  ["/about", "About"],
  ["/plans", "Membership Plans"],
  ["/trainers", "Trainers"],
  ["/contact", "Contact"],
];
const photos = [weights, lift, coach];
const settings = () => useApp.getState().data!.settings;
function Hero() {
  const [slide, set] = useState(0);
  const s = settings(),
    words = s.tagline.trim().split(/\s+/);
  return (
    <section className="showcase">
      <img src={photos[slide]} alt="" fetchPriority="high" />
      <div className="wrap">
        <div className="eyebrow">{s.gymName}</div>
        <h1>
          {words.map((word, i) => (
            <span key={i}>{word} </span>
          ))}
        </h1>
        <p>
          Build strength, improve your endurance and train at your own pace with
          a membership that fits your routine.
        </p>
        <div className="actions">
          <Link className="btn" to="/plans">
            Explore plans <ArrowRight size={18} />
          </Link>
          <Link className="btn ghost" to="/about">
            About us
          </Link>
        </div>
        <div className="slides">
          <span aria-live="polite">0{slide + 1}</span>
          {photos.map((_, i) => (
            <i key={i} className={i === slide ? "on" : ""} />
          ))}
          03
          <button
            aria-label="Previous photo"
            onClick={() => set((slide + 2) % 3)}
          >
            <ArrowLeft />
          </button>
          <button aria-label="Next photo" onClick={() => set((slide + 1) % 3)}>
            <ArrowRight />
          </button>
        </div>
      </div>
    </section>
  );
}
function Intro() {
  const s = settings();
  const facilities = s.facilities.length
    ? s.facilities
    : ["Free weights", "Cardio equipment", "Personal training space"];
  return (
    <section className="wrap blockspace">
      <div className="split">
        <img src={gym} loading="lazy" alt="Free weights and training floor" />
        <div>
          <div className="eyebrow">About us</div>
          <h2>Inside {s.gymName}</h2>
          <p>
            {s.description === "Fitness club"
              ? "Start with a warm-up, move to the weights and finish with a stretch. Our gym brings strength and cardio equipment together on one floor, with room for independent workouts and one-on-one coaching."
              : s.description}
          </p>
          <Link className="accent" to="/contact">
            Plan your visit <ArrowRight size={18} />
          </Link>
        </div>
      </div>
      <h2 className="mt-12">Gym facilities</h2>
      <div className="tiles">
        {facilities.map((name, i) => (
          <article key={i}>
            <img
              src={[alternate, cardio, coach][i % 3]}
              alt=""
              loading="lazy"
            />
            <h3>{name}</h3>
          </article>
        ))}
      </div>
    </section>
  );
}
function Plans() {
  const { plans, settings: s } = useApp.getState().data!;
  const monthly = plans.find((x) => x.planType === "monthly")!.price;
  return (
    <section className="band">
      <div className="wrap blockspace">
        <div className="eyebrow">Membership plans</div>
        <h2>Choose your membership</h2>
        <div className="prices">
          {[...plans]
            .sort((a, b) => a.durationMonths - b.durationMonths)
            .map((p) => {
              const save = savings(p, monthly),
                available = s.publicSubscriptionsEnabled && p.active;
              return (
                <article
                  key={p.id}
                  className={"card " + (p.featured ? "featured" : "")}
                >
                  {p.featured && <strong>Featured</strong>}
                  <h3>{p.name}</h3>
                  <p>
                    {p.durationMonths} calendar month
                    {p.durationMonths === 1 ? "" : "s"}
                  </p>
                  <h2>{pkr(p.price)}</h2>
                  <small>
                    {save
                      ? "Save " + pkr(save) + " vs monthly"
                      : p.durationMonths === 1
                        ? "Monthly rate"
                        : "No savings vs monthly"}
                  </small>
                  <p>{p.description}</p>
                  <ul>
                    {p.benefits.map((b, i) => (
                      <li key={i}>
                        <Check size={16} />
                        {b}
                      </li>
                    ))}
                  </ul>
                  {available ? (
                    <Link className="btn" to={"/subscribe/" + p.id}>
                      Subscribe Now <ArrowRight size={16} />
                    </Link>
                  ) : (
                    <button className="btn" disabled>
                      Unavailable
                    </button>
                  )}
                </article>
              );
            })}
        </div>
        <p>
          {s.admissionFeeEnabled
            ? "One-time admission fee of " + pkr(s.admissionFee) + "."
            : "No admission fee."}{" "}
          {s.personalTrainingEnabled &&
            "Optional personal training costs " +
              pkr(s.personalTrainerMonthlyFee) +
              " per month."}
        </p>
      </div>
    </section>
  );
}
function Trainers() {
  const people = useApp
    .getState()
    .data!.trainers.filter((t) => t.status === "active" && t.publicVisible)
    .map(({ fullName, specializations, profilePhoto, publicBio }) => ({
      fullName,
      specializations,
      profilePhoto,
      publicBio,
    }));
  return (
    <section className="wrap blockspace">
      <div className="eyebrow">Our trainers</div>
      <h2>Meet the team</h2>
      <div className="split team">
        <img
          src={coach}
          alt="Coach helping an athlete with push-ups"
          loading="lazy"
        />
        <div>
          {people.length ? (
            people.map((t, i) => (
              <article key={i}>
                {t.profilePhoto ? (
                  <img alt="" src={t.profilePhoto} />
                ) : (
                  <span>
                    {t.fullName
                      .split(" ")
                      .map((x) => x[0])
                      .slice(0, 2)}
                  </span>
                )}
                <div>
                  <h3>{t.fullName}</h3>
                  <div className="muted capitalize">
                    {t.specializations.join(" · ")}
                  </div>
                  {t.publicBio && <p>{t.publicBio}</p>}
                </div>
              </article>
            ))
          ) : (
            <p>No public trainer profiles available.</p>
          )}
        </div>
      </div>
    </section>
  );
}
function Benefits() {
  const s = settings();
  return (
    <div className="band">
      <div className="wrap perks">
        {(s.benefits.length
          ? s.benefits
          : [
              "Open seven days a week",
              "Four membership options",
              ...(s.personalTrainingEnabled
                ? ["Optional personal coaching"]
                : []),
            ]
        ).map((v, i) => {
          const Icon = [Clock, Dumbbell, Users][i % 3];
          return (
            <div key={i}>
              <Icon />
              {v}
            </div>
          );
        })}
      </div>
    </div>
  );
}
function Faq() {
  const s = settings();
  const list = s.faqs.length
    ? s.faqs
    : [
        {
          question: "When can I train?",
          answer:
            "Visit any day between " +
            s.openingTime +
            " and " +
            s.closingTime +
            " (Karachi time).",
        },
        {
          question: "Which membership lengths are available?",
          answer:
            "Choose one, three, six or twelve calendar months. See Membership Plans for current availability.",
        },
        {
          question: "Do I pay admission each time I renew?",
          answer:
            "No. Once your admission fee is paid or waived, it stays settled.",
        },
        {
          question: "Is personal training included?",
          answer: s.personalTrainingEnabled
            ? "Coaching is optional and costs " +
              pkr(s.personalTrainerMonthlyFee) +
              " per month for your full membership term."
            : "Personal training is currently unavailable.",
        },
      ];
  return (
    <section className="wrap blockspace split faq">
      <div>
        <div className="eyebrow">FAQs</div>
        <h2>Frequently asked questions</h2>
      </div>
      <div>
        {list.map((f, i) => (
          <details key={i}>
            <summary>
              {f.question}
              <ChevronDown />
            </summary>
            <p>{f.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
function Contact() {
  const s = settings(),
    digits = s.whatsappNumber.replace(/\D/g, ""),
    wa = digits.replace(/^03/, "923");
  return (
    <section className="band">
      <div className="wrap blockspace split">
        <div>
          <div className="eyebrow">Contact</div>
          <h2>Visit {s.gymName}</h2>
          <p>
            <MapPin />
            {s.address}
          </p>
          <p>
            <Clock />
            Every day · {s.openingTime} – {s.closingTime} (Karachi)
          </p>
        </div>
        <div className="channels">
          <a href={"tel:" + s.phone}>
            <Phone />
            {s.phone}
          </a>
          <a href={"mailto:" + s.email}>
            <Mail />
            {s.email}
          </a>
          {/^[1-9]\d{9,14}$/.test(wa) && (
            <a href={"https://wa.me/" + wa}>
              <MessageCircle />
              WhatsApp · {s.whatsappNumber}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
export function Site({ title }: { title: string }) {
  const { pathname } = useLocation(),
    [open, set] = useState(false);
  const { settings: s } = useApp((state) => state.data!);
  useEffect(() => {
    set(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  const logo = (
    <Link to="/" aria-label={s.gymName}>
      {s.logo ? (
        <img className="h-12" src={s.logo} alt={s.gymName} />
      ) : s.gymName === "FitZone Fitness" ? (
        <Brand />
      ) : (
        <h3>{s.gymName}</h3>
      )}
    </Link>
  );
  const home = pathname === "/",
    about = title === "About";
  return (
    <div className="site">
      <header
        onKeyDown={(e) => {
          if (e.key === "Escape") set(false);
        }}
      >
        <div className="wrap mast">
          {logo}
          <nav aria-label="Public" className={open ? "show" : ""}>
            {routes.map(([url, name]) => (
              <NavLink key={url} to={url} onClick={() => set(false)}>
                {name}
              </NavLink>
            ))}
          </nav>
          <Link className="loginlink" to="/login">
            <ShieldUser size={18} />
            Administrator login
          </Link>
          <button
            className="hamb"
            aria-label="Navigation menu"
            aria-expanded={open}
            onClick={() => set(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        {home ? (
          <Hero />
        ) : (
          title !== "Subscribe" && <h1 className="sr-only">{title}</h1>
        )}
        {(home || about) && <Intro />}
        {(home || title === "Plans") && <Plans />}
        {(home || title === "Trainers") && <Trainers />}
        {(home || about) && <Benefits />}
        {(home || about || title === "Plans") && <Faq />}
        {(home || title === "Contact") && <Contact />}
        {(title === "Subscribe" || title === "Subscription confirmation") && (
          <Application />
        )}
      </main>
      <footer className="wrap">
        {logo}
        <div>
          {routes.map(([url, name]) => (
            <Link key={url} to={url}>
              {name}
            </Link>
          ))}
        </div>
        <small>
          © {new Date().getFullYear()} {s.gymName}
        </small>
      </footer>
    </div>
  );
}
