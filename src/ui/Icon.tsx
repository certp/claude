import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  Clock,
  List,
  Play,
  RotateCcw,
  Send,
  Shuffle,
} from 'lucide-react';
const icons = {
  back: ChevronLeft,
  arrowR: ArrowRight,
  arrowL: ArrowLeft,
  shuffle: Shuffle,
  reset: RotateCcw,
  send: Send,
  check: Check,
  clock: Clock,
  play: Play,
  list: List,
};

export function Icon({ name }: { name: keyof typeof icons }) {
  const Component = icons[name];

  return (
    <Component
      className="i size-[18px] shrink-0"
      aria-hidden="true"
    />
  );
}
