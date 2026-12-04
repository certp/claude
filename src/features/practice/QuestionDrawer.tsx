import type { ReactNode } from 'react';

import { Drawer } from '#/ui/components/drawer.tsx';

const snapPoints = [0.55, 1];

export function QuestionDrawer({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={snapPoints}
      defaultSnapPoint={snapPoints[0]}
      snapToSequentialPoints
      swipeDirection="down"
    >
      {children}
    </Drawer>
  );
}
