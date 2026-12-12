import Link from "next/link";

interface BookmarkNavLinkProps {
  href: string;
  label: string;
  isActive?: boolean;
}

/**
 * Hanging ribbon-bookmark link anchored flush to the top edge (y = 0).
 * A hidden top bleed (-mt-4) extends seamlessly downward on hover/focus via
 * GPU-composited translateY, keeping the label's bottom margin to the V-notch fixed.
 */
export default function BookmarkNavLink({
  href,
  label,
  isActive = false,
}: BookmarkNavLinkProps) {
  return (
    <div className="pointer-events-none overflow-hidden px-2 -mx-2 pb-7 -mb-7">
      <Link
        href={href}
        aria-current={isActive ? "page" : undefined}
        className={`group pointer-events-auto relative -mt-4 inline-flex cursor-pointer transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          isActive
            ? "translate-y-1.5 hover:translate-y-3 focus-visible:translate-y-3"
            : "translate-y-0 hover:translate-y-3 focus-visible:translate-y-3"
        }`}
      >
        <span className="inline-flex drop-shadow-[0_3px_5px_rgba(27,25,23,0.16)] group-hover:drop-shadow-[0_6px_10px_rgba(27,25,23,0.22)] transition-[filter] duration-200">
          <span
            style={{
              clipPath:
                "polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 11px), 0 100%)",
            }}
            className={`inline-flex items-center justify-center min-w-[64px] sm:min-w-[76px] px-3.5 sm:px-4 pt-7 sm:pt-8 pb-6 sm:pb-[26px] text-xs sm:text-sm font-medium tracking-wide whitespace-nowrap transition-colors duration-200 ${
              isActive
                ? "bg-[#B83B22] text-[#FFFDF9]"
                : "bg-[#1B1917] text-[#FFFDF9] group-hover:bg-[#2A2623]"
            }`}
          >
            <span
              className={
                isActive
                  ? "underline underline-offset-4 decoration-[#FFFDF9]/85 decoration-[1.5px]"
                  : undefined
              }
            >
              {label}
            </span>
          </span>
        </span>
      </Link>
    </div>
  );
}
