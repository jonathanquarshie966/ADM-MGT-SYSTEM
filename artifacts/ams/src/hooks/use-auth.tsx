import * as React from "react"
import { setAuthTokenGetter } from "@workspace/api-client-react"
import { useGetMe, UserProfile } from "@workspace/api-client-react/api"

// Configure api-client to use local storage token
setAuthTokenGetter(() => {
  return localStorage.getItem("ams_token")
})
// Do NOT call setBaseUrl — the generated hooks already prefix with /api

export function useAuth() {
  const [token, setToken] = React.useState<string | null>(
    localStorage.getItem("ams_token")
  )

  const { data: user, isLoading, isError, error, refetch } = useGetMe({
    query: {
      enabled: !!token,
      retry: false,
    }
  })

  const login = (newToken: string) => {
    localStorage.setItem("ams_token", newToken)
    setToken(newToken)
  }

  const logout = () => {
    localStorage.removeItem("ams_token")
    setToken(null)
  }

  // Clear token if me request fails with 401
  React.useEffect(() => {
    if (isError && (error as any)?.status === 401) {
      logout()
    }
  }, [isError, error])

  // ── bfcache + tab-visibility security ──────────────────────────────────────
  // When the browser restores a frozen page from back/forward cache (persisted),
  // or the user switches back to this tab, re-verify the session token.
  // If the token is gone or the server rejects it, redirect immediately.
  React.useEffect(() => {
    const recheck = async (source: "pageshow" | "visibilitychange") => {
      const currentToken = localStorage.getItem("ams_token")
      if (!currentToken) {
        // Token was removed (logged out in another tab or cleared) — kick to login
        logout()
        window.location.replace(window.location.pathname.replace(/\/(?:admin|interviewer|accommodation|portal).*/, "") + "/login")
        return
      }
      // Re-sync React state in case it drifted from localStorage
      setToken(currentToken)
      // Re-verify with server — if 401, useGetMe's isError effect above handles it
      try {
        await refetch()
      } catch {
        // network error — don't kick, user may just be offline temporarily
      }
    }

    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        // Restored from bfcache — the page was frozen, re-verify immediately
        recheck("pageshow")
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        recheck("visibilitychange")
      }
    }

    window.addEventListener("pageshow", onPageShow)
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      window.removeEventListener("pageshow", onPageShow)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [refetch])

  return {
    user,
    token,
    isLoading: isLoading && !!token,
    login,
    logout,
    refetch,
    isAuthenticated: !!user && !!token,
  }
}
