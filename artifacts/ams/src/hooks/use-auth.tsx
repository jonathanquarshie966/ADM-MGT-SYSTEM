import * as React from "react"
import { setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react"
import { useGetMe, UserProfile } from "@workspace/api-client-react/api"

// Configure api-client to use local storage token
setAuthTokenGetter(() => {
  return localStorage.getItem("ams_token")
})
// Do NOT call setBaseUrl — the generated hooks already prefix with /api
// (from the OpenAPI spec server URL), and the Replit proxy routes /api → API server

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
