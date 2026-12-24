import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { type Activity, ActivityDock, ActivityToasts } from "./ActivityDock";

const ACTIVITIES: Activity[] = [
  { id: "queued", label: "Save rating", status: "pending" },
  {
    id: "ingest",
    label: "Ingest folder",
    status: "running",
    stage: "metadata",
    progress: { processed: 42, total: 120, failed: 3 }
  },
  { id: "tags", label: "Update tags", status: "success" },
  { id: "delete", label: "Delete image", status: "error", message: "The file is locked." }
];

const meta = {
  title: "Components/ActivityDock",
  component: ActivityDock,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: { activities: ACTIVITIES, onDismiss: () => {}, onClearFinished: () => {} }
} satisfies Meta<typeof ActivityDock>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Click the pill to open the panel; dismissing and clearing update the list. */
export const Default: Story = {
  render: ({ activities: initial }) => {
    const [activities, setActivities] = useState(initial);
    return (
      <div className="min-h-[80vh] p-6 text-ui-sm text-ui-ink-secondary">
        The activity pill is pinned to the bottom-right.
        <ActivityDock
          activities={activities}
          onDismiss={(id) => setActivities((list) => list.filter((a) => a.id !== id))}
          onClearFinished={() =>
            setActivities((list) =>
              list.filter((a) => a.status === "pending" || a.status === "running")
            )
          }
        />
      </div>
    );
  }
};

/** Nothing in flight, but a failure is still waiting to be dismissed. */
export const Failed: Story = {
  args: { activities: ACTIVITIES.filter((a) => a.status === "error") }
};

/** Toasts for settled activities. The long windows keep them on screen here. */
export const Toasts: Story = {
  render: ({ activities }) => {
    const [settled] = useState(() => activities.map((a) => ({ ...a, endedAt: Date.now() })));
    return (
      <div className="min-h-[80vh]">
        <ActivityToasts activities={settled} successTtlMs={600_000} errorTtlMs={600_000} />
      </div>
    );
  }
};
