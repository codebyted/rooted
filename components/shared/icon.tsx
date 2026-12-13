import {
  BookOpen, Brain, Church, Coffee, Flag, Flame, Footprints, HandHeart, Headphones, Heart, HeartHandshake,
  Leaf, Library, Moon, Music, Notebook, NotebookPen, PenLine, Sparkles, Sun, Users, type LucideIcon, type LucideProps,
} from "lucide-react";

/** Icons stored by name in the database (habits, achievements). */
const ICONS: Record<string, LucideIcon> = {
  "book-open": BookOpen,
  brain: Brain,
  church: Church,
  coffee: Coffee,
  flag: Flag,
  flame: Flame,
  footprints: Footprints,
  "hand-heart": HandHeart,
  headphones: Headphones,
  heart: Heart,
  "heart-handshake": HeartHandshake,
  leaf: Leaf,
  library: Library,
  moon: Moon,
  music: Music,
  notebook: Notebook,
  "notebook-pen": NotebookPen,
  "pen-line": PenLine,
  sparkles: Sparkles,
  sun: Sun,
  users: Users,
};

export function NamedIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = ICONS[name] ?? Sparkles;
  return <Icon aria-hidden="true" {...props} />;
}
