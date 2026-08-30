"use client"
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AlertTriangle, Activity, Map } from 'lucide-react'

const tabs = [
    { href: '/map', label: 'Map View', icon: Map, key: 'map' },
    { href: '/SOS', label: 'Submit SOS', icon: AlertTriangle, key: 'sos' },
    { href: '/adminConsole', label: 'Command Center', icon: Activity, key: 'activity' },
]

function Navbar() {
    const pathname = usePathname()
    const router = useRouter()

    // Match exact href instead of manually checking keys
    const activeTab = tabs.find((tab) => tab.href === pathname) || tabs[0]

    return (
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-6 py-3">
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

            <nav className="order-3 flex w-full items-center justify-center gap-1 sm:order-2 sm:w-auto" aria-label="Primary navigation">
                {tabs.map(({ href, label, icon: Icon, key }) => {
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
                })}
            </nav>

            <label className="order-2 flex items-center gap-2 text-xs text-slate-500 sm:order-3">
                <span className="hidden md:inline">Perspective</span>
                <select 
                    className="rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-slate-500" 
                    value={activeTab.key} 
                    onChange={(event) => {
                        const target = tabs.find((t) => t.key === event.target.value)
                        if (target) router.push(target.href)
                    }}
                >
                    <option value="map">Map View</option>
                    <option value="sos">Submit SOS</option>
                    <option value="activity">Command Center</option>
                </select>
            </label>
        </header>
    )
}

export default Navbar