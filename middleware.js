// middleware.js
import NextAuth from 'next-auth'
import { authConfig } from './auth.config'

export default NextAuth(authConfig).auth

export const config = {
  matcher: ['/map/:path*', '/adminConsole/:path*'],
}