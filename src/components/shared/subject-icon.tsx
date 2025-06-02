import {
  Sigma,
  BookOpen,
  Atom,
  FlaskConical,
  Leaf,
  Code2,
  Languages,
  MessageCircle,
  TrendingUp,
  Brain,
  Landmark,
  Globe2,
  Music,
  Award,
  GraduationCap,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Sigma,
  BookOpen,
  Atom,
  FlaskConical,
  Leaf,
  Code2,
  Languages,
  MessageCircle,
  TrendingUp,
  Brain,
  Landmark,
  Globe2,
  Music,
  Award,
};

export function SubjectIcon({
  name,
  className,
  color,
}: {
  name: string | null | undefined;
  className?: string;
  color?: string | null;
}) {
  const Icon = (name && ICONS[name]) || GraduationCap;
  return (
    <Icon
      className={className}
      style={color ? { color } : undefined}
      strokeWidth={1.9}
    />
  );
}
