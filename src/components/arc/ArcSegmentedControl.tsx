import SegmentedControl from "./segmented-control/segmented-control";

export interface ArcSegmentOption<T extends string | number> {
  value: T;
  label: string;
}

export function ArcSegmentedControl<T extends string | number>({
  options,
  value,
  label,
  fullWidth,
  mobileGrid,
  disabled,
  className,
  onValueChange,
}: {
  options: readonly ArcSegmentOption<T>[];
  value: T;
  label: string;
  fullWidth?: boolean;
  mobileGrid?: boolean;
  disabled?: boolean;
  className?: string;
  onValueChange: (value: T) => void;
}) {
  return (
    <SegmentedControl
      options={options.map(({ value: optionValue, label: optionLabel }) => ({
        value: String(optionValue),
        label: optionLabel,
      }))}
      value={String(value)}
      label={label}
      fullWidth={fullWidth}
      mobileGrid={mobileGrid}
      disabled={disabled}
      className={className}
      onValueChange={(nextValue) => {
        const selected = options.find((option) => String(option.value) === nextValue);
        if (selected) onValueChange(selected.value);
      }}
    />
  );
}
