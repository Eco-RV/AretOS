import { initials, type Profile } from "@/modules/profile/domain/profile";

const sizes = { sm: "size-8 text-[12px]", md: "size-10 text-sm", lg: "size-24 text-2xl" };

export function Avatar({ profile, size = "md", className = "" }: { profile: Pick<Profile, "avatarUrl" | "displayName" | "handle" | "accent"> | null | undefined; size?: keyof typeof sizes; className?: string }) {
  if (!profile) return <div className={`${sizes[size]} shrink-0 rounded-full bg-secondary ${className}`} aria-hidden />;
  return profile.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- avatar del bucket público de Supabase
    <img src={profile.avatarUrl} alt="" className={`${sizes[size]} shrink-0 rounded-full object-cover ring-1 ring-border ${className}`} />
  ) : (
    <div
      aria-hidden
      className={`${sizes[size]} flex shrink-0 items-center justify-center rounded-full font-semibold text-black ${className}`}
      style={{ background: profile.accent }}
    >
      {initials(profile)}
    </div>
  );
}
