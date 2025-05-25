import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Search,
  CalendarDays,
  MessageSquare,
  TrendingUp,
  CreditCard,
  Settings,
  Users,
  Heart,
  Wallet,
  BookOpen,
  ShieldCheck,
  ScrollText,
  GraduationCap,
  UserCog,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  match?: string[];
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export const ROLE_NAV: Record<string, NavSection[]> = {
  STUDENT: [
    {
      items: [
        { href: "/student", label: "Dashboard", icon: LayoutDashboard, match: ["/student"] },
        { href: "/tutors", label: "Find tutors", icon: Search },
        { href: "/student/bookings", label: "My lessons", icon: CalendarDays, match: ["/student/bookings"] },
        { href: "/student/tutors", label: "Saved tutors", icon: Heart, match: ["/student/tutors"] },
        { href: "/messages", label: "Messages", icon: MessageSquare, match: ["/messages"] },
        { href: "/student/progress", label: "Progress", icon: TrendingUp, match: ["/student/progress"] },
        { href: "/student/payments", label: "Payments", icon: CreditCard, match: ["/student/payments"] },
        { href: "/student/settings", label: "Settings", icon: Settings, match: ["/student/settings"] },
      ],
    },
  ],
  PARENT: [
    {
      items: [
        { href: "/parent", label: "Dashboard", icon: LayoutDashboard, match: ["/parent"] },
        { href: "/tutors", label: "Find tutors", icon: Search },
        { href: "/parent/children", label: "Children", icon: Users, match: ["/parent/children"] },
        { href: "/parent/bookings", label: "Bookings", icon: CalendarDays, match: ["/parent/bookings"] },
        { href: "/messages", label: "Messages", icon: MessageSquare, match: ["/messages"] },
        { href: "/parent/progress", label: "Progress", icon: TrendingUp, match: ["/parent/progress"] },
        { href: "/parent/payments", label: "Payments", icon: CreditCard, match: ["/parent/payments"] },
        { href: "/parent/settings", label: "Settings", icon: Settings, match: ["/parent/settings"] },
      ],
    },
  ],
  TUTOR: [
    {
      items: [
        { href: "/tutor", label: "Dashboard", icon: LayoutDashboard, match: ["/tutor"] },
        { href: "/tutor/calendar", label: "Calendar", icon: CalendarDays, match: ["/tutor/calendar"] },
        { href: "/tutor/bookings", label: "Bookings", icon: BookOpen, match: ["/tutor/bookings"] },
        { href: "/tutor/students", label: "Students", icon: Users, match: ["/tutor/students"] },
        { href: "/tutor/earnings", label: "Earnings", icon: Wallet, match: ["/tutor/earnings"] },
        { href: "/messages", label: "Messages", icon: MessageSquare, match: ["/messages"] },
      ],
    },
    {
      title: "Your profile",
      items: [
        { href: "/tutor/profile", label: "Profile", icon: UserCog, match: ["/tutor/profile"] },
        { href: "/tutor/settings", label: "Settings", icon: Settings, match: ["/tutor/settings"] },
      ],
    },
  ],
  ADMIN: [
    {
      items: [
        { href: "/admin", label: "Overview", icon: LayoutDashboard, match: ["/admin"] },
        { href: "/admin/users", label: "Users", icon: Users, match: ["/admin/users"] },
        { href: "/admin/tutors", label: "Tutor review", icon: ShieldCheck, match: ["/admin/tutors"] },
        { href: "/admin/bookings", label: "Bookings", icon: BookOpen, match: ["/admin/bookings"] },
        { href: "/admin/payments", label: "Payments & payouts", icon: Wallet, match: ["/admin/payments"] },
      ],
    },
    {
      title: "Platform",
      items: [
        { href: "/admin/subjects", label: "Subjects & levels", icon: GraduationCap, match: ["/admin/subjects"] },
        { href: "/admin/settings", label: "Settings", icon: Settings, match: ["/admin/settings"] },
        { href: "/admin/audit", label: "Audit log", icon: ScrollText, match: ["/admin/audit"] },
      ],
    },
  ],
};
