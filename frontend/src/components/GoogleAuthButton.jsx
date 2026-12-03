import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGoogleLogin } from "@react-oauth/google";
import { AuthContext } from "../context/AuthContext";

/**
 * Custom button wrapper around useGoogleLogin so clicks run directly in the top-level
 * page gesture (avoiding Safari cross-origin GSI iframe click/popup issues) and surface errors.
 */
export default function GoogleAuthButton({ label = "Continue with Google", onError }) {
  const { loginWithGoogle } = useContext(AuthContext);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const triggerGoogleLogin = useGoogleLogin({
    flow: "implicit",
    onSuccess: async (tokenResponse) => {
      try {
        const result = await loginWithGoogle({ accessToken: tokenResponse.access_token });
        if (result.success) {
          navigate("/dashboard");
        } else {
          onError?.(result.message);
        }
      } finally {
        setLoading(false);
      }
    },
    onError: (err) => {
      setLoading(false);
      onError?.(err?.error_description || err?.error || "Google authentication failed. Please try again.");
    },
    onNonOAuthError: (err) => {
      setLoading(false);
      if (err?.type === "popup_failed_to_open") {
        onError?.("Popup blocked by browser. Allow popups for this site and try again.");
      } else if (err?.type === "popup_closed") {
        onError?.("Google sign-in popup was closed before completing.");
      } else {
        onError?.(`Google sign-in could not start (${err?.type || "unknown error"}).`);
      }
    },
  });

  const handleClick = () => {
    onError?.("");
    const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();
    if (!clientId) {
      onError?.("Google OAuth Client ID is not configured.");
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      onError?.("Google Sign-In is still loading or blocked by a browser content blocker. Try disabling blockers or refreshing.");
      return;
    }
    setLoading(true);
    triggerGoogleLogin();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className="w-full bg-zinc-950 hover:bg-zinc-800 disabled:opacity-60 border border-zinc-800 text-white font-medium py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-3 cursor-pointer"
    >
      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
        />
      </svg>
      <span>{loading ? "Connecting to Google..." : label}</span>
    </button>
  );
}
