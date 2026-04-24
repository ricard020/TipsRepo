tailwind.config = {
    darkMode: "class",
    theme: {
        extend: {
            colors: {
                "primary": "var(--primary)",
                "primary-dark": "var(--primary-dark)",
                "surface": "var(--surface)",
                "background": "var(--background)",
                "text-main": "var(--text-main)",
                "text-muted": "var(--text-muted)",
                "border-color": "var(--border)",
                "hover-state": "var(--bg-hover)",
                "active-state": "var(--bg-active)",
                "text-on-primary": "var(--text-on-primary)",
                "badge-bg": "var(--bg-badge)",

                // Accent Colors using CSS variables
                "accent-emerald-bg": "var(--accent-emerald-bg)",
                "accent-emerald-text": "var(--accent-emerald-text)",
                "accent-blue-bg": "var(--accent-blue-bg)",
                "accent-blue-text": "var(--accent-blue-text)",
                "accent-purple-bg": "var(--accent-purple-bg)",
                "accent-purple-text": "var(--accent-purple-text)",
                "accent-amber-bg": "var(--accent-amber-bg)",
                "accent-amber-text": "var(--accent-amber-text)",
                "accent-orange-bg": "var(--accent-orange-bg)",
                "accent-orange-text": "var(--accent-orange-text)",
            },
            fontFamily: {
                "display": ["Inter", "sans-serif"],
                "body": ["Noto Sans", "sans-serif"],
            },
            borderRadius: {
                "DEFAULT": "0.5rem",
                "lg": "1rem",
                "xl": "1.5rem",
                "2xl": "2rem",
            },
            boxShadow: {
                "card": "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
                "glow": "0 0 15px rgba(56, 189, 248, 0.3)", // Maybe make this variable based too? kept simple for now
            }
        },
    },
}
