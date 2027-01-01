import React, { useState } from "react";
import { Lock } from "lucide-react";
import type { AppConfig, SessionUser } from "../types";

interface LoginScreenProps {
  config: AppConfig;
  onLogin: (user: SessionUser, authedConfig?: AppConfig) => void;
}

export function LoginScreen({ config, onLogin }: LoginScreenProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as {
        user?: SessionUser;
        config?: AppConfig;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error || "Login failed");
        return;
      }
      onLogin(data.user, data.config);
    } catch {
      setError("Could not reach server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5 bg-zinc-950">
      <div className="w-full max-w-xs space-y-6">
        <div className="text-center space-y-1.5">
          <div className="h-11 w-11 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-3">
            <Lock className="h-5 w-5 text-zinc-300" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-white">{config.appTitle}</h1>
          <p className="text-xs text-zinc-500">Enter your passcode to continue</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Passcode"
            autoFocus
            required
            className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-center text-sm tracking-widest text-white placeholder:tracking-normal placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600 transition-colors"
          />

          {error && (
            <p className="text-xs text-rose-400 text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-white hover:bg-zinc-200 disabled:opacity-60 text-zinc-950 font-semibold py-3 text-sm transition-colors cursor-pointer"
          >
            {loading ? "Unlocking..." : "Unlock"}
          </button>
        </form>
      </div>
    </div>
  );
}
