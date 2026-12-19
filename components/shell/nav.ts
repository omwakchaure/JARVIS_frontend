import type { IconName } from "@/components/ui/Icon";

export type NavItem = { href: string; label: string; icon: IconName; section: string; keywords?: string };

export const navItems: NavItem[] = [
  { href: "/", label: "Overview", icon: "home", section: "Workspace", keywords: "dashboard home stats" },
  { href: "/search", label: "Find jobs", icon: "radar", section: "Workspace", keywords: "search linkedin naukri indeed remotive adzuna feeds internet" },
  { href: "/jobs", label: "Discover jobs", icon: "briefcase", section: "Workspace", keywords: "roles openings search" },
  { href: "/applications", label: "Applications", icon: "kanban", section: "Workspace", keywords: "tracker pipeline kanban board" },
  { href: "/companies", label: "Companies", icon: "building", section: "Workspace", keywords: "watchlist employers scan" },
  { href: "/resumes", label: "My resumes", icon: "file", section: "Resume lab", keywords: "cv upload profiles" },
  { href: "/analyze", label: "Quick analyzer", icon: "sparkles", section: "Resume lab", keywords: "score ats check" },
  { href: "/settings", label: "Settings", icon: "settings", section: "System", keywords: "integrations ai theme status" },
];
