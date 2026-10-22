"use client"

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import {
    AlertTriangle,
    Activity,
    LayoutDashboard,
    Map,
    LogIn,
    LogOut,
    Shield,
    Key
} from 'lucide-react'

const allTabs = [
    {
        href: '/dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard,
        requiresAuth: true,
        allowedRoles: ['responder'],
    },
    {
        href: '/map',
        label: 'Live Map',
        icon: Map,
        requiresAuth: true,
        allowedRoles: ['responder', 'root'],
    },
    {
        href: '/SOS',
        label: 'Submit SOS',
        icon: AlertTriangle,
        requiresAuth: false,
        allowedRoles: [],
    },
    {
        href: '/adminConsole',
        label: 'Admin Console',
        icon: Activity,
        requiresAuth: true,
        allowedRoles: ['root'],
    },
    {
        href: '/createResp',
        label: 'Manage Responders',
        icon: Shield,
        requiresAuth: true,
        allowedRoles: ['root'],
    },
    {
        href: '/changePassword',
        label: 'Change Password',
        icon: Key,
        requiresAuth: true,
        allowedRoles: ['root','responder'],
    },
]

function Navbar() {
    const pathname = usePathname()
    const { data: session, status } = useSession()

    const isLoggedIn = status === 'authenticated'
    const isLoading = status === 'loading'
    const isLoginActive = pathname === '/login'

    const role = session?.user?.role

    
    const visibleTabs = allTabs.filter((tab) => {
    // Submit SOS is public, but only for logged-out users.
        if (tab.href === '/SOS') {
            return !isLoggedIn
        }

        // Hide authenticated navigation while logged out.
        if (tab.requiresAuth && !isLoggedIn) {
            return false
        }

        // Show public tabs that aren't Submit SOS.
        if (!tab.requiresAuth) {
            return true
        }

        // Enforce allowed roles for authenticated tabs.
        return tab.allowedRoles.includes(role)
    })


    const handleLogout = async () => {
        await signOut({ callbackUrl: '/login' })
    }

    return (
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-6 py-3">

            {/* Logo */}
            <div className="flex items-center gap-3">
                <div className="relative flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-950">
                    <span className="absolute h-3 w-3 rounded-full bg-red-500/25" />
                    <span className="relative h-2 w-2 rounded-full bg-emerald-400" />
                </div>

                <div>
                    <p className="text-base font-semibold tracking-tight text-slate-100">
                        ResQGrid
                    </p>

                    <p className="hidden text-[10px] text-slate-500 sm:block">
                        Enterprise Crisis Response Network
                    </p>
                </div>
            </div>

            {/* Navigation */}
            <nav
                className="order-3 flex w-full items-center justify-center gap-1 sm:order-2 sm:w-auto"
                aria-label="Primary navigation"
            >
                {isLoading ? (
                    <div className="h-9 w-48 animate-pulse rounded-md bg-slate-800/60" />
                ) : (
                    visibleTabs.map(({ href, label, icon: Icon }) => {
                        const isActive = pathname === href || pathname.startsWith(`${href}/`)

                        return (
                            <Link
                                key={href}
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

            {/* Auth */}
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