import { Toggle as TogglePrimitive } from '@base-ui/react/toggle';
import { ToggleGroup as ToggleGroupPrimitive } from '@base-ui/react/toggle-group';

import { cn } from '#/ui/utils.ts';

function ToggleGroup<Value extends string>({
  className,
  ...props
}: ToggleGroupPrimitive.Props<Value>) {
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      className={(state) =>
        cn('flex gap-2', typeof className === 'function' ? className(state) : className)
      }
      {...props}
    />
  );
}

function Toggle<Value extends string>({ className, ...props }: TogglePrimitive.Props<Value>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={(state) =>
        cn(
          'cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed',
          typeof className === 'function' ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

function ToggleGroupItem<Value extends string>(props: TogglePrimitive.Props<Value>) {
  return (
    <Toggle
      data-slot="toggle-group-item"
      {...props}
    />
  );
}

export { Toggle, ToggleGroup, ToggleGroupItem };
