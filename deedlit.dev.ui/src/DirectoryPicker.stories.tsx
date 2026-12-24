import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import DirectoryPicker from "./DirectoryPicker";
import OutlineButton from "./OutlineButton";

const ENDPOINT = "/storybook-fs-browse";

const FOLDERS: Record<string, string[]> = {
  "/": ["data/", "home/"],
  "/data": ["images/", "models/", "readme.txt"],
  "/data/images": ["2025/", "2026/", "cover.png"],
  "/home": []
};

/** Stand-in for the server endpoint the picker calls. */
function browse(path: string | null): Response {
  const roots = [
    { label: "/", path: "/" },
    { label: "data", path: "/data" }
  ];
  if (path === null) {
    return Response.json({ path: null, parent: null, separator: "/", entries: [], roots });
  }
  const names = FOLDERS[path];
  if (!names) return Response.json({ error: `Cannot read ${path}` }, { status: 404 });
  const base = path === "/" ? "" : path;
  return Response.json({
    path,
    parent: path === "/" ? null : base.slice(0, base.lastIndexOf("/")) || "/",
    separator: "/",
    roots,
    entries: names.map((entry) => {
      const name = entry.replace("/", "");
      return { name, path: `${base}/${name}`, isDirectory: entry.endsWith("/") };
    })
  });
}

const meta = {
  title: "Components/DirectoryPicker",
  component: DirectoryPicker,
  tags: ["autodocs"],
  args: {
    open: true,
    initialPath: "/data",
    browseEndpoint: ENDPOINT,
    onClose: () => {},
    onSelect: () => {}
  },
  parameters: { docs: { story: { inline: false, iframeHeight: 560 } } },
  beforeEach: () => {
    const realFetch = window.fetch;
    window.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, window.location.href);
      return url.pathname === ENDPOINT
        ? browse(url.searchParams.get("path"))
        : realFetch(input, init);
    };
    return () => {
      window.fetch = realFetch;
    };
  },
  render: (args) => {
    const [open, setOpen] = useState(args.open);
    const [picked, setPicked] = useState("nothing yet");
    return (
      <div className="flex items-center gap-3 text-ui-sm text-ui-ink">
        <OutlineButton onClick={() => setOpen(true)}>Browse</OutlineButton>
        <span>Picked: {picked}</span>
        <DirectoryPicker
          {...args}
          open={open}
          onClose={() => setOpen(false)}
          onSelect={(path) => {
            setPicked(path);
            setOpen(false);
          }}
        />
      </div>
    );
  }
} satisfies Meta<typeof DirectoryPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The path cannot be read: the error replaces the listing, the roots stay usable. */
export const UnreadablePath: Story = { args: { initialPath: "/missing" } };
