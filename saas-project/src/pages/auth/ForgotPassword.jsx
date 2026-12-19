import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, ArrowLeft, Briefcase } from "lucide-react";
import api from "../../services/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [resetUrl, setResetUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setResetUrl("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    try {
      setLoading(true);
      const data = await api.post("/auth/forgot-password", {
        email: email.trim(),
      });

      setMessage(data.message || "Check your email for the reset link.");

      // The backend sends the link in local development because no email
      // service is connected yet.
      if (data.resetUrl) {
        setResetUrl(data.resetUrl);
      }
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">
        <div className="flex justify-center mb-5">
          <div className="bg-blue-600 p-3 rounded-xl">
            <Briefcase className="text-white" size={30} />
          </div>
        </div>

        <h1 className="text-2xl font-bold text-center text-slate-800">
          Forgot Password
        </h1>

        <p className="text-center text-slate-500 mt-2 mb-8">
          Enter your email address to create a password reset link.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Email Address
            </label>

            <div className="relative">
              <Mail
                className="absolute left-3 top-3 text-slate-400"
                size={20}
              />

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@company.com"
                required
                className="w-full border border-slate-300 rounded-lg py-3 pl-11 pr-4 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              {error}
            </p>
          )}

          {message && (
            <div className="text-sm text-green-700 bg-green-50 p-3 rounded-lg space-y-2">
              <p>{message}</p>
              {resetUrl && (
                <p>
                  No email service is connected yet.{" "}
                  <Link
                    to={resetUrl.replace(/^https?:\/\/[^/]+/, "")}
                    className="font-semibold underline"
                  >
                    Open the reset link
                  </Link>
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 rounded-lg transition"
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 mt-7">
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
          >
            <ArrowLeft size={16} />
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
