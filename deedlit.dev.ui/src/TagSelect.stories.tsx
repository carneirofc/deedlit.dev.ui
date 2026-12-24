import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import TagSelect from "./TagSelect";

const TAGS = ["landscape", "portrait", "night", "neon", "forest", "city", "sketch", "watercolor"];

const meta = {
  title: "Components/TagSelect",
  component: TagSelect,
  tags: ["autodocs"],
  args: { value: ["portrait", "neon"], onChange: () => {}, suggestions: TAGS },
  render: (args) => {
    const [value, setValue] = useState(args.value);
    return (
      <div className="min-h-72 max-w-md">
        <TagSelect {...args} value={value} onChange={setValue} testId="tags" />
      </div>
    );
  }
} satisfies Meta<typeof TagSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Include: Story = {};

export const Exclude: Story = { args: { variant: "exclude" } };

export const Empty: Story = { args: { value: [] } };

/** `fetchSuggestions` replaces the static list and is called with the draft. */
export const RemoteSuggestions: Story = {
  args: {
    value: [],
    suggestions: undefined,
    fetchSuggestions: async (query) => TAGS.filter((tag) => tag.startsWith(query.toLowerCase()))
  }
};
