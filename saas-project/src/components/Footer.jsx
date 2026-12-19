import { Link } from "react-router-dom";
import { Briefcase } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-8">
      <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-xl">
            <Briefcase className="text-white" size={18} />
          </div>
          <div>
            <span className="font-semibold text-white block">Ethio Coder</span>
            <span className="text-xs text-slate-400">
              Software development and technology company
            </span>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-4 text-sm">
          <a href="#services" className="hover:text-white transition-colors">
            Services
          </a>
          <a href="#movement" className="hover:text-white transition-colors">
            Our Movement
          </a>
          <Link to="/login" className="hover:text-white transition-colors">
            Sign In
          </Link>
        </nav>

        <p className="text-sm text-slate-400">
          &copy; {new Date().getFullYear()} Ethio Coder. All rights reserved.
        </p>
      </div>
    </footer>
  );
}