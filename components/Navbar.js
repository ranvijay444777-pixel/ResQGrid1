"use client"
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import { AlertTriangle, Activity, Map, LogIn, LogOut } from 'lucide-react'

const allTabs = [
    { href: '/map', label: 'Map View', icon: Map, key: 'map', requiresAuth: true },
    { href: '/SOS', label: 'Submit SOS', icon: AlertTriangle, key: 'sos', requiresAuth: false },
    { href: '/adminConsole', label: 'Command Center', icon: Activity, key: 'activity', requiresAuth: true },
]

function Navbar() {
    const pathname = usePathname()
    const { data: session, status } = useSession()

    const isLoggedIn = status === 'authenticated'
    const isLoading = status === 'loading'
    const isLoginActive = pathname === '/login'

    // Filter tabs based on session status
    const visibleTabs = allTabs.filter(tab => !tab.requiresAuth || isLoggedIn)

    const handleLogout = async () => {
        await signOut({ callbackUrl: '/login' })
    }

    return (
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-6 py-3">
            {/* Logo Section */}
            <div className="flex items-center gap-3">
                <div className="relative flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-950">
                    <span className="absolute h-3 w-3 rounded-full bg-red-500/25" />
                    <span className="relative h-2 w-2 rounded-full bg-emerald-400" />
                </div>
                <div>
                    <p className="text-base font-semibold tracking-tight text-slate-100">ResQGrid</p>
                    <p className="hidden text-[10px] text-slate-500 sm:block">Enterprise Crisis Response Network</p>
                </div>
            </div>

            {/* Navigation Links */}
            <nav className="order-3 flex w-full items-center justify-center gap-1 sm:order-2 sm:w-auto" aria-label="Primary navigation">
                {isLoading ? (
                    // Skeleton loader while NextAuth checks session
                    <div className="h-9 w-48 animate-pulse rounded-md bg-slate-800/60" />
                ) : (
                    visibleTabs.map(({ href, label, icon: Icon, key }) => {
                        const isActive = pathname === href

                        return (
                            <Link
                                key={key}
                                href={href}
                                className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors sm:px-4 ${
                                    isActive
                                        ? 'border-red-500/30 bg-red-500/10 text-red-400'
                                        : 'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-800 hover:text-slate-100'
                                }`}
                            >
                                <Icon size={15} aria-hidden="true" />
                                {label}
                            </Link>
                        )
                    })
                )}
            </nav>

            {/* Auth Button */}
            <div className="order-2 flex items-center sm:order-3">
                {isLoading ? (
                    <div className="h-8 w-20 animate-pulse rounded-md bg-slate-800/60" />
                ) : isLoggedIn ? (
                    <button
                        onClick={handleLogout}
                        className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-sm font-medium text-slate-200 transition-all hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400 active:scale-95"
                    >
                        <LogOut size={15} aria-hidden="true" />
                        Logout
                    </button>
                ) : (
                    <Link
                        href="/login"
                        className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-1.5 text-sm font-medium transition-all ${
                            isLoginActive
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                                : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-600 hover:bg-slate-700 hover:text-white active:scale-95'
                        }`}
                    >
                        <LogIn size={15} aria-hidden="true" />
                        Login
                    </Link>
                )}
            </div>
        </header>
    )
}

export default Navbar