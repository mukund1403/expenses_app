'use client';

/** Sends the browser to the backend's Google OAuth flow. */
export default function startGoogleLogin() {
  window.location.href = `${process.env.NEXT_PUBLIC_GOLANG_URL}/auth/oauth`;
}
