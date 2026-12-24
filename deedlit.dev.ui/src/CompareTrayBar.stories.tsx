import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { CompareTrayBar, type CompareTrayItem } from "./CompareTrayBar";

const thumbnail = (hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44"><rect width="44" height="44" fill="hsl(${hue} 70% 60%)"/></svg>`
  )}`;

const ITEMS: CompareTrayItem[] = [
  { id: "a", thumbnailUrl: thumbnail(200), alt: "First image" },
  { id: "b", thumbnailUrl: thumbnail(320), alt: "Second image" }
];

const meta = {
  title: "Components/CompareTrayBar",
  component: CompareTrayBar,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    items: ITEMS,
    max: 4,
    onRemove: () => {},
    onClear: () => {},
    renderCompareAction: ({ className, disabled, count }) => (
      <button type="button" className={className} disabled={disabled}>
        Compare {count}
      </button>
    )
  },
  render: (args) => {
    const [items, setItems] = useState(args.items);
    return (
      <div className="min-h-60">
        <CompareTrayBar
          {...args}
          items={items}
          onRemove={(id) => setItems((list) => list.filter((item) => item.id !== id))}
          onClear={() => setItems([])}
        />
      </div>
    );
  }
} satisfies Meta<typeof CompareTrayBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Below `minToCompare` the action gets the disabled classes. */
export const NotEnoughItems: Story = { args: { items: ITEMS.slice(0, 1) } };
