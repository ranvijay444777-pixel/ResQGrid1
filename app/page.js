
import Link from "next/link";

const features = [
  {
    number: "01",
    icon: "⌖",
    title: "Emergency SOS",
    description:
      "Report emergencies, share your location, and request critical assistance when every second matters.",
  },
  {
    number: "02",
    icon: "◎",
    title: "Incident Mapping",
    description:
      "Bring incident locations and essential information together to help responders understand the situation.",
  },
  {
    number: "03",
    icon: "↗",
    title: "Coordinated Rescue",
    description:
      "Connect people in need with responders and coordinate rescue assignments through one platform.",
  },
];

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-red-500 text-2xl font-black text-white shadow-lg shadow-red-500/20">
        R
      </span>
      <span>
        <span className="block text-xl font-bold tracking-tight text-white">
          ResQGrid
        </span>
        <span className="mt-1 block text-[9px] tracking-[2px] text-slate-400">
          CRISIS RESPONSE NETWORK
        </span>
      </span>
    </Link>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#090e17] text-slate-100">
      {/* Hero */}
      <section className="mx-auto grid max-w-[1440px] items-center gap-8 px-5 py-16 sm:px-8 md:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:px-16">
        <div className="relative z-10">
          <div className="flex items-center gap-3 text-[10px] font-bold tracking-[2px] text-red-400 sm:text-xs">
            <span className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_12px_#ef4444]" />
            CONNECTING HELP WITH THOSE WHO NEED IT
          </div>

          <h1 className="mt-8 text-5xl font-extrabold leading-[1.08] tracking-[-2.5px] sm:text-6xl lg:text-7xl">
            Disasters don&apos;t wait.
            <br />
            <span className="text-red-500">Neither should help.</span>
          </h1>

          <p className="mt-7 max-w-xl text-sm leading-8 text-slate-400 sm:text-base">
            When disaster strikes, every second matters. ResQGrid
            brings emergency requests, rescue teams, and critical
            resources together in one coordinated network.
          </p>

          <div className="mt-9 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <Link
              href="/SOS"
              className="inline-flex min-h-13 items-center gap-5 rounded-lg bg-red-500 px-5 py-4 text-sm font-bold text-white shadow-lg shadow-red-500/15 transition hover:-translate-y-0.5 hover:bg-red-600"
            >
              Request Emergency Help
              <span className="text-lg">↗</span>
            </Link>

            <a
              href="#features"
              className="flex items-center gap-3 text-sm text-slate-300 transition hover:text-white"
            >
              Explore the platform <span>↓</span>
            </a>
          </div>

          <div className="mt-12 flex max-w-md items-start gap-3 border-t border-slate-800 pt-6">
            <span className="text-xl text-emerald-400">✳</span>
            <p className="text-xs leading-6 text-slate-400">
              Built for victims, responders, and organizations working
              together during a crisis.
            </p>
          </div>
        </div>

        {/* Abstract rescue network illustration */}
        <div className="relative mx-auto flex min-h-[400px] w-full max-w-xl items-center justify-center sm:min-h-[470px]">
          <div
            className="absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                "linear-gradient(#64748b18 1px, transparent 1px), linear-gradient(90deg, #64748b18 1px, transparent 1px)",
              backgroundSize: "34px 34px",
              maskImage:
                "radial-gradient(ellipse at center, black 10%, transparent 72%)",
            }}
          />

          <div className="absolute h-64 w-64 rounded-full border border-slate-700/70 sm:h-72 sm:w-72" />
          <div className="absolute h-80 w-80 rounded-full border border-dashed border-slate-700/60 sm:h-[410px] sm:w-[410px]" />

          <div className="relative z-10 flex flex-col items-center">
            <div className="grid h-36 w-36 place-items-center rounded-full border border-red-500/50 bg-red-500/[0.04] shadow-[0_0_70px_rgba(239,68,68,0.09)] sm:h-40 sm:w-40">
              <div className="grid h-24 w-24 place-items-center rounded-[26px] border border-slate-600/70 bg-[#131d2b] sm:h-28 sm:w-28">
                <svg
                  viewBox="0 0 64 64"
                  className="h-16 w-16 text-white"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M32 7 53 15V30C53 43 44 53 32 58C20 53 11 43 11 30V15L32 7Z"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M32 20V42M21 31H43"
                    stroke="#F87171"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
            <span className="mt-6 text-[10px] tracking-[3px] text-slate-400">
              RESQGRID NETWORK
            </span>
          </div>

          <div className="absolute left-1/2 top-2 z-20 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-xl border border-slate-700 bg-[#101824]/95 p-3 shadow-2xl backdrop-blur">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-red-500/10 text-xl text-red-400">
              ⌖
            </span>
            <span>
              <span className="block text-xs font-semibold text-white">
                Emergency SOS
              </span>
              <span className="mt-1 block text-[10px] text-slate-400">
                Request assistance
              </span>
            </span>
          </div>

          <div className="absolute left-0 top-[62%] z-20 flex items-center gap-2 rounded-xl border border-slate-700 bg-[#101824]/95 p-3 shadow-2xl sm:left-1">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-500/10 text-xl text-blue-400">
              ◎
            </span>
            <span>
              <span className="block text-[11px] font-semibold text-white">
                Incident location
              </span>
              <span className="mt-1 block text-[9px] text-slate-400">
                Location-aware response
              </span>
            </span>
          </div>

          <div className="absolute right-0 top-[62%] z-20 flex items-center gap-2 rounded-xl border border-slate-700 bg-[#101824]/95 p-3 shadow-2xl sm:right-1">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/10 text-xl text-emerald-400">
              ↗
            </span>
            <span>
              <span className="block text-[11px] font-semibold text-white">
                Rescue teams
              </span>
              <span className="mt-1 block text-[9px] text-slate-400">
                Coordinated assignments
              </span>
            </span>
          </div>

          <div className="absolute bottom-0 flex items-center gap-3 text-[9px] tracking-[2px] text-slate-500">
            <span className="h-px w-7 bg-red-500" />
            ONE NETWORK. EVERY RESPONSE.
          </div>
        </div>
      </section>

      {/* Mission */}
      <section
        id="about"
        className="mx-auto grid max-w-[1440px] gap-5 border-t border-slate-800 px-5 py-14 sm:px-8 md:grid-cols-2 md:items-center md:gap-16 lg:px-16"
      >
        <div>
          <p className="text-[10px] font-bold tracking-[2px] text-red-400">
            OUR MISSION
          </p>
          <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            In a crisis,{" "}
            <span className="text-red-400">connection saves time.</span>
          </h2>
        </div>

        <p className="text-sm leading-8 text-slate-400">
          Disconnected information can slow down relief efforts.
          ResQGrid is designed to help people report emergencies and
          enable responders to coordinate their efforts through a
          shared digital platform.
        </p>
      </section>

      {/* Features */}
      <section id="features" className="bg-[#0c131e] px-5 py-16 sm:px-8 lg:px-16">
        <div className="mx-auto max-w-[1320px]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-bold tracking-[2px] text-red-400">
                THE PLATFORM
              </p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                Everything connected.
              </h2>
            </div>

            <p className="max-w-sm text-sm leading-7 text-slate-400">
              From the first distress signal to coordinated relief,
              bring the response together.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.number}
                className="group rounded-xl border border-slate-800 bg-[#101925] p-6 transition duration-300 hover:-translate-y-1 hover:border-red-500/50"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-xl border border-red-500/20 bg-red-500/[0.07] text-2xl text-red-400">
                    {feature.icon}
                  </span>
                  <span className="text-xs text-slate-500">
                    / {feature.number}
                  </span>
                </div>

                <h3 className="mt-7 text-lg font-semibold text-white">
                  {feature.title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">
                  {feature.description}
                </p>
                <div className="mt-6 h-0.5 w-8 bg-red-500 transition-all duration-300 group-hover:w-16" />
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="mx-5 my-14 flex flex-col justify-between gap-7 rounded-2xl border border-slate-800 bg-[radial-gradient(ellipse_at_top_left,rgba(239,68,68,0.10),transparent_55%),#101824] px-6 py-10 sm:mx-8 sm:px-10 md:flex-row md:items-center lg:mx-auto lg:max-w-[1320px]">
        <div>
          <p className="text-[10px] font-bold tracking-[2px] text-red-400">
            READY TO MAKE A DIFFERENCE?
          </p>
          <h2 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight">
            Every response starts with a connection.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-7 text-slate-400">
            Join the network and help build a more coordinated approach
            to disaster response.
          </p>
        </div>

        <Link
          href="/login"
          className="inline-flex min-h-13 shrink-0 items-center justify-center gap-5 rounded-lg bg-red-500 px-5 py-4 text-sm font-bold text-white transition hover:bg-red-600"
        >
          Enter ResQGrid <span className="text-lg">↗</span>
        </Link>
      </section>

      {/* Footer */}
      <footer className="flex flex-col items-start justify-between gap-5 border-t border-slate-800 px-5 py-7 sm:flex-row sm:items-center sm:px-8 lg:px-16">
        <Brand />

        <p className="text-xs text-slate-500">
          Technology for a faster, more connected response.
        </p>

        <span className="text-xs text-slate-500">
          © {new Date().getFullYear()} ResQGrid
        </span>
      </footer>
    </main>
  );
}