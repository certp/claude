import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup as ToggleGroupPrimitive } from '@base-ui/react/toggle-group';

import { cn } from '../utils';

function ToggleGroup<Value extends string>({
  className,
  ...props
}: ToggleGroupPrimitive.Props<Value>) {
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      className={(state) => cn('flex gap-2', typeof className === 'function' ? className(state) : className)}
      {...props}
    />
  );
}

function ToggleGroupItem<Value extends string>({
  className,
  ...props
}: Toggle.Props<Value>) {
  return (
    <Toggle
      data-slot="toggle-group-item"
      className={(state) =>
        cn('cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed', typeof className === 'function' ? className(state) : className)
      }
      {...props}
    />
  );
}

export { ToggleGroup, ToggleGroupItem };
