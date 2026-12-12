import type { ContactPlatform, SiteProfile } from "@/data/portfolio";

interface ProfilViewProps {
  profile: SiteProfile;
}

function PlatformIcon({ platform }: { platform: ContactPlatform }) {
  switch (platform) {
    case "email":
      return (
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="w-6 h-6"
        >
          <rect
            x="2.5"
            y="4.5"
            width="19"
            height="15"
            rx="2.75"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M3.5 6.25L12 12.75L20.5 6.25"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "whatsapp":
      return (
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="w-6 h-6"
        >
          <path
            d="M12 3.25C7.17 3.25 3.25 7.17 3.25 12C3.25 13.72 3.75 15.32 4.61 16.67L3.5 20.5L7.45 19.44C8.76 20.21 10.33 20.75 12 20.75C16.83 20.75 20.75 16.83 20.75 12C20.75 7.17 16.83 3.25 12 3.25Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.35 8.85C9.15 8.42 8.95 8.41 8.76 8.4H8.26C8.08 8.4 7.79 8.47 7.55 8.73C7.3 9 6.62 9.64 6.62 10.94C6.62 12.24 7.57 13.5 7.7 13.68C7.83 13.86 9.54 16.58 12.22 17.63C14.45 18.51 14.9 18.33 15.39 18.29C15.88 18.24 16.97 17.64 17.19 17.02C17.41 16.4 17.41 15.87 17.35 15.76C17.28 15.65 17.11 15.58 16.85 15.45C16.59 15.32 15.3 14.69 15.06 14.6C14.82 14.51 14.65 14.47 14.48 14.73C14.31 14.99 13.81 15.57 13.66 15.74C13.51 15.92 13.36 15.94 13.1 15.81C12.84 15.68 12 15.4 11 14.51C10.22 13.82 9.7 12.96 9.55 12.7C9.4 12.44 9.53 12.3 9.66 12.17C9.78 12.05 9.92 11.86 10.05 11.71C10.18 11.56 10.22 11.45 10.31 11.28C10.4 11.11 10.35 10.95 10.29 10.82C10.22 10.69 9.72 9.4 9.35 8.85Z"
            fill="currentColor"
          />
        </svg>
      );

    case "instagram":
      return (
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="w-6 h-6"
        >
          <rect
            x="3.25"
            y="3.25"
            width="17.5"
            height="17.5"
            rx="5"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle
            cx="12"
            cy="12"
            r="4"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle cx="17" cy="7" r="1.15" fill="currentColor" />
        </svg>
      );

    case "portfolio":
      return (
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="w-6 h-6"
        >
          <path
            d="M9.15 4.25H14.85L21 14.9L18.15 19.75H5.85L3 14.9L9.15 4.25Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M9.15 4.25L15.3 14.9M14.85 4.25L8.7 14.9M3 14.9H21"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export default function ProfilView({ profile }: ProfilViewProps) {
  return (
    <div className="min-h-[calc(100dvh-4rem)] flex items-center">
      <div className="max-w-4xl mx-auto w-full px-6 sm:px-10 py-12 sm:py-16">
        <h1 className="sr-only">Profil {profile.fullName}</h1>

        <div className="flex flex-col md:flex-row items-start md:items-center gap-8 sm:gap-12">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={profile.photoUrl}
            alt={profile.photoAlt}
            className="w-full max-w-[260px] sm:max-w-[280px] md:w-[290px] aspect-[4/5] object-cover object-top block shrink-0"
          />

          <div className="flex-1 min-w-0 space-y-6">
            <p className="text-[15px] sm:text-[17px] leading-[1.75] text-[#1B1917] max-w-xl">
              {profile.bio}
            </p>

            <div
              className="flex flex-wrap items-center gap-3 sm:gap-4 pt-3"
              aria-label="Kontak"
            >
              {profile.contacts.map((contact, index) => {
                const tooltipHorizontalPosition =
                  index === 0
                    ? "left-0"
                    : "left-1/2 -translate-x-1/2";

                return (
                  <a
                    key={contact.id}
                    href={contact.href}
                    target={contact.external ? "_blank" : undefined}
                    rel={contact.external ? "noopener noreferrer" : undefined}
                    aria-label={`${contact.platform}: ${contact.accountLabel}`}
                    aria-describedby={`contact-tooltip-${contact.id}`}
                    className="group relative inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] text-[#1B1917] hover:text-[#B83B22] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
                  >
                    <PlatformIcon platform={contact.id} />

                    <span
                      id={`contact-tooltip-${contact.id}`}
                      role="tooltip"
                      className={`pointer-events-none absolute bottom-full mb-2.5 z-20 whitespace-nowrap select-none font-round font-bold text-[15px] sm:text-[17px] tracking-[-0.01em] leading-none opacity-0 translate-y-1.5 scale-95 group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:scale-100 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${tooltipHorizontalPosition}`}
                    >
                      <span className="relative inline-block katagami-tooltip-shadow">
                        <span
                          aria-hidden="true"
                          className="katagami-tooltip-stroke"
                        >
                          {contact.accountLabel}
                        </span>
                        <span className="absolute inset-0 text-[#1B1917]">
                          {contact.accountLabel}
                        </span>
                      </span>
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
