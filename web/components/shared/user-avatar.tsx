import { cn } from "@/lib/utils"

type UserAvatarProps = {
  name: string
  image?: string | null
  className?: string
}

function UserAvatar({ name, image, className }: UserAvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || "?"

  return (
    <span
      className={cn(
        "relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-forest-800 text-[13px] font-semibold text-paper select-none",
        className
      )}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- the image URL is user supplied and may be any host
        <img
          src={image}
          alt=""
          className="absolute inset-0 size-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span aria-hidden="true">{initial}</span>
      )}
    </span>
  )
}

export { UserAvatar }
