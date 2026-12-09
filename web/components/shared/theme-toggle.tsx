"use client"

import { Monitor, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { cn } from "@/lib/utils"

const options = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const

/**
 * Three-way theme switch: light, dark, or follow the operating system.
 * `tone="panel"` styles it for the inverted console sidebar and footer.
 */
function ThemeToggle({
  tone = "light",
  className,
}: {
  tone?: "light" | "panel"
  className?: string
}) {
  const { theme, setTheme } = useTheme()
  const panel = tone === "panel"

  return (
    <div
      role="group"
      aria-label="Color theme"
      className={cn(
        "inline-flex items-center gap-0.5 rounded-lg border p-0.5",
        panel
          ? "border-on-panel/15 bg-on-panel/5"
          : "border-forest-900/12 bg-paper-dim/60",
        className
      )}
    >
      {options.map(({ value, label, icon: Icon }) => {
        const active = theme === value

        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-pressed={active}
            aria-label={`${label} theme`}
            title={`${label} theme`}
            className={cn(
              "grid size-8 place-items-center rounded-md transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none",
              panel
                ? cn(
                    "focus-visible:ring-saffron-500 focus-visible:ring-offset-panel",
                    active
                      ? "bg-on-panel/15 text-on-panel"
                      : "text-on-panel/55 hover:bg-on-panel/10 hover:text-on-panel"
                  )
                : cn(
                    "focus-visible:ring-forest-600 focus-visible:ring-offset-paper",
                    active
                      ? "bg-forest-800 text-paper"
                      : "text-ink-muted hover:bg-forest-900/8 hover:text-forest-900"
                  )
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}

export { ThemeToggle }
