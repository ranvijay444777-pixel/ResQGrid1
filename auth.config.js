// auth.config.js
export const authConfig = {
  pages: {
    signIn: '/login',
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user
      const isOnProtectedPage = 
        nextUrl.pathname.startsWith('/map') || 
        nextUrl.pathname.startsWith('/adminConsole')

      if (isOnProtectedPage) {
        if (isLoggedIn) return true
        return false // Redirect unauthenticated users to /login
      }
      return true
    },
  },
  providers: [], // Add empty providers array here
}