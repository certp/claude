import { Progress as ProgressBar } from '#/ui/components/progress.tsx';

export function Progress({ value }: { value: number }) {
  return <ProgressBar value={value} />;
}
