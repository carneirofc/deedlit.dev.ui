import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

import ThemeToggleButton, { type ThemeMode } from "./ThemeToggleButton";

/**
 * Light/dark toggle. Sets `<html data-theme>` on mount and persists the theme
 * only when the user toggles it.
 *
 * In these stories the starting theme comes from the **Theme** toolbar and
 * `writeTheme` is a spy, so nothing is stored.
 */
const meta = {
  title: "Components/ThemeToggleButton",
  component: ThemeToggleButton,
  tags: ["autodocs"],
  args: {
    writeTheme: fn()
  },
  argTypes: {
    placement: { control: "inline-radio", options: ["floating", "inline"] },
    label: { control: "text" },
    title: { control: "text" },
    children: { control: false },
    readTheme: { control: false }
  },
  parameters: {
    docs: { story: { inline: false, height: "160px" } }
  },
  render: (args, { globals }) => (
    <ThemeToggleButton
      {...args}
      key={String(globals.theme)}
      readTheme={() => (globals.theme === "dark" ? "dark" : "light") satisfies ThemeMode}
    />
  )
} satisfies Meta<typeof ThemeToggleButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The default: fixed to the top-right corner and draggable. */
export const Floating: Story = {};

/** In normal flow, e.g. as the last item of a site header. */
export const Inline: Story = {
  args: { placement: "inline" },
  decorators: [
    (Story) => (
      <header className="flex w-96 items-center justify-between gap-4 rounded-xl border border-ui bg-panel px-4 py-2">
        <span className="text-ui-sm font-semibold">Site title</span>
        <Story />
      </header>
    )
  ]
};

/** Custom accessible name, tooltip and content; `className` utilities win. */
export const CustomContent: Story = {
  args: {
    placement: "inline",
    label: "Dark mode",
    title: "Switch between light and dark",
    className: "w-auto px-3 text-ui-xs",
    children: "Dark mode"
  }
};
