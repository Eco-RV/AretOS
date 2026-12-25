import { initials, type Profile } from "@/modules/profile/domain/profile";
import { inkOn } from "@/shared/domain/color";

const sizes = { sm: "size-8 text-[12px]", md: "size-10 text-sm", lg: "size-24 text-2xl" };

/** `plain`: iniciales sobre blanco, para cuando ya está encima del color de la persona. */
export function Avatar({
  profile,
  size = "md",
  plain = false,
  className = "",
}: {
  profile: Pick<Profile, "avatarUrl" | "displayName" | "handle" | "accent"> | null | undefined;
  size?: keyof typeof sizes;
  plain?: boolean;
  className?: string;
}) {
  if (!profile) return <div className={`${sizes[size]} shrink-0 rounded-full bg-secondary ${className}`} aria-hidden />;
  const background = plain ? "#ffffff" : profile.accent;
  return profile.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- avatar del bucket público de Supabase
    <img src={profile.avatarUrl} alt="" className={`${sizes[size]} shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <div
      aria-hidden
      className={`${sizes[size]} flex shrink-0 items-center justify-center rounded-full font-semibold ${className}`}
      style={{ background, color: inkOn(background) }}
    >
      {initials(profile)}
    </div>
  );
}
