import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Code,
  Smartphone,
  Globe,
  Zap,
  ArrowRight,
  Briefcase,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";
import { useTheme } from "../context/theme";
import SwipeCardDeck from "../components/SwipeCardDeck";
import Footer from "../components/Footer";

const LandingScene = lazy(() => import("../components/LandingScene"));

const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  show: { opacity: 1, y: 0 },
};

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12 } },
};

const services = [
  {
    icon: Globe,
    title: "Web Development",
    text: "Modern, fast, and responsive websites and web apps built with current technology.",
  },
  {
    icon: Smartphone,
    title: "Mobile Applications",
    text: "Cross-platform mobile apps that work smoothly on iOS and Android.",
  },
  {
    icon: Code,
    title: "Software Engineering",
    text: "Custom software that matches your business needs and grows with you.",
  },
  {
    icon: Zap,
    title: "Technology Services",
    text: "Consulting, support, and digital solutions that simplify daily operations.",
  },
];

const highlights = [
  { value: "100%", label: "Client Focus" },
  { value: "24/7", label: "Support Mindset" },
  { value: "Modern", label: "Tech Stack" },
];

export default function Landing() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100">

      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-white/70 dark:bg-slate-900/70 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-xl shadow-lg shadow-blue-600/30">
              <Briefcase className="text-white" size={22} />
            </div>
            <span className="text-xl font-bold interactive-text">Ethio Coder</span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#services" className="hover:text-blue-600 transition-colors">
              Services
            </a>
            <a href="#movement" className="hover:text-blue-600 transition-colors">
              Our Movement
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "Dark" ? "Light mode" : "Dark mode"}
              className="text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md p-2 transition-colors"
            >
              {theme === "Dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition shadow-lg shadow-blue-600/30"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Hero with 3D scene */}
      <section className="relative min-h-screen overflow-hidden">
        <div className="absolute inset-0 landing-hero-bg" />
        <div className="absolute inset-0 opacity-90">
          <Suspense fallback={null}>
            <LandingScene />
          </Suspense>
        </div>

        <motion.div
          className="absolute -top-24 -right-24 w-96 h-96 bg-blue-400/30 rounded-full blur-3xl"
          animate={{ y: [0, -30, 0], x: [0, 20, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-0 -left-24 w-80 h-80 bg-indigo-400/30 rounded-full blur-3xl"
          animate={{ y: [0, 20, 0], x: [0, -15, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        />

        <div className="relative z-10 max-w-6xl mx-auto px-6 py-24 grid md:grid-cols-2 gap-12 items-center min-h-screen">
          <motion.div
            variants={stagger}
            initial="hidden"
            animate="show"
            className="space-y-6"
          >
            <motion.span
              variants={fadeUp}
              className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/40 rounded-full"
            >
              <Sparkles size={14} />
              Software &amp; Technology Company
            </motion.span>

            <motion.h1
              variants={fadeUp}
              className="text-5xl md:text-6xl font-extrabold leading-tight bg-gradient-to-r from-slate-900 via-blue-700 to-indigo-700 dark:from-white dark:via-blue-300 dark:to-indigo-300 bg-clip-text text-transparent interactive-heading"
            >
              Ethio Coder
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl interactive-text"
            >
              Ethio Coder is a software development and technology company focused
              on building innovative digital solutions. We provide web
              development, mobile application development, software engineering,
              and technology services that help businesses improve productivity,
              simplify operations, and solve real-world problems through modern
              technology.
            </motion.p>

            <motion.div variants={fadeUp} className="flex flex-wrap gap-4 pt-2">
              <Link
                to="/login"
                className="group inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition shadow-xl shadow-blue-600/30"
              >
                Sign In{" "}
                <ArrowRight
                  size={18}
                  className="group-hover:translate-x-1 transition-transform"
                />
              </Link>
              <a
                href="#services"
                className="inline-flex items-center gap-2 px-6 py-3 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Explore Services
              </a>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, ease: "easeOut" }}
            className="relative flex items-center justify-center"
          >
            <SwipeCardDeck cards={services} />
          </motion.div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="max-w-6xl mx-auto px-6 py-24">
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.3 }}
          variants={stagger}
          className="text-center mb-14"
        >
          <motion.h2
            variants={fadeUp}
            className="text-3xl md:text-4xl font-bold interactive-heading"
          >
            What We Do
          </motion.h2>
          <motion.p
            variants={fadeUp}
            className="mt-3 text-slate-600 dark:text-slate-300 max-w-2xl mx-auto interactive-text"
          >
            End-to-end digital solutions, from idea to launch and beyond.
          </motion.p>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.2 }}
          variants={stagger}
          className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {services.map((s) => {
            const Icon = s.icon;
            return (
              <motion.div
                key={s.title}
                variants={fadeUp}
                whileHover={{ y: -8, scale: 1.03 }}
                className="group bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 hover:shadow-xl transition interactive-card"
              >
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/40 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 group-hover:rotate-6 transition-transform">
                  <Icon className="text-blue-600 dark:text-blue-400" size={24} />
                </div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 interactive-text">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed interactive-text">
                  {s.text}
                </p>
              </motion.div>
            );
          })}
        </motion.div>
      </section>

      {/* Movement */}
      <section
        id="movement"
        className="relative overflow-hidden bg-gradient-to-r from-blue-600 to-indigo-700 text-white py-24"
      >
        <div className="absolute inset-0 opacity-20">
          <motion.div
            className="absolute top-10 left-10 w-40 h-40 border border-white/40 rounded-full"
            animate={{ y: [0, -20, 0], scale: [1, 1.1, 1] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute bottom-10 right-10 w-56 h-56 border border-white/30 rounded-full"
            animate={{ y: [0, 20, 0], scale: [1, 1.08, 1] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>

        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.3 }}
          variants={stagger}
          className="relative max-w-4xl mx-auto px-6 text-center"
        >
          <motion.h2
            variants={fadeUp}
            className="text-3xl md:text-4xl font-bold interactive-heading"
          >
            Our Movement
          </motion.h2>
          <motion.p
            variants={fadeUp}
            className="mt-6 text-lg leading-relaxed text-blue-50 interactive-text"
          >
            We believe technology should serve people. Our movement is about
            empowering businesses of every size to work smarter, move faster, and
            reach further. We build tools that remove friction, connect teams,
            and turn complex problems into simple, usable products. Together with
            our clients, we are shaping a future where digital solutions are
            accessible, reliable, and built for real impact.
          </motion.p>

          <motion.div
            variants={stagger}
            className="mt-12 grid sm:grid-cols-3 gap-6 text-center"
          >
            {highlights.map((item) => (
              <motion.div
                key={item.label}
                variants={fadeUp}
                className="interactive-card rounded-xl p-4"
              >
                <div className="text-3xl font-extrabold">{item.value}</div>
                <div className="text-sm text-blue-100 mt-1">{item.label}</div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      <Footer />
    </div>
  );
}
